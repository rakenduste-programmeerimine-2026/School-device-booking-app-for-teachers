import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "./booking-form";

// Read per request (inside Suspense), so the lists are never cached.
async function Form() {
  const supabase = await createClient();
  const [{ data: devices, error: devicesError }, { data: lessons, error: lessonsError }] = await Promise.all([
    supabase.from("device_types").select("id, name, total_quantity").is("archived_at", null).order("name"),
    supabase.from("lesson_periods").select("id, lesson_number, starts_time, ends_time").order("lesson_number"),
  ]);
  // An empty list would look like "no devices"; app/error.tsx explains a failed load instead.
  if (devicesError ?? lessonsError) throw devicesError ?? lessonsError;
  if (!devices?.length) return <p>Broneeritavaid seadmeid pole.</p>;
  return <BookingForm devices={devices ?? []} lessons={lessons ?? []} />;
}

export default function NewBookingPage() {
  return (
    <main className="p-8">
      <h1 className="mb-4 text-2xl font-semibold">Uus broneering</h1>
      <Suspense fallback={<p>Laadin…</p>}>
        <Form />
      </Suspense>
    </main>
  );
}
