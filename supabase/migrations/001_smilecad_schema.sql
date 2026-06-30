-- =============================================================================
-- SmileCAD B2B Portal — Schema (IDOC-ULTRAN CRM, isolated `smilecad` schema)
-- Run in Supabase SQL Editor (step 1 of 3)
-- =============================================================================

create schema if not exists smilecad;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

do $$ begin
  create type smilecad.user_role as enum ('us_lab', 'smilecad');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type smilecad.arch as enum ('upper', 'lower');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type smilecad.order_type as enum ('normal', 'sample', 'remake');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type smilecad.order_status as enum (
    'submitted',
    'confirmed',
    'in_production',
    'shipped',
    'delivered',
    'cancelled'
  );
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles (links auth.users → portal role)
-- Create auth users first, then insert rows here.
-- ---------------------------------------------------------------------------

create table if not exists smilecad.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null,
  organization text not null,
  role smilecad.user_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint smilecad_profiles_email_unique unique (email)
);

create index if not exists smilecad_profiles_role_idx
  on smilecad.profiles (role);

create index if not exists smilecad_profiles_organization_idx
  on smilecad.profiles (organization);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------

create table if not exists smilecad.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null,
  organization text not null,
  created_by uuid references smilecad.profiles (id) on delete set null,
  created_by_name text not null,
  status smilecad.order_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint smilecad_orders_order_number_unique unique (order_number)
);

create index if not exists smilecad_orders_organization_idx
  on smilecad.orders (organization);

create index if not exists smilecad_orders_status_idx
  on smilecad.orders (status);

create index if not exists smilecad_orders_created_at_idx
  on smilecad.orders (created_at desc);

-- ---------------------------------------------------------------------------
-- Order lines (one row per arch / STL file)
-- ---------------------------------------------------------------------------

create table if not exists smilecad.order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references smilecad.orders (id) on delete cascade,
  line_no integer not null,
  product text not null default 'NT-TAINER',
  quantity smallint not null,
  thickness text not null default '0.38mm',
  received_date date not null,
  case_no text not null,
  arch smilecad.arch not null,
  order_type smilecad.order_type not null,
  scope text not null,
  stl_filename text not null,
  stl_storage_path text,
  stl_uploaded boolean not null default false,
  memo text,
  status smilecad.order_status not null default 'submitted',
  tracking_number text,
  shipped_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint smilecad_order_lines_line_no_unique unique (order_id, line_no),
  constraint smilecad_order_lines_quantity_check check (quantity in (1, 2)),
  constraint smilecad_order_lines_scope_check check (
    scope in ('2T', '3T', '4T', '5T', '6T', '7T', '8T')
  ),
  constraint smilecad_order_lines_case_no_trimmed check (trim(case_no) <> '')
);

create index if not exists smilecad_order_lines_order_id_idx
  on smilecad.order_lines (order_id);

create index if not exists smilecad_order_lines_status_idx
  on smilecad.order_lines (status);

create index if not exists smilecad_order_lines_case_no_idx
  on smilecad.order_lines (case_no);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function smilecad.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists smilecad_profiles_set_updated_at on smilecad.profiles;
create trigger smilecad_profiles_set_updated_at
before update on smilecad.profiles
for each row execute function smilecad.set_updated_at();

drop trigger if exists smilecad_orders_set_updated_at on smilecad.orders;
create trigger smilecad_orders_set_updated_at
before update on smilecad.orders
for each row execute function smilecad.set_updated_at();

drop trigger if exists smilecad_order_lines_set_updated_at on smilecad.order_lines;
create trigger smilecad_order_lines_set_updated_at
before update on smilecad.order_lines
for each row execute function smilecad.set_updated_at();

-- Order number: ORD-YYYYMMDD-001
create or replace function smilecad.generate_order_number()
returns text
language plpgsql
as $$
declare
  v_prefix text;
  v_seq integer;
