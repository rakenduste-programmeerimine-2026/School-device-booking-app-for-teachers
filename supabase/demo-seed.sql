-- Resets the demo to a known state (docs/demo-script.md). Run it by hand after `supabase db reset`:
--   cmd /c "docker exec -i supabase_db_School-device-booking-app-for-teachers psql -U postgres -v ON_ERROR_STOP=1 -q < supabase\demo-seed.sql"
-- It removes every booking and adds one booking by a demo teacher (no identity, nobody can sign in
-- as it): 20 laptops on next Monday, lesson 2. A teacher who then books 15 laptops on Mondays at
-- lesson 2 gets exactly one conflict in the preview. Re-running is safe. Change history is kept.
--
-- It also adds four made-up teachers with a year of bookings, so the overview, availability and
-- change history are not empty. They leave laptops free on Mondays and Wednesdays, so the numbers
-- in the demo script still hold.
--
-- Demo data only: it deletes every booking and adds made-up users (`.invalid` addresses, which can
-- never receive mail). Run it on a local database or the preview project, never on the pilot's.

begin;

insert into public.allowed_emails (email, role) values ('katse@demo.invalid', 'teacher')
on conflict (email) do nothing;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'katse@demo.invalid', jsonb_build_object('full_name', 'Katsebroneering'), now(), now()
where not exists (select 1 from auth.users where email = 'katse@demo.invalid');

delete from public.booking_series;

do $$
declare
  owner uuid := (select id from public.profiles where email = 'katse@demo.invalid');
  day date := date_trunc('week', current_date)::date + 7;
  lesson_row public.lesson_periods;
  new_series_id bigint;
begin
  select * into strict lesson_row from public.lesson_periods where lesson_number = 2;

  -- Attribute the write to the demo teacher so the change history shows a name.
  perform set_config('request.jwt.claims', json_build_object('sub', owner)::text, true);

  insert into public.booking_series (owner_id) values (owner) returning id into new_series_id;
  insert into public.bookings (series_id, device_type_id, quantity, starts_at, ends_at)
  values (new_series_id, (select id from public.device_types where name = 'Sülearvuti'), 20,
          (day + lesson_row.starts_time) at time zone 'Europe/Tallinn',
          (day + lesson_row.ends_time) at time zone 'Europe/Tallinn');
end;
$$;

-- A year of bookings by made-up teachers. The profile trigger copies full_name from the sign-in
-- metadata, as Google sign-in does.
insert into public.allowed_emails (email, role) values
  ('mari.tamm@demo.invalid', 'teacher'),
  ('jaan.kask@demo.invalid', 'teacher'),
  ('liis.saar@demo.invalid', 'teacher'),
  ('peeter.mets@demo.invalid', 'teacher')
on conflict (email) do nothing;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select teacher.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       teacher.email, jsonb_build_object('full_name', teacher.full_name), now(), now()
from (values
  ('00000000-0000-0000-0000-00000000d001'::uuid, 'mari.tamm@demo.invalid', 'Mari Tamm'),
  ('00000000-0000-0000-0000-00000000d002'::uuid, 'jaan.kask@demo.invalid', 'Jaan Kask'),
  ('00000000-0000-0000-0000-00000000d003'::uuid, 'liis.saar@demo.invalid', 'Liis Saar'),
  ('00000000-0000-0000-0000-00000000d004'::uuid, 'peeter.mets@demo.invalid', 'Peeter Mets')
) as teacher (id, email, full_name)
where not exists (select 1 from auth.users where email = teacher.email);

create function pg_temp.device(p_name text) returns bigint language sql as $$
  select id from public.device_types where name = p_name
$$;

