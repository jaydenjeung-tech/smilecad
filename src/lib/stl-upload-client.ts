"use client";

import { createClient } from "@/lib/supabase/client";
import { STL_BUCKET } from "@/lib/supabase/database";

/** Upload STL via a server-issued signed URL (bypasses Vercel 4.5MB body limit). */
export async function uploadStlToSignedUrl(
  path: string,
  token: string,
  file: File
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(STL_BUCKET)
    .uploadToSignedUrl(path, token, file, {
      contentType: "application/octet-stream",
      upsert: true,
    });

  if (error) throw new Error(error.message);
}
