import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";
import { addDays, tallinnDate, tallinnToIso } from "@/lib/tallinn-time";

type PeriodKind = Database["public"]["Enums"]["non_teaching_kind"];

// Each kind gets its own label and colour so a break, a holiday and a day off look different.
const periodStyles: Record<PeriodKind, { label: string; className: string }> = {
  break: { label: "Koolivaheaeg", className: "bg-amber-100 text-amber-900" },
  public_holiday: { label: "Riigipüha", className: "bg-red-100 text-red-900" },
  day_off: { label: "Õppetöövaba päev", className: "bg-sky-100 text-sky-900" },
};

const clock = new Intl.DateTimeFormat("et-EE", {
  timeZone: "Europe/Tallinn",
  hour: "2-digit",
  minute: "2-digit",
});

// Dates are plain calendar days, so format them in UTC to avoid shifting the day.
const dayHeading = new Intl.DateTimeFormat("et-EE", {
  timeZone: "UTC",
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const shortDate = new Intl.DateTimeFormat("et-EE", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

const todayInTallinn = () => tallinnDate(Date.now());

function mondayOf(date: string): string {
  const weekday = asDate(date).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

// Reading searchParams makes this render per request, so bookings are never served from
// cache. Do not add "use cache" here.
async function Week({ searchParams }: Pick<PageProps<"/broneeringud">, "searchParams">) {
  const { week } = await searchParams;
  // The format check alone lets through impossible dates such as 2026-13-45, which would make
  // addDays throw, so an unparseable date also falls back to this week.
  const requested =
    typeof week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(week) && !Number.isNaN(asDate(week).getTime())
      ? week
      : "";
  // "Today" must be the request's date, not the build's.
  await connection();
  const monday = mondayOf(requested || todayInTallinn());
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const sunday = days[6];

  const supabase = await createClient();
  const [{ data: bookings, error: bookingsError }, { data: periods, error: periodsError }] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, quantity, starts_at, ends_at, device_types(name), booking_series(profile_names(full_name))")
      // Half-open overlap with [Monday 00:00, next Monday 00:00) in Tallinn time.
      .lt("starts_at", tallinnToIso(addDays(monday, 7), "00:00"))
      .gt("ends_at", tallinnToIso(monday, "00:00"))
      .order("starts_at"),
    supabase
      .from("non_teaching_periods")
      .select("id, kind, name, starts_on, ends_on")
      // Period days are inclusive.
      .lte("starts_on", sunday)
      .gte("ends_on", monday),
  ]);
  // An empty week would look like "no bookings"; app/error.tsx explains a failed load instead.
  if (bookingsError ?? periodsError) throw bookingsError ?? periodsError;

  return (
    <>
      <nav aria-label="Nädalad" className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={`?week=${addDays(monday, -7)}`} className="link">
          Eelmine nädal
        </Link>
        <span className="font-semibold">
          {shortDate.format(asDate(monday))} – {shortDate.format(asDate(sunday))}
        </span>
        <Link href={`?week=${addDays(monday, 7)}`} className="link">
          Järgmine nädal
        </Link>
      </nav>

      {days.map((day) => {
        const dayPeriods = (periods ?? []).filter((p) => p.starts_on <= day && day <= p.ends_on);
        const dayBookings = (bookings ?? []).filter((b) => tallinnDate(b.starts_at) === day);
        return (
          <section key={day} className="card flex flex-col gap-2">
            <h2 className="flex flex-wrap items-center gap-2 font-semibold">
              {dayHeading.format(asDate(day))}
              {dayPeriods.map((p) => (
                <span key={p.id} className={`rounded-md px-2 text-sm font-normal ${periodStyles[p.kind].className}`}>
                  {periodStyles[p.kind].label}: {p.name}
                </span>
              ))}
            </h2>
            {dayBookings.length === 0 ? (
              <p className="hint">Broneeringuid pole</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {dayBookings.map((b) => (
                  <li key={b.id}>
                    {clock.format(new Date(b.starts_at))}–{clock.format(new Date(b.ends_at))} ·{" "}
                    {b.device_types.name} · {b.quantity} tk ·{" "}
                    {b.booking_series.profile_names?.full_name ?? "Nimeta kasutaja"}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}

// Read-only on purpose: there are no edit or delete controls here, and clients cannot write
// bookings directly anyway (no grants, RLS).
export default function BookingsOverviewPage({ searchParams }: PageProps<"/broneeringud">) {
  return (
    <main className="page">
      <h1 className="page-title">Broneeringute ülevaade</h1>
      <Suspense fallback={<p className="hint">Laen…</p>}>
        <Week searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
