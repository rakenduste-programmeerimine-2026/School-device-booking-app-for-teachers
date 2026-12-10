import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DevicePicker } from "./device-picker";
import { RefreshOnBookingChange } from "./refresh-on-booking-change";

const firstValue = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : "";

// Reading searchParams makes this render per request, so availability is never served
// from cache. Do not add "use cache" here.
async function Picker({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  await connection();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(firstValue(params.date)) ? firstValue(params.date) : "";
  const start = /^\d{2}:\d{2}$/.test(firstValue(params.start)) ? firstValue(params.start) : "";
  const end = /^\d{2}:\d{2}$/.test(firstValue(params.end)) ? firstValue(params.end) : "";

  const supabase = await createClient();
  const { data: lessons, error: lessonsError } = await supabase
    .from("lesson_periods")
    .select("lesson_number, starts_time, ends_time")
    .order("lesson_number");

  const { data: devices, error: devicesError } =
    date && start && end && start < end
      ? await supabase.rpc("device_availability", { p_date: date, p_starts: start, p_ends: end })
      : { data: [], error: null };
  // An empty list would look like "no devices"; app/error.tsx explains a failed load instead.
  if (lessonsError ?? devicesError) throw lessonsError ?? devicesError;

  return (
    <DevicePicker
      date={date}
      start={start}
      end={end}
      lessons={lessons ?? []}
      devices={devices ?? []}
    />
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="page">
      <h1 className="page-title">Broneeri seade</h1>
      <p className="hint -mt-4">Vali aeg, seade ja kogus. Vabade seadmete arv uueneb ise.</p>
      <Suspense fallback={<p className="hint">Laen…</p>}>
        <Picker searchParams={searchParams} />
      </Suspense>
      <RefreshOnBookingChange />
    </main>
  );
}
