# Security status

Last reviewed: 2026-12-09. Source: issue 81 review (PR 87) and a quick-profile source audit of the whole repo. Source review only, no code was run. The hosted Vercel preview and its Supabase project were not checked.

## What is right

- **Sign-in gate:** every route except `/login` and `/auth/callback` requires a verified session (`getClaims()` in `frontend/proxy.ts`). The OAuth callback uses PKCE and has no open redirect.
- **Allow-list:** only allow-listed emails get an account (trigger on `auth.users`). Removing an email bans the user and deletes their sessions. The last admin cannot be removed.
- **Writes:** all booking writes go through `security definer` functions with an empty `search_path`. They check `auth.uid()`, the allow-list, ownership (teachers change only their own bookings) and capacity under a row lock. Execute is revoked from `public` and `anon`.
- **RLS and grants:** clients cannot write bookings, series or profiles. Only admins write devices, school years, periods, lesson times and the allow-list, and only admins read `booking_changes`. Teachers cannot read other users' emails or roles.
- **History:** `booking_changes` is written only by the trigger, so it cannot be forged or duplicated by clients.
- **Admin actions:** every admin action and page re-checks `getClaims()` and `is_admin()`, and RLS enforces the same independently.
- **Input and errors:** server actions validate quantities and ids. Supabase errors are mapped to Estonian text with a generic fallback, never shown raw. The admin error redirect carries a key, not text.
- **Secrets:** none in the repo or git history. `.env.example` files hold names only. Only `NEXT_PUBLIC_*` values reach the browser. CI runs on `pull_request` with a read-only token.
- **Browser:** no HTML or script injection sinks. URL parameters are validated and database text renders as escaped React text.
- **Tests:** pgTAP covers teacher B against teacher A, anon access and function grants (`supabase/tests/permissions.test.sql`, `edit_delete_bookings.test.sql`).

## What needs fixing

| Priority | Item | Fix |
|---|---|---|
| High, to validate | Email/password signup is enabled with no email confirmation (`supabase/config.toml`: `enable_signup`, `[auth.email] enabled`, `enable_confirmations = false`). The allow-list trigger checks only the email text, so someone who knows an allow-listed address (teacher or admin) may be able to sign up with a password and act as that person. Not run locally. Hosted preview settings unknown. | Disable the email provider in `config.toml` and in the hosted Supabase project (Authentication, Providers, Email), or require the Google provider in the trigger. Add a pgTAP case that an unconfirmed email signup is refused. Check the hosted project first. |
| Low | `/haldus?error=constructor` crashes the admin page (plain-object lookup in `frontend/app/haldus/error-messages.ts`). Self-inflicted, no data exposed. | Use `Object.hasOwn` or a `Map`. |
| Low | A removed user keeps read access for up to the token lifetime (1 hour). Writes are blocked at once. | Shorten `jwt_expiry` or check the allow-list in read policies. |
| Low | No framing or baseline security headers. | Add `frame-ancestors 'none'`, `X-Content-Type-Options` and `Referrer-Policy` in `frontend/next.config.ts`. |
| Low | Two admins removing each other at the same moment can leave no admin (the last-admin guard is an after-row trigger). Recoverable with SQL. | Lock the admin rows in the trigger. |
| Hygiene | The repo root has no `.gitignore`, and `dev.log`, `supabase/pilot-seed.sql` and `supabase/snippets/` are untracked and unignored. CI actions use mutable version tags. `supabase/pilot-seed.sql` creates a demo account. | Add the root `.gitignore`, pin actions to commit SHAs, and remove the demo account after the pilot. |

## Not covered

- The hosted Vercel preview and its Supabase Auth settings. Check that sign-in refuses an email that is not on the allow-list.
- Admin lowering a device quantity or archiving it while bookings exist.
- Cost of the history trigger on large bulk edits.
- Identity linking between Google and password accounts.
- Dependency vulnerabilities (`npm audit` was not run).
