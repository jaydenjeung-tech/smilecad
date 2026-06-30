-- Register SmileCAD manufacturer profile
-- User: 7c0ba860-6699-49c1-a1b2-1ed553ddd33d
-- Run in Supabase SQL Editor

insert into smilecad.profiles (id, email, name, organization, role)
select
  u.id,
  u.email,
  coalesce(
    u.raw_user_meta_data->>'full_name',
    u.raw_user_meta_data->>'name',
    'SmileCAD Production'
  ),
  'SmileCAD Korea',
  'smilecad'::smilecad.user_role
from auth.users u
where u.id = '7c0ba860-6699-49c1-a1b2-1ed553ddd33d'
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
where id = '7c0ba860-6699-49c1-a1b2-1ed553ddd33d';