-- A weekly series over the whole school year on the given ISO weekdays (1 = Monday) and lesson,
-- skipping non-teaching periods, as the series form generates it: local Tallinn wall-clock times.
create function pg_temp.weekly(p_weekdays integer[], p_lesson integer, p_quantity integer)
returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
           'starts_at', (day + lesson.starts_time) at time zone 'Europe/Tallinn',
           'ends_at', (day + lesson.ends_time) at time zone 'Europe/Tallinn',
           'quantity', p_quantity) order by day)
  from (select * from public.school_years order by starts_on desc limit 1) as year,
       public.lesson_periods as lesson,
       -- generate_series over dates yields timestamptz; as a date, date + time is a local wall time.
       generate_series(year.starts_on, year.ends_on, interval '1 day') as series (moment),
       cast(series.moment as date) as day
  where lesson.lesson_number = p_lesson
    and extract(isodow from day) = any (p_weekdays)
    and not exists (
      select 1 from public.non_teaching_periods p
      where p.school_year_id = year.id and day between p.starts_on and p.ends_on)
$$;

-- A lesson on the n-th school day after today (a weekday outside non-teaching periods), so a
-- single booking never lands on a weekend or in a break.
create function pg_temp.lesson_on_school_day(p_n integer, p_lesson integer, out starts_at timestamptz, out ends_at timestamptz)
language sql as $$
  select (school_day.day + lesson.starts_time) at time zone 'Europe/Tallinn',
         (school_day.day + lesson.ends_time) at time zone 'Europe/Tallinn'
  from public.lesson_periods as lesson,
       (select day
        from generate_series(current_date + 1, current_date + 60, interval '1 day') as series (moment),
             cast(series.moment as date) as day
        where extract(isodow from day) < 6
          and not exists (
            select 1 from public.non_teaching_periods p where day between p.starts_on and p.ends_on)
        order by day offset p_n - 1 limit 1) as school_day
  where lesson.lesson_number = p_lesson
$$;

-- The earliest future booking of a device, the one a teacher would click to edit from there on.
create function pg_temp.next_booking(p_device_type_id bigint) returns setof bigint language sql as $$
  select id from public.bookings
  where device_type_id = p_device_type_id and starts_at > now()
  order by starts_at limit 1
$$;

-- As each teacher, through the app's own functions, so the capacity check applies and the history
-- records who made each change.
set local role authenticated;

-- Mari Tamm: laptops for informatics, Tuesdays and Thursdays, lesson 2, the whole year.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d001", "role": "authenticated"}';
select public.commit_series(pg_temp.device('Sülearvuti'), pg_temp.weekly(array[2, 4], 2, 24));
-- Ozobots for one robotics lesson.
select public.create_booking(pg_temp.device('Ozobot'), 12, l.starts_at, l.ends_at)
from pg_temp.lesson_on_school_day(5, 5) as l;

-- Jaan Kask: laptops in the same lesson on Tuesdays, so 2 of 30 stay free then.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d002", "role": "authenticated"}';
select public.commit_series(pg_temp.device('Sülearvuti'), pg_temp.weekly(array[2], 2, 4));
-- Tablets on Mondays, lesson 3. Later raised from 15 to 18, which the history shows.
select public.commit_series(pg_temp.device('Tahvelarvuti'), pg_temp.weekly(array[1], 3, 15));
select public.update_bookings(id, 'following', null, 18)
from pg_temp.next_booking(pg_temp.device('Tahvelarvuti')) as id;

-- Liis Saar: LEGO SPIKE on Wednesdays, lesson 4; one date was cancelled.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d003", "role": "authenticated"}';
select public.commit_series(pg_temp.device('LEGO SPIKE'), pg_temp.weekly(array[3], 4, 10));
select public.delete_bookings(id, 'one')
from pg_temp.next_booking(pg_temp.device('LEGO SPIKE')) as id;

-- Peeter Mets: the 3D printer for two afternoons and drones on Fridays.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d004", "role": "authenticated"}';
select public.create_booking(pg_temp.device('3D-printer'), 1, l.starts_at, l.ends_at)
from pg_temp.lesson_on_school_day(2, 7) as l;
select public.create_booking(pg_temp.device('3D-printer'), 1, l.starts_at, l.ends_at)
from pg_temp.lesson_on_school_day(7, 7) as l;
select public.commit_series(pg_temp.device('DJI Tello EDU'), pg_temp.weekly(array[5], 6, 6));

commit;