begin
  v_prefix := 'ORD-' || to_char(now() at time zone 'utc', 'YYYYMMDD');
  select count(*) + 1
    into v_seq
    from smilecad.orders
   where order_number like v_prefix || '-%';
  return v_prefix || '-' || lpad(v_seq::text, 3, '0');
end;
$$;

-- STL filename: IDOC_YYMMDD_CaseNo_NT_U/L_N/S/R.stl
create or replace function smilecad.generate_stl_filename(
  p_received_date date,
  p_case_no text,
  p_arch smilecad.arch,
  p_order_type smilecad.order_type
)
returns text
language plpgsql
immutable
as $$
declare
  v_case_no text;
  v_arch_code text;
  v_type_code text;
begin
  v_case_no := regexp_replace(trim(p_case_no), '\s+', '', 'g');
  v_arch_code := case p_arch when 'upper' then 'U' else 'L' end;
  v_type_code := case p_order_type
    when 'normal' then 'N'
    when 'sample' then 'S'
    else 'R'
  end;
  return format(
    'IDOC_%s_%s_NT_%s_%s.stl',
    to_char(p_received_date, 'YYMMDD'),
    v_case_no,
    v_arch_code,
    v_type_code
  );
end;
$$;

-- Default storage path for a line
create or replace function smilecad.default_stl_storage_path(
  p_order_id uuid,
  p_line_id uuid
)
returns text
language sql
immutable
as $$
  select p_order_id::text || '/' || p_line_id::text || '.stl';
$$;

-- Sync parent order status from line statuses
create or replace function smilecad.sync_order_status_from_lines()
returns trigger
language plpgsql
as $$
declare
  v_order_id uuid;
  v_new_status smilecad.order_status;
  v_total integer;
  v_cancelled integer;
  v_delivered integer;
  v_shipped integer;
  v_in_production integer;
  v_confirmed integer;
begin
  v_order_id := coalesce(new.order_id, old.order_id);

  select
    count(*),
    count(*) filter (where status = 'cancelled'),
    count(*) filter (where status = 'delivered'),
    count(*) filter (where status = 'shipped'),
    count(*) filter (where status = 'in_production'),
    count(*) filter (where status = 'confirmed')
  into
    v_total,
    v_cancelled,
    v_delivered,
    v_shipped,
    v_in_production,
    v_confirmed
  from smilecad.order_lines
  where order_id = v_order_id;

  if v_total = 0 then
    return coalesce(new, old);
  end if;

  if v_cancelled = v_total then
    v_new_status := 'cancelled';
  elsif v_delivered = v_total then
    v_new_status := 'delivered';
  elsif v_shipped > 0 then
    v_new_status := 'shipped';
  elsif v_in_production > 0 then
    v_new_status := 'in_production';
  elsif v_confirmed > 0 then
    v_new_status := 'confirmed';
  else
    v_new_status := 'submitted';
  end if;

  update smilecad.orders
     set status = v_new_status,
         updated_at = now()
   where id = v_order_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists smilecad_order_lines_sync_order_status on smilecad.order_lines;
create trigger smilecad_order_lines_sync_order_status
after insert or update of status or delete on smilecad.order_lines
for each row execute function smilecad.sync_order_status_from_lines();

-- ---------------------------------------------------------------------------
-- Grants (Supabase API access)
-- ---------------------------------------------------------------------------

grant usage on schema smilecad to postgres, anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema smilecad
  to postgres, service_role;

grant select, insert, update on smilecad.profiles to authenticated;
grant select, insert, update on smilecad.orders to authenticated;
grant select, insert, update on smilecad.order_lines to authenticated;

grant usage on all sequences in schema smilecad to authenticated, service_role;
grant execute on all functions in schema smilecad to authenticated, service_role;

alter default privileges in schema smilecad
grant select, insert, update, delete on tables to postgres, service_role;

alter default privileges in schema smilecad
grant select, insert, update on tables to authenticated;
