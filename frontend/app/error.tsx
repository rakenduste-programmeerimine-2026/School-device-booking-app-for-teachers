"use client";

import Link from "next/link";

// Replaces Next's default English error page; the real error stays in the server log.
// Failed saves land here too, so the text must not claim that only loading failed.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold">Midagi läks valesti</h1>
      <p role="alert">
        Päring ebaõnnestus. Kui salvestasid broneeringut, vaata enne uuesti proovimist lehelt{" "}
        <Link href="/broneeringud/minu" className="underline">Minu broneeringud</Link>, kas see salvestati.
      </p>
      <button type="button" onClick={() => retry()} className="self-start rounded border px-4 py-2">
        Proovi uuesti
      </button>
    </main>
  );
}
