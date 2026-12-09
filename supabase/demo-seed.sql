-- Resets the demo to a known state (docs/demo-script.md). Run it by hand after `supabase db reset`:
--   Get-Content -Raw supabase/demo-seed.sql | docker exec -i supabase_db_School-device-booking-app-for-teachers psql -U postgres -v ON_ERROR_STOP=1 -q
-- It removes every booking and adds one booking by a demo teacher (no identity, nobody can sign in
-- as it): 20 laptops on next Monday, lesson 2. A teacher who then books 15 laptops on Mondays at
-- lesson 2 gets exactly one conflict in the preview. Re-running is safe. Change history is kept.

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

commit;
