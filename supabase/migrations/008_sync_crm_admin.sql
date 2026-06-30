-- Auto-grant SmileCAD portal access to existing CRM admins
-- Run in Supabase SQL Editor (step 8)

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

  select * into v_crm
    from public.profiles
   where id = v_user_id;

  if not found then
    return null;
  end if;

  v_role := lower(trim(coalesce(v_crm.role::text, '')));

  -- CRM admins (and directors) get SmileCAD manufacturer access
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
    'smilecad'
  )
  on conflict (id) do update
  set
    email = excluded.email,
    name = excluded.name,
    organization = excluded.organization,
    role = excluded.role,
    is_active = true,
    updated_at = now()
  returning * into v_profile;

  return v_profile;
end;
$$;

revoke all on function smilecad.sync_profile_from_crm() from public;
grant execute on function smilecad.sync_profile_from_crm() to authenticated, service_role;

-- One-time: sync all current CRM admins now
insert into smilecad.profiles (id, email, name, organization, role)
select
  p.id,
  u.email,
  coalesce(p.full_name, 'IDOC Admin'),
  'IDOC',
  'smilecad'::smilecad.user_role
from public.profiles p
join auth.users u on u.id = p.id
where lower(trim(coalesce(p.role::text, ''))) in ('admin', 'director')
on conflict (id) do update
set
  email = excluded.email,
  name = excluded.name,
  organization = excluded.organization,
  role = excluded.role,
  is_active = true,
  updated_at = now();
