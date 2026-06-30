-- =============================================================================
-- SmileCAD B2B Portal — Seed portal profiles
-- Run AFTER creating users in Authentication → Users
-- Replace UUIDs with real auth.users.id values
-- =============================================================================

-- Step 1: Create users in Supabase Dashboard → Authentication → Users
--   lab@idoc.com          (US Lab)
--   orders@smilecad.co.kr (SmileCAD Korea)
--
-- Step 2: Copy each user's UUID and paste below, then run this script.

-- Example (replace with real UUIDs):
/*
insert into smilecad.profiles (id, email, name, organization, role)
values
  (
    '00000000-0000-0000-0000-000000000001',
    'lab@idoc.com',
    'IDOC Lab Admin',
    'IDOC US Lab',
    'us_lab'
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'orders@smilecad.co.kr',
    'SmileCAD Production',
    'SmileCAD Korea',
    'smilecad'
  )
on conflict (id) do update
set
  email = excluded.email,
  name = excluded.name,
  organization = excluded.organization,
  role = excluded.role,
  is_active = true,
  updated_at = now();
*/

-- ---------------------------------------------------------------------------
-- Auto-link helper: run once after a new auth user signs up (optional)
-- Requires trigger on auth.users — enable only if you want auto profile rows.
-- ---------------------------------------------------------------------------

create or replace function smilecad.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = smilecad, public
as $$
begin
  -- Default: no auto profile. Assign role manually in smilecad.profiles.
  -- Uncomment and customize if you store role in raw_user_meta_data:
  /*
  insert into smilecad.profiles (id, email, name, organization, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'organization', 'Unknown'),
    coalesce((new.raw_user_meta_data->>'role')::smilecad.user_role, 'us_lab')
  )
  on conflict (id) do nothing;
  */
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Sample order insert (for testing after profiles exist)
-- ---------------------------------------------------------------------------

/*
with new_order as (
  insert into smilecad.orders (
    order_number,
    organization,
    created_by,
    created_by_name,
    status
  )
  values (
    smilecad.generate_order_number(),
    'IDOC US Lab',
    '00000000-0000-0000-0000-000000000001',
    'IDOC Lab Admin',
    'submitted'
  )
  returning id
)
insert into smilecad.order_lines (
  order_id,
  line_no,
  quantity,
  received_date,
  case_no,
  arch,
  order_type,
  scope,
  stl_filename,
  stl_storage_path
)
select
  new_order.id,
  1,
  1,
  current_date,
  'C0001',
  'upper',
  'normal',
  '6T',
  smilecad.generate_stl_filename(current_date, 'C0001', 'upper', 'normal'),
  smilecad.default_stl_storage_path(new_order.id, gen_random_uuid())
from new_order;
*/
