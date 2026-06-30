-- =============================================================================
-- SmileCAD B2B Portal — Row Level Security
-- Run in Supabase SQL Editor (step 2 of 3)
-- Prerequisite: 001_smilecad_schema.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper functions (security definer — read profile for current user)
-- ---------------------------------------------------------------------------

create or replace function smilecad.current_profile()
returns smilecad.profiles
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select p.*
    from smilecad.profiles p
   where p.id = auth.uid()
     and p.is_active = true
   limit 1;
$$;

create or replace function smilecad.current_role()
returns smilecad.user_role
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select (smilecad.current_profile()).role;
$$;

create or replace function smilecad.current_organization()
returns text
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select (smilecad.current_profile()).organization;
$$;

create or replace function smilecad.is_smilecad()
returns boolean
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select smilecad.current_role() = 'smilecad';
$$;

create or replace function smilecad.is_us_lab()
returns boolean
language sql
stable
security definer
set search_path = smilecad, public
as $$
  select smilecad.current_role() = 'us_lab';
$$;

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
         or o.organization = smilecad.current_organization()
       )
  );
$$;

revoke all on function smilecad.current_profile() from public;
revoke all on function smilecad.current_role() from public;
revoke all on function smilecad.current_organization() from public;
revoke all on function smilecad.is_smilecad() from public;
revoke all on function smilecad.is_us_lab() from public;
revoke all on function smilecad.can_access_order(uuid) from public;

grant execute on function smilecad.current_profile() to authenticated, service_role;
grant execute on function smilecad.current_role() to authenticated, service_role;
grant execute on function smilecad.current_organization() to authenticated, service_role;
grant execute on function smilecad.is_smilecad() to authenticated, service_role;
grant execute on function smilecad.is_us_lab() to authenticated, service_role;
grant execute on function smilecad.can_access_order(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enable RLS
-- ---------------------------------------------------------------------------

alter table smilecad.profiles enable row level security;
alter table smilecad.orders enable row level security;
alter table smilecad.order_lines enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

drop policy if exists smilecad_profiles_select_own on smilecad.profiles;
create policy smilecad_profiles_select_own
on smilecad.profiles
for select
to authenticated
using (
  id = auth.uid()
  or smilecad.is_smilecad()
);

drop policy if exists smilecad_profiles_update_own on smilecad.profiles;
create policy smilecad_profiles_update_own
on smilecad.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- SmileCAD staff can manage portal users (optional admin)
drop policy if exists smilecad_profiles_manage_by_smilecad on smilecad.profiles;
create policy smilecad_profiles_manage_by_smilecad
on smilecad.profiles
for all
to authenticated
using (smilecad.is_smilecad())
with check (smilecad.is_smilecad());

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
  or organization = smilecad.current_organization()
);

drop policy if exists smilecad_orders_insert_us_lab on smilecad.orders;
create policy smilecad_orders_insert_us_lab
on smilecad.orders
for insert
to authenticated
with check (
  smilecad.is_us_lab()
  and organization = smilecad.current_organization()
  and created_by = auth.uid()
);

drop policy if exists smilecad_orders_update_smilecad on smilecad.orders;
create policy smilecad_orders_update_smilecad
on smilecad.orders
for update
to authenticated
using (smilecad.is_smilecad())
with check (smilecad.is_smilecad());

-- US lab can cancel own submitted orders only (optional)
drop policy if exists smilecad_orders_cancel_own on smilecad.orders;
create policy smilecad_orders_cancel_own
on smilecad.orders
for update
to authenticated
using (
  smilecad.is_us_lab()
  and organization = smilecad.current_organization()
  and status = 'submitted'
)
with check (
  smilecad.is_us_lab()
  and organization = smilecad.current_organization()
  and status in ('submitted', 'cancelled')
);

-- ---------------------------------------------------------------------------
-- order_lines
-- ---------------------------------------------------------------------------

drop policy if exists smilecad_order_lines_select on smilecad.order_lines;
create policy smilecad_order_lines_select
on smilecad.order_lines
for select
to authenticated
using (smilecad.can_access_order(order_id));

drop policy if exists smilecad_order_lines_insert_us_lab on smilecad.order_lines;
create policy smilecad_order_lines_insert_us_lab
on smilecad.order_lines
for insert
to authenticated
with check (
  smilecad.is_us_lab()
  and smilecad.can_access_order(order_id)
  and exists (
    select 1
      from smilecad.orders o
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
using (smilecad.is_smilecad())
with check (smilecad.is_smilecad());

drop policy if exists smilecad_order_lines_update_stl_us_lab on smilecad.order_lines;
create policy smilecad_order_lines_update_stl_us_lab
on smilecad.order_lines
for update
to authenticated
using (
  smilecad.is_us_lab()
  and smilecad.can_access_order(order_id)
)
with check (
  smilecad.is_us_lab()
  and smilecad.can_access_order(order_id)
);
