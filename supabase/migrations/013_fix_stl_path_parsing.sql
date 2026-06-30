-- Fix STL storage path parsing for RLS checks.
-- storage.foldername() returns folders only (not the filename).
-- Path format: {order_id}/{line_id}.stl
-- Run in Supabase SQL Editor (after 012)

create or replace function smilecad.can_upload_stl_for_path(p_name text)
returns boolean
language sql
stable
security definer
set search_path = smilecad, public, storage
as $$
  select exists (
    select 1
      from smilecad.orders o
      join smilecad.order_lines ol
        on ol.order_id = o.id
       and ol.id = replace(storage.filename(p_name), '.stl', '')::uuid
     where o.id = (storage.foldername(p_name))[1]::uuid
       and o.status = 'submitted'
       and (
         o.created_by = auth.uid()
         or smilecad.is_smilecad()
         or smilecad.is_admin()
         or (
           smilecad.is_us_lab()
           and o.organization = smilecad.current_organization()
         )
       )
  );
$$;

revoke all on function smilecad.can_upload_stl_for_path(text) from public;
grant execute on function smilecad.can_upload_stl_for_path(text) to authenticated, service_role;

-- Re-apply storage policies (same names as 012; uses fixed helper)
drop policy if exists smilecad_stl_insert_us_lab on storage.objects;
drop policy if exists smilecad_stl_insert on storage.objects;
create policy smilecad_stl_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'smilecad-stl'
  and smilecad.can_upload_stl_for_path(name)
);

drop policy if exists smilecad_stl_update_us_lab on storage.objects;
drop policy if exists smilecad_stl_update on storage.objects;
create policy smilecad_stl_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'smilecad-stl'
  and smilecad.can_upload_stl_for_path(name)
)
with check (
  bucket_id = 'smilecad-stl'
  and smilecad.can_upload_stl_for_path(name)
);

drop policy if exists smilecad_stl_delete_smilecad on storage.objects;
drop policy if exists smilecad_stl_delete on storage.objects;
create policy smilecad_stl_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'smilecad-stl'
  and (
    smilecad.is_smilecad()
    or smilecad.is_admin()
    or smilecad.can_upload_stl_for_path(name)
  )
);
