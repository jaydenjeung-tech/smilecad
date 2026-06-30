import { STL_BUCKET, stlStoragePath } from "./supabase/database";
import { createClient } from "./supabase/server";

export const MAX_STL_SIZE_BYTES = 50 * 1024 * 1024;

export function isValidStlFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".stl") && file.size > 0;
}

export async function uploadStlFile(
  orderId: string,
  lineId: string,
  file: File | Buffer,
  contentType = "application/octet-stream"
): Promise<void> {
  const supabase = await createClient();
  const path = stlStoragePath(orderId, lineId);

  const body =
    file instanceof File ? new Uint8Array(await file.arrayBuffer()) : file;

  const { error } = await supabase.storage.from(STL_BUCKET).upload(path, body, {
    contentType,
    upsert: true,
  });

  if (error) throw new Error(error.message);
}

export async function downloadStlFile(
  orderId: string,
  lineId: string
): Promise<Buffer | null> {
  const supabase = await createClient();
  const path = stlStoragePath(orderId, lineId);

  const { data, error } = await supabase.storage.from(STL_BUCKET).download(path);
  if (error || !data) return null;

  return Buffer.from(await data.arrayBuffer());
}

export async function stlFileExists(
  orderId: string,
  lineId: string
): Promise<boolean> {
  const supabase = await createClient();
  const path = stlStoragePath(orderId, lineId);

  const { data, error } = await supabase.storage
    .from(STL_BUCKET)
    .createSignedUrl(path, 60);

  return !error && !!data?.signedUrl;
}

export async function deleteOrderStlFiles(orderId: string): Promise<void> {
  const supabase = await createClient();

  const { data: files, error: listError } = await supabase.storage
    .from(STL_BUCKET)
    .list(orderId);

  if (listError) return;

  if (!files?.length) return;

  const paths = files.map((file) => `${orderId}/${file.name}`);
  const { error } = await supabase.storage.from(STL_BUCKET).remove(paths);
  if (error) throw new Error(error.message);
}
