-- Demo data: made-up teachers with a year of bookings, so the overview, the availability numbers
-- and the change history are not empty in a demo. Load it once, after `supabase db reset` and
-- after demo-seed.sql, which deletes every booking (see README, "Aasta demoandmed"). It is not
-- part of db reset, so the tests keep running against an empty bookings table. It leaves laptops
-- on Mondays and Wednesdays free, so the numbers in docs/demo-script.md still hold.
--
-- Bookings go through the same functions the app calls, as each teacher, so the capacity check
-- applies and the history trigger records who made them. All names and emails are made up.
begin;

insert into public.allowed_emails (email, role) values
  ('mari.tamm@example.com', 'teacher'),
  ('jaan.kask@example.com', 'teacher'),
  ('liis.saar@example.com', 'teacher'),
  ('peeter.mets@example.com', 'teacher');

-- The profile trigger copies full_name from the sign-in metadata, as Google sign-in does.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000d001', 'mari.tamm@example.com', '{"full_name": "Mari Tamm"}'),
  ('00000000-0000-0000-0000-00000000d002', 'jaan.kask@example.com', '{"full_name": "Jaan Kask"}'),
  ('00000000-0000-0000-0000-00000000d003', 'liis.saar@example.com', '{"full_name": "Liis Saar"}'),
  ('00000000-0000-0000-0000-00000000d004', 'peeter.mets@example.com', '{"full_name": "Peeter Mets"}');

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

create function pg_temp.lesson(p_day date, p_lesson integer, out starts_at timestamptz, out ends_at timestamptz)
language sql as $$
  select (p_day + starts_time) at time zone 'Europe/Tallinn', (p_day + ends_time) at time zone 'Europe/Tallinn'
  from public.lesson_periods where lesson_number = p_lesson
$$;

set role authenticated;

-- Mari Tamm: laptops for informatics, Tuesdays and Thursdays, lesson 2, the whole year.
set request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d001", "role": "authenticated"}';
select public.commit_series(pg_temp.device('Sülearvuti'), pg_temp.weekly(array[2, 4], 2, 24));
-- Ozobots for one robotics lesson next week.
select public.create_booking(pg_temp.device('Ozobot'), 12, l.starts_at, l.ends_at)
from pg_temp.lesson(current_date + 7, 5) as l;

-- Jaan Kask: laptops in the same lesson on Tuesdays, so 2 of 30 stay free then.
set request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d002", "role": "authenticated"}';
select public.commit_series(pg_temp.device('Sülearvuti'), pg_temp.weekly(array[2], 2, 4));
-- Tablets on Mondays, lesson 3. Later raised from 15 to 18, which the history shows.
select public.commit_series(pg_temp.device('Tahvelarvuti'), pg_temp.weekly(array[1], 3, 15));
select public.update_bookings(
  (select min(b.id) from public.bookings b
   where b.device_type_id = pg_temp.device('Tahvelarvuti') and b.starts_at > now()),
  'following', null, 18);

-- Liis Saar: LEGO SPIKE on Wednesdays, lesson 4; one date was cancelled.
set request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d003", "role": "authenticated"}';
select public.commit_series(pg_temp.device('LEGO SPIKE'), pg_temp.weekly(array[3], 4, 10));
select public.delete_bookings(
  (select min(b.id) from public.bookings b
   where b.device_type_id = pg_temp.device('LEGO SPIKE') and b.starts_at > now()),
  'one');

-- Peeter Mets: the 3D printer for two afternoons and drones on Fridays.
set request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000d004", "role": "authenticated"}';
select public.create_booking(pg_temp.device('3D-printer'), 1, l.starts_at, l.ends_at)
from pg_temp.lesson(current_date + 2, 7) as l;
select public.create_booking(pg_temp.device('3D-printer'), 1, l.starts_at, l.ends_at)
from pg_temp.lesson(current_date + 9, 7) as l;
select public.commit_series(pg_temp.device('DJI Tello EDU'), pg_temp.weekly(array[5], 6, 6));

reset role;
commit;
