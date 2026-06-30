-- Case number sequence: SC-000001, SC-000002, ...
-- Run in Supabase SQL Editor (after smilecad schema exists)

create sequence if not exists smilecad.case_number_seq
  start with 1
  increment by 1
  minvalue 1
  no maxvalue
  cache 1;

-- Sync sequence from existing case numbers (if any)
select setval(
  'smilecad.case_number_seq',
  greatest(
    1,
    coalesce(
      (
        select max((regexp_match(case_no, '^SC-([0-9]{6})$'))[1]::bigint)
        from smilecad.order_lines
      ),
      0
    )
  ),
  true
);

create or replace function smilecad.generate_case_number()
returns text
language plpgsql
security definer
set search_path = smilecad, public
as $$
declare
  v_seq bigint;
begin
  v_seq := nextval('smilecad.case_number_seq');
  return 'SC-' || lpad(v_seq::text, 6, '0');
end;
$$;

create or replace function smilecad.generate_case_numbers(p_count integer)
returns text[]
language plpgsql
security definer
set search_path = smilecad, public
as $$
declare
  v_result text[] := '{}';
  i integer;
begin
  if p_count < 1 or p_count > 30 then
    raise exception 'count must be between 1 and 30';
  end if;

  for i in 1..p_count loop
    v_result := array_append(v_result, smilecad.generate_case_number());
  end loop;

  return v_result;
end;
$$;

revoke all on function smilecad.generate_case_number() from public;
revoke all on function smilecad.generate_case_numbers(integer) from public;
grant execute on function smilecad.generate_case_number() to authenticated, service_role;
grant execute on function smilecad.generate_case_numbers(integer) to authenticated, service_role;
