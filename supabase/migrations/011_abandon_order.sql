-- Abandon (delete) a submitted order created by the current user.
-- Used when STL upload fails after order rows are created.
-- Run in Supabase SQL Editor (after 001–010)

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

create or replace function smilecad.abandon_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = smilecad, public, storage
as $$
declare
  v_order smilecad.orders;
begin
  select * into v_order
    from smilecad.orders
   where id = p_order_id;

  if not found then
    return;
  end if;

  if v_order.created_by is distinct from auth.uid()
     and not smilecad.is_admin() then
    raise exception 'Access denied';
  end if;

  if v_order.status <> 'submitted' then
    raise exception 'Only submitted orders can be abandoned';
  end if;

  delete from storage.objects
   where bucket_id = 'smilecad-stl'
     and (storage.foldername(name))[1] = p_order_id::text;

  delete from smilecad.orders
   where id = p_order_id;
end;
$$;

revoke all on function smilecad.abandon_order(uuid) from public;
grant execute on function smilecad.abandon_order(uuid) to authenticated, service_role;
