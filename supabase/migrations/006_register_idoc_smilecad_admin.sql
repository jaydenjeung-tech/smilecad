-- Register IDOC SmileCAD Admin
-- User: 6f5c62e4-46c6-4c58-896a-397868a1f658
-- Run in Supabase SQL Editor

insert into smilecad.profiles (id, email, name, organization, role)
select
  u.id,
  u.email,
  coalesce(
    u.raw_user_meta_data->>'full_name',
    u.raw_user_meta_data->>'name',
    'IDOC SmileCAD Admin'
  ),
  'IDOC SmileCAD',
  'smilecad'::smilecad.user_role
from auth.users u
where u.id = '6f5c62e4-46c6-4c58-896a-397868a1f658'
on conflict (id) do update
set
  email = excluded.email,
  name = excluded.name,
  organization = excluded.organization,
  role = excluded.role,
  is_active = true,
  updated_at = now();

-- Verify
select id, email, name, organization, role, is_active
from smilecad.profiles
where id = '6f5c62e4-46c6-4c58-896a-397868a1f658';
