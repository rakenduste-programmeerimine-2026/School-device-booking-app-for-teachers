"use client";

// Replaces Next's default English error page; the real error stays in the server log.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold">Midagi läks valesti</h1>
      <p role="alert">Andmete laadimine ebaõnnestus. Proovi uuesti või laadi leht hiljem uuesti.</p>
      <button type="button" onClick={() => retry()} className="self-start rounded border px-4 py-2">
        Proovi uuesti
      </button>
    </main>
  );
}
