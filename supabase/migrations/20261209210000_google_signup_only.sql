-- The allow-list checks only the email text, so an open password signup would let anyone claim a
-- listed address. Runs before public signups only: admin-created users do not pass through it.
create function public.before_user_created(event jsonb) returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if event -> 'user' -> 'app_metadata' ->> 'provider' is distinct from 'google' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'signup_not_allowed'));
  end if;
  return '{}'::jsonb;
end;
$$;

revoke execute on function public.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;
