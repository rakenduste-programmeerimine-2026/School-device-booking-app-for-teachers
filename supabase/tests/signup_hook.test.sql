begin;
select plan(3);

select is(public.before_user_created('{"user":{"app_metadata":{"provider":"google"}}}'), '{}'::jsonb,
  'a Google signup passes');
select is(public.before_user_created('{"user":{"app_metadata":{"provider":"email"}}}') -> 'error' ->> 'http_code', '403',
  'an email signup is refused');
select ok(not has_function_privilege('authenticated', 'public.before_user_created(jsonb)', 'execute'),
  'clients cannot call the hook');

select * from finish();
rollback;
