-- =============================================================================
-- SmileCAD B2B Portal — Storage bucket + RLS
-- Run in Supabase SQL Editor (step 3 of 3)
-- Prerequisite: 001 + 002
--
-- Bucket path format:
--   {order_id}/{line_id}.stl
-- Example:
--   a1b2c3d4-.../e5f6g7h8-....stl
-- =============================================================================

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'smilecad-stl',
  'smilecad-stl',
  false,
  52428800, -- 50 MB
  array[
    'application/octet-stream',
    'model/stl',
    'application/sla',
    'application/vnd.ms-pki.stl',
    'text/plain'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Storage policies
-- Path must be: {order_id}/{line_id}.stl
-- ---------------------------------------------------------------------------

drop policy if exists smilecad_stl_select on storage.objects;
create policy smilecad_stl_select
on storage.objects
for select
to authenticated
using (
  bucket_id = 'smilecad-stl'
  and smilecad.can_access_order((storage.foldername(name))[1]::uuid)
);

drop policy if exists smilecad_stl_insert_us_lab on storage.objects;
create policy smilecad_stl_insert_us_lab
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'smilecad-stl'
  and smilecad.is_us_lab()
  and smilecad.can_access_order((storage.foldername(name))[1]::uuid)
  and exists (
    select 1
      from smilecad.order_lines ol
     where ol.order_id = (storage.foldername(name))[1]::uuid
       and ol.id = replace(storage.filename(name), '.stl', '')::uuid
  )
);

drop policy if exists smilecad_stl_update_us_lab on storage.objects;
create policy smilecad_stl_update_us_lab
on storage.objects
for update
to authenticated
using (
  bucket_id = 'smilecad-stl'
  and smilecad.is_us_lab()
  and smilecad.can_access_order((storage.foldername(name))[1]::uuid)
)
with check (
  bucket_id = 'smilecad-stl'
  and smilecad.is_us_lab()
  and smilecad.can_access_order((storage.foldername(name))[1]::uuid)
);

drop policy if exists smilecad_stl_delete_smilecad on storage.objects;
create policy smilecad_stl_delete_smilecad
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'smilecad-stl'
  and smilecad.is_smilecad()
);

-- ---------------------------------------------------------------------------
-- After STL upload, mark line as uploaded (call from app or trigger)
-- ---------------------------------------------------------------------------

create or replace function smilecad.mark_line_stl_uploaded(
  p_order_id uuid,
  p_line_id uuid,
  p_storage_path text default null
)
returns smilecad.order_lines
language plpgsql
security definer
set search_path = smilecad, public
as $$
declare
  v_line smilecad.order_lines;
  v_path text;
begin
  if not smilecad.can_access_order(p_order_id) then
    raise exception 'Access denied';
  end if;

  v_path := coalesce(
    p_storage_path,
    smilecad.default_stl_storage_path(p_order_id, p_line_id)
  );

  update smilecad.order_lines
     set stl_uploaded = true,
         stl_storage_path = v_path,
         updated_at = now()
   where id = p_line_id
     and order_id = p_order_id
  returning * into v_line;

  if v_line.id is null then
    raise exception 'Order line not found';
  end if;

  return v_line;
end;
$$;

revoke all on function smilecad.mark_line_stl_uploaded(uuid, uuid, text) from public;
grant execute on function smilecad.mark_line_stl_uploaded(uuid, uuid, text)
  to authenticated, service_role;
