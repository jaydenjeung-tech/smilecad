-- Check login readiness for IDOC SmileCAD Admin
-- Run in Supabase SQL Editor

-- 1) Auth user + password set?
select
  id,
  email,
  email_confirmed_at is not null as email_confirmed,
  encrypted_password is not null as has_password,
  coalesce(raw_app_meta_data->>'provider', 'email') as provider,
  created_at,
  last_sign_in_at
from auth.users
where id = '6f5c62e4-46c6-4c58-896a-397868a1f658';

-- 2) Portal profile registered?
select id, email, name, organization, role, is_active
from smilecad.profiles
where id = '6f5c62e4-46c6-4c58-896a-397868a1f658';
