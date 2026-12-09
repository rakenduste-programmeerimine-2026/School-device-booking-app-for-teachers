begin;
select plan(9);

-- Guards over every function in public, so a function added later cannot quietly skip them.
-- Extension functions (pgTAP itself) are left out.
create temporary view own_functions as
  select p.oid, p.proname, p.prosecdef, p.proconfig, p.proacl, p.proowner
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');

select is(
  (select array_agg(proname::text order by proname) from own_functions
   where proconfig is null or not ('search_path=""' = any (proconfig))),
  null,
  'every function sets an empty search_path');
select is(
  (select array_agg(proname::text order by proname) from own_functions f
   where exists (select 1 from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) a
                 where a.grantee = 0 and a.privilege_type = 'EXECUTE')),
  null,
  'no function can be executed by PUBLIC');
select is(
  (select array_agg(proname::text order by proname) from own_functions
   where proname in ('create_booking', 'commit_series', 'update_bookings', 'delete_bookings') and prosecdef),
  array['commit_series', 'create_booking', 'delete_bookings', 'update_bookings'],
  'every booking write function is SECURITY DEFINER');

-- One history row per booking write, through the same functions the app calls.
insert into public.allowed_emails (email, role) values ('teacher@example.com', 'teacher');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'teacher@example.com');
insert into public.device_types (id, name, total_quantity) overriding system value
  values (9951, 'Test integrity laptops', 10);
create function pg_temp.at(days integer) returns text language sql as $$
  select to_char(((current_date + days) + time '09:00') at time zone 'Europe/Tallinn', 'YYYY-MM-DD"T"HH24:MI:SSOF')
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
create temporary table ids as
  select
    public.create_booking(9951, 1, (current_date + 7 + time '09:00') at time zone 'Europe/Tallinn',
                                   (current_date + 7 + time '09:45') at time zone 'Europe/Tallinn') as single_id,
    public.commit_series(9951, jsonb_build_array(
      jsonb_build_object('starts_at', pg_temp.at(14), 'ends_at', pg_temp.at(14)::timestamptz + interval '45 minutes', 'quantity', 1),
      jsonb_build_object('starts_at', pg_temp.at(21), 'ends_at', pg_temp.at(21)::timestamptz + interval '45 minutes', 'quantity', 1),
      jsonb_build_object('starts_at', pg_temp.at(28), 'ends_at', pg_temp.at(28)::timestamptz + interval '45 minutes', 'quantity', 1)
    )) as series_id;
create temporary table series_bookings as
  select id from public.bookings where series_id = (select series_id from ids);

select is(
  public.update_bookings((select min(id) from series_bookings), 'series', null, 2), 3,
  'the series update changes its 3 bookings');
select is(public.delete_bookings((select single_id from ids), 'one'), 1, 'the single booking is deleted');
select is(
  public.delete_bookings((select min(id) from series_bookings), 'series'), 3,
  'the series delete removes its 3 bookings');
reset role;

select is(
  (select array_agg(action::text || '=' || n order by action) from (
     select action, count(*) as n from public.booking_changes
     where coalesce(new_data, old_data) ->> 'device_type_id' = '9951'
     group by action) as counts),
  array['created=4', 'updated=3', 'deleted=4'],
  'history has 4 created, 3 updated and 4 deleted rows: one per write');
select is(
  (select max(n)::int from (
     select count(*) as n from public.booking_changes
     where coalesce(new_data, old_data) ->> 'device_type_id' = '9951'
     group by booking_id, action) as per_write),
  1,
  'no booking has two history rows for the same action');
select ok(
  (select count(*) = 0 from public.booking_series where id = (select series_id from ids))
  and (select count(*) = 9 from public.booking_changes where booking_id in (select id from series_bookings)),
  'after delete_bookings removes the whole series, its 9 history rows remain');

select * from finish();
rollback;
