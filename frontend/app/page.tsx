import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DevicePicker } from "./device-picker";
import { RefreshOnBookingChange } from "./refresh-on-booking-change";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

async function CurrentUser() {
  // getClaims() reads the current time, which Next refuses to prerender; wait for a request first.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const { data: profile } = await supabase
    .from("profiles")
    .select("email, role")
    .eq("id", data!.claims.sub)
    .single();
  return (
    <div className="flex flex-col gap-2">
      <p>
        {profile?.email} ({profile?.role === "admin" ? "admin" : "õpetaja"})
      </p>
      {profile?.role === "admin" && (
        <Link href="/haldus" className="underline">
          Haldus
        </Link>
      )}
      <form action={signOut}>
        <button className="underline">Logi välja</button>
      </form>
    </div>
  );
}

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
    <main className="flex flex-col gap-6 p-8">
      <Suspense>
        <CurrentUser />
      </Suspense>
      <Link href="/broneeringud" className="underline">
        Vaata broneeringuid
      </Link>
      <Link href="/broneeringud/sari" className="underline">
        Korduv broneering
      </Link>
      <Link href="/broneeringud/minu" className="underline">
        Minu broneeringud
      </Link>
      <h1 className="text-2xl font-semibold">Broneeri seade</h1>
      <Suspense fallback={<p>Laadin seadmeid…</p>}>
        <Picker searchParams={searchParams} />
      </Suspense>
      <RefreshOnBookingChange />
    </main>
  );
}
