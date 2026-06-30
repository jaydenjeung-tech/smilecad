import type { SessionUser } from "./types";
import { mapProfile, type DbProfile } from "./supabase/database";
import { createClient, smilecadDb } from "./supabase/server";

async function fetchPortalProfile(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<DbProfile | null> {
  const { data: profile, error } = await smilecadDb(supabase)
    .from("profiles")
    .select("id, email, name, organization, role, is_active")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    if (error.message.includes("Invalid schema: smilecad")) {
      throw new Error("EXPOSE_SMILECAD_SCHEMA");
    }
    throw new Error(error.message);
  }
  if (profile) return profile as DbProfile;

  const { data: synced, error: syncError } = await smilecadDb(supabase).rpc(
    "sync_profile_from_crm"
  );

  if (syncError) {
    if (syncError.message.includes("sync_profile_from_crm")) {
      return null;
    }
    throw new Error(syncError.message);
  }

  return (synced as DbProfile | null) ?? null;
}

export async function getSession(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  try {
    const profile = await fetchPortalProfile(supabase);
    if (!profile) return null;
    return mapProfile(profile);
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function login(
  email: string,
  password: string
): Promise<{ user: SessionUser } | { error: string }> {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      return {
        error:
          "Email or password is incorrect. Use the same credentials as IDOC-ULTRAN CRM.",
      };
    }
    return { error: error.message };
  }

  if (!data.user) {
    return { error: "Login failed. Please try again." };
  }

  let profile: DbProfile | null = null;

  const { data: existingProfile, error: profileError } = await smilecadDb(supabase)
    .from("profiles")
    .select("id, email, name, organization, role, is_active")
    .eq("id", data.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut();
    if (profileError.message.includes("Invalid schema: smilecad")) {
      return {
        error:
          "SmileCAD schema is not exposed in Supabase. Go to Project Settings → API → Exposed schemas → add smilecad → Save, then try again.",
      };
    }
    return { error: `Profile lookup failed: ${profileError.message}` };
  }

  profile = (existingProfile as DbProfile | null) ?? null;

  if (!profile) {
    const { data: synced, error: syncError } = await smilecadDb(supabase).rpc(
      "sync_profile_from_crm"
    );

    if (syncError && !syncError.message.includes("sync_profile_from_crm")) {
      await supabase.auth.signOut();
      return { error: syncError.message };
    }

    profile = (synced as DbProfile | null) ?? null;
  }

  if (!profile) {
    await supabase.auth.signOut();
    return {
      error:
        "CRM login succeeded but SmileCAD access is not enabled for this account. CRM admin/director roles are synced automatically after migration 008 is applied.",
    };
  }

  return { user: mapProfile(profile) };
}

export async function destroySession(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
}
