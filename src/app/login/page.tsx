import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export default async function LoginPage() {
  if (!hasSupabaseEnv()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-lg rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950">
          <p className="font-semibold">Supabase environment variables are missing.</p>
          <p className="mt-2">
            Set <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in
            Vercel → Project → Settings → Environment Variables, then redeploy.
          </p>
        </div>
      </div>
    );
  }

  const session = await getSession();
  if (session) redirect("/dashboard");

  return <LoginForm />;
}
