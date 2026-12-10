import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { NavLinks } from "./nav-links";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// The same navigation on every page, so sign-out and the main pages are always one click away.
export async function SiteHeader() {
  // getClaims() reads the current time, which Next refuses to prerender; wait for a request first.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // The login page has no one to show a menu to.
  if (!data?.claims) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("email, role")
    .eq("id", data.claims.sub)
    .single();

  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="text-lg font-semibold">
          Seadmebroneering
        </Link>
        <NavLinks isAdmin={profile?.role === "admin"} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:ml-auto">
          <span className="hint break-all">
            {profile?.email} ({profile?.role === "admin" ? "admin" : "õpetaja"})
          </span>
          <form action={signOut}>
            <button className="link">Logi välja</button>
          </form>
        </div>
      </div>
    </header>
  );
}
