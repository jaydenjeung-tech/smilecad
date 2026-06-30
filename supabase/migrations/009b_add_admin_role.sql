-- STEP 2 of 2 — Run AFTER 009a_add_admin_enum.sql has succeeded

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

-- CRM admins → portal admin (not manufacturer-only)
update smilecad.profiles sp
set role = 'admin'::smilecad.user_role, updated_at = now()
from public.profiles p
where sp.id = p.id
  and lower(trim(coalesce(p.role::text, ''))) in ('admin', 'director');

-- sync_profile_from_crm: grant admin to CRM admin/director
create or replace function smilecad.sync_profile_from_crm()
returns smilecad.profiles
language plpgsql
security definer
set search_path = smilecad, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing smilecad.profiles;
  v_crm public.profiles;
  v_auth auth.users;
  v_profile smilecad.profiles;
  v_role text;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_existing
    from smilecad.profiles
   where id = v_user_id
     and is_active = true;

  if found then
    return v_existing;
  end if;

  select * into v_crm from public.profiles where id = v_user_id;
  if not found then
    return null;
  end if;

  v_role := lower(trim(coalesce(v_crm.role::text, '')));
  if v_role not in ('admin', 'director') then
    return null;
  end if;

  select * into v_auth from auth.users where id = v_user_id;

  insert into smilecad.profiles (id, email, name, organization, role)
  values (
    v_user_id,
    v_auth.email,
    coalesce(v_crm.full_name, 'IDOC Admin'),
    'IDOC',
    'admin'::smilecad.user_role
  )
  on conflict (id) do update
  set
    email = excluded.email,
    name = excluded.name,
    organization = excluded.organization,
    role = 'admin'::smilecad.user_role,
    is_active = true,
    updated_at = now()
  returning * into v_profile;

  return v_profile;
end;
$$;

-- RLS: admin can create orders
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

drop policy if exists smilecad_order_lines_insert_us_lab on smilecad.order_lines;
create policy smilecad_order_lines_insert_us_lab
on smilecad.order_lines
for insert
to authenticated
with check (
  (smilecad.is_us_lab() or smilecad.is_admin())
  and smilecad.can_access_order(order_id)
  and exists (
    select 1 from smilecad.orders o
    where o.id = order_id
      and o.organization = smilecad.current_organization()
      and o.status = 'submitted'
  )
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
using (
  (smilecad.is_us_lab() or smilecad.is_admin())
  and smilecad.can_access_order(order_id)
)
with check (
  (smilecad.is_us_lab() or smilecad.is_admin())
  and smilecad.can_access_order(order_id)
);

-- Storage: admin can upload STL too
drop policy if exists smilecad_stl_insert_us_lab on storage.objects;
create policy smilecad_stl_insert_us_lab
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'smilecad-stl'
  and (smilecad.is_us_lab() or smilecad.is_admin())
  and smilecad.can_access_order((storage.foldername(name))[1]::uuid)
  and exists (
    select 1 from smilecad.order_lines ol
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
  and (smilecad.is_us_lab() or smilecad.is_admin())
  and smilecad.can_access_order((storage.foldername(name))[1]::uuid)
)
with check (
  bucket_id = 'smilecad-stl'
  and (smilecad.is_us_lab() or smilecad.is_admin())
  and smilecad.can_access_order((storage.foldername(name))[1]::uuid)
);

drop policy if exists smilecad_stl_delete_smilecad on storage.objects;
create policy smilecad_stl_delete_smilecad
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'smilecad-stl'
  and (smilecad.is_smilecad() or smilecad.is_admin())
);
