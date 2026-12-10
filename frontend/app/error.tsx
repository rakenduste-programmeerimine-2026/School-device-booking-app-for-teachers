"use client";

import Link from "next/link";

// Replaces Next's default English error page; the real error stays in the server log.
// Failed saves land here too, so the text must not claim that only loading failed.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="page">
      <h1 className="page-title">Midagi läks valesti</h1>
      <p role="alert" className="notice-error">
        Päring ebaõnnestus. Kui salvestasid broneeringut, vaata enne uuesti proovimist lehelt{" "}
        <Link href="/broneeringud/minu" className="link">Minu broneeringud</Link>, kas see salvestati.
      </p>
      <button type="button" onClick={() => retry()} className="btn-secondary self-start">
        Proovi uuesti
      </button>
    </main>
  );
}
