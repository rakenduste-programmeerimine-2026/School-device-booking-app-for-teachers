# Starts local Supabase and the frontend for the demo. With -Reset it first resets the database,
# loads supabase/demo-seed.sql and allow-lists the given emails (a reset wipes the allow-list).
# Usage: ./scripts/start-demo.ps1 [-Reset] [-Admin me@example.com] [-Teacher teacher@example.com]
param([switch]$Reset, [string]$Admin, [string]$Teacher)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$db = 'supabase_db_School-device-booking-app-for-teachers'

npx supabase start
if ($Reset) {
  npx supabase db reset
  # cmd redirection keeps the file UTF-8; a PowerShell pipe would mangle "Sülearvuti".
  cmd /c "docker exec -i $db psql -U postgres -v ON_ERROR_STOP=1 -q < supabase\demo-seed.sql"
  if ($LASTEXITCODE) { throw 'demo-seed.sql failed' }
  foreach ($row in @(@($Admin, 'admin'), @($Teacher, 'teacher'))) {
    if ($row[0]) {
      $email = $row[0].ToLower()
      docker exec $db psql -U postgres -v ON_ERROR_STOP=1 -q -c "insert into public.allowed_emails (email, role) values ('$email', '$($row[1])') on conflict (email) do update set role = excluded.role"
    }
  }
}
Write-Host 'Open http://127.0.0.1:3000 (not localhost)'
Set-Location frontend
npm run dev
