"use client";

import { startTransition, useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { createBooking, type BookingState } from "./broneeringud/actions";

export type Lesson = { lesson_number: number; starts_time: string; ends_time: string };
export type DeviceAvailability = {
  id: number;
  name: string;
  total_quantity: number;
  free_quantity: number;
};

type Props = {
  date: string;
  start: string;
  end: string;
  lessons: Lesson[];
  devices: DeviceAvailability[];
};

// Postgres returns "08:15:00"; time inputs and the URL use "08:15".
const hhmm = (time: string) => time.slice(0, 5);

// A selectable tile: the radio itself stays in the DOM, so keyboards and screen readers use it
// as a normal radio group, while the whole tile is the click target.
const tile =
  "flex cursor-pointer items-center gap-3 rounded-md border border-muted px-3 py-2 has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:checked]:font-semibold has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";

// Three numbered steps on one screen, so a teacher sees every choice and every device's
// availability at once instead of opening dropdowns.
export function DevicePicker({ date, start, end, lessons, devices }: Props) {
  const router = useRouter();
  const [state, action, pending] = useActionState<BookingState, FormData>(createBooking, {});
  const [range, setRange] = useState({ date, start, end });
  const selectedLesson = lessons.find(
    (l) => hhmm(l.starts_time) === range.start && hhmm(l.ends_time) === range.end,
  );
  // A time that matches no lesson can only have been typed in, so it opens as free time.
  const [freeTime, setFreeTime] = useState(Boolean(start && end && !selectedLesson));
  const [deviceId, setDeviceId] = useState("");
  // Kept as text so a cleared field stays empty instead of becoming NaN.
  const [quantity, setQuantity] = useState("1");

  // Availability is computed on the server, so a new range goes into the URL and the
  // server component re-renders with fresh numbers.
  function changeRange(next: Partial<typeof range>) {
    const updated = { ...range, ...next };
    setRange(updated);
    router.replace(`?${new URLSearchParams(updated)}`, { scroll: false });
  }

  const device = devices.find((d) => String(d.id) === deviceId);
  const isSingleObject = device?.total_quantity === 1;
  const rangeIsValid = range.date && range.start && range.end && range.start < range.end;
  const wanted = isSingleObject ? 1 : Number(quantity);
  const step = (by: number) =>
    setQuantity(String(Math.min(Math.max((Number(quantity) || 0) + by, 1), device?.total_quantity ?? 1)));

  return (
    <form
      // Not action={action}: React resets a form after its action runs, which would clear the
      // checked radios while their state still says they are chosen.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex max-w-2xl flex-col gap-8"
    >
      {/* Sent whether the time came from a lesson or was typed in. */}
      <input type="hidden" name="startTime" value={range.start} />
      <input type="hidden" name="endTime" value={range.end} />

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-lg font-semibold">1. Millal?</legend>
        <label className="flex max-w-xs flex-col gap-1">
          Kuupäev
          <input
            name="date"
            type="date"
            required
            value={range.date}
            onChange={(e) => changeRange({ date: e.target.value })}
            className="field"
          />
        </label>

        <div role="radiogroup" aria-label="Koolitund" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {lessons.map((l) => (
            <label key={l.lesson_number} className={tile}>
              <input
                type="radio"
                name="lesson"
                checked={!freeTime && selectedLesson?.lesson_number === l.lesson_number}
                onChange={() => {
                  setFreeTime(false);
                  changeRange({ start: hhmm(l.starts_time), end: hhmm(l.ends_time) });
                }}
              />
              <span>
                {l.lesson_number}. tund
                <span className="block text-sm font-normal text-muted">
                  {hhmm(l.starts_time)}–{hhmm(l.ends_time)}
                </span>
              </span>
            </label>
          ))}
          <label className={tile}>
            <input type="radio" name="lesson" checked={freeTime} onChange={() => setFreeTime(true)} />
            Muu aeg
          </label>
        </div>

        {freeTime && (
          <div className="flex max-w-xs gap-4">
            <label className="flex flex-1 flex-col gap-1">
              Algus
              <input
                type="time"
                required
                value={range.start}
                onChange={(e) => changeRange({ start: e.target.value })}
                className="field"
              />
            </label>
            <label className="flex flex-1 flex-col gap-1">
              Lõpp
              <input
                type="time"
                required
                value={range.end}
                onChange={(e) => changeRange({ end: e.target.value })}
                className="field"
              />
            </label>
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-semibold">2. Mis seade?</legend>
        {!rangeIsValid ? (
          <p className="hint">
            {range.start && range.end && range.start >= range.end
              ? "Lõpuaeg peab olema hiljem kui algusaeg."
              : "Vali kuupäev ja tund, siis näed vabu seadmeid."}
          </p>
        ) : devices.length === 0 ? (
          <p className="hint">Broneeritavaid seadmeid pole.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {devices.map((d) => (
              <label key={d.id} className={`${tile} justify-between py-3`}>
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="deviceTypeId"
                    value={d.id}
                    required
                    disabled={d.free_quantity === 0}
                    checked={deviceId === String(d.id)}
                    onChange={() => setDeviceId(String(d.id))}
                  />
                  {d.name}
                </span>
                {/* In words as well as numbers, so a full device is not shown by colour alone. */}
                <span className="text-right font-normal">
                  {d.free_quantity === 0 ? (
                    "Pole vaba"
                  ) : (
                    <>
                      <span className="text-2xl font-semibold">{d.free_quantity}</span>
                      <span className="text-muted"> / {d.total_quantity} vaba</span>
                    </>
                  )}
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {rangeIsValid && device && !isSingleObject && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-lg font-semibold">3. Mitu?</legend>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-secondary text-xl" aria-label="Vähem" onClick={() => step(-1)}>
              −
            </button>
            <input
              name="quantity"
              type="number"
              required
              min={1}
              max={device.total_quantity}
              aria-label="Kogus"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="field w-24 text-center text-lg"
            />
            <button type="button" className="btn-secondary text-xl" aria-label="Rohkem" onClick={() => step(1)}>
              +
            </button>
          </div>
        </fieldset>
      )}

      {rangeIsValid && devices.length > 0 && (
        <div className="flex flex-col gap-3">
          {device && wanted > device.free_quantity && (
            <p role="alert" className="notice-error">
              Sel ajal on vaba ainult {device.free_quantity}.
            </p>
          )}
          {state.error && <p role="alert" className="notice-error">{state.error}</p>}
          {state.success && <p role="status" className="notice-success">Broneering tehtud.</p>}
          <button disabled={pending || !device} className="btn-primary py-3 text-lg sm:self-start sm:px-8">
            {pending ? "Broneerin…" : device ? `Broneeri ${wanted || ""} × ${device.name}` : "Vali seade"}
          </button>
        </div>
      )}
    </form>
  );
}
