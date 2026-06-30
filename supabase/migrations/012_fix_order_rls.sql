-- Fix RLS for order creation + STL upload (especially admin / order creator).
-- Run in Supabase SQL Editor (after 001–011)

-- ---------------------------------------------------------------------------
-- Helpers (security definer — avoid RLS blind spots in policy subqueries)
-- ---------------------------------------------------------------------------

create or replace function smilecad.is_admin()
returns boolean
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select smilecad.current_role() = 'admin'::smilecad.user_role;
$$;

revoke all on function smilecad.is_admin() from public;
grant execute on function smilecad.is_admin() to authenticated, service_role;

create or replace function smilecad.can_access_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select exists (
    select 1
      from smilecad.orders o
     where o.id = p_order_id
       and (
         smilecad.is_smilecad()
         or smilecad.is_admin()
         or o.organization = smilecad.current_organization()
       )
  );
$$;

create or replace function smilecad.can_insert_order_line(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select exists (
    select 1
      from smilecad.orders o
     where o.id = p_order_id
       and o.status = 'submitted'
       and (
         o.created_by = auth.uid()
         or (
           (smilecad.is_us_lab() or smilecad.is_admin())
           and o.organization = smilecad.current_organization()
         )
       )
  );
$$;

revoke all on function smilecad.can_insert_order_line(uuid) from public;
grant execute on function smilecad.can_insert_order_line(uuid) to authenticated, service_role;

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

create or replace function smilecad.can_update_order_line_stl(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select exists (
    select 1
      from smilecad.orders o
     where o.id = p_order_id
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

revoke all on function smilecad.can_update_order_line_stl(uuid) from public;
grant execute on function smilecad.can_update_order_line_stl(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------------

drop policy if exists smilecad_orders_select on smilecad.orders;
create policy smilecad_orders_select
on smilecad.orders
for select
to authenticated
using (
  smilecad.is_smilecad()
  or smilecad.is_admin()
  or organization = smilecad.current_organization()
);

drop policy if exists smilecad_orders_insert_us_lab on smilecad.orders;
create policy smilecad_orders_insert_us_lab
on smilecad.orders
for insert
to authenticated
with check (
  (smilecad.is_us_lab() or smilecad.is_admin())
  and organization = smilecad.current_organization()
  and created_by = auth.uid()
);

drop policy if exists smilecad_orders_update_smilecad on smilecad.orders;
create policy smilecad_orders_update_smilecad
on smilecad.orders
for update
to authenticated
using (smilecad.is_smilecad() or smilecad.is_admin())
with check (smilecad.is_smilecad() or smilecad.is_admin());

drop policy if exists smilecad_orders_cancel_own on smilecad.orders;
create policy smilecad_orders_cancel_own
on smilecad.orders
for update
to authenticated
using (
  (smilecad.is_us_lab() or smilecad.is_admin())
  and organization = smilecad.current_organization()
  and status = 'submitted'
)
with check (
  (smilecad.is_us_lab() or smilecad.is_admin())
  and organization = smilecad.current_organization()
  and status in ('submitted', 'cancelled')
);

-- ---------------------------------------------------------------------------
-- order_lines
-- ---------------------------------------------------------------------------

drop policy if exists smilecad_order_lines_insert_us_lab on smilecad.order_lines;
create policy smilecad_order_lines_insert_us_lab
on smilecad.order_lines
for insert
to authenticated
with check (
  (smilecad.is_us_lab() or smilecad.is_admin())
  and smilecad.can_insert_order_line(order_id)
);

drop policy if exists smilecad_order_lines_update_smilecad on smilecad.order_lines;
create policy smilecad_order_lines_update_smilecad
on smilecad.order_lines
for update
to authenticated
using (smilecad.is_smilecad() or smilecad.is_admin())
with check (smilecad.is_smilecad() or smilecad.is_admin());

drop policy if exists smilecad_order_lines_update_stl_us_lab on smilecad.order_lines;
create policy smilecad_order_lines_update_stl_us_lab
on smilecad.order_lines
for update
to authenticated
using (smilecad.can_update_order_line_stl(order_id))
with check (smilecad.can_update_order_line_stl(order_id));

-- ---------------------------------------------------------------------------
-- storage (STL bucket)
-- ---------------------------------------------------------------------------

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

-- CRM admins should use portal admin role (not manufacturer-only smilecad)
update smilecad.profiles sp
set role = 'admin'::smilecad.user_role, updated_at = now()
from public.profiles p
where sp.id = p.id
  and lower(trim(coalesce(p.role::text, ''))) in ('admin', 'director')
  and sp.role is distinct from 'admin'::smilecad.user_role;
