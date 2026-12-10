import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SubmitButton } from "../submit-button";

async function signInWithGoogle() {
  "use server";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=1");
  redirect(data.url);
}

async function LoginError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert" className="notice-error">
      Sisselogimine ebaõnnestus. Kontrolli, et sinu e-post on lubatud kasutajate nimekirjas.
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="m-auto flex w-full max-w-sm flex-col items-center gap-6 px-4 py-6 text-center">
      <h1 className="page-title">Seadmebroneering</h1>
      <p className="hint">Kooli seadmete broneerimine õpetajatele</p>
      <Suspense>
        <LoginError searchParams={searchParams} />
      </Suspense>
      <form action={signInWithGoogle}>
        <SubmitButton
          pendingText="Suunan Google’isse…"
          className="btn-primary"
        >
          Logi sisse Google’iga
        </SubmitButton>
      </form>
    </main>
  );
}
