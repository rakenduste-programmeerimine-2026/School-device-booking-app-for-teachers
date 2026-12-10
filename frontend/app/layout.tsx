import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "./site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Seadmebroneering",
  description: "Kooli seadmete broneerimine õpetajatele",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="et" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Suspense>
          <SiteHeader />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
