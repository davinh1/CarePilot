import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import "./globals.css";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import { Toaster } from "sonner";
import AppShell from "@/components/AppShell";
import { DEMO_SESSION_COOKIE, readDemoSessionToken } from "@/lib/demoAuth";

export const metadata: Metadata = {
  title: "CarePilot",
  description: "Prior-authorization workflow support for hospital admin teams.",
  icons: {
    icon: "/convex.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await readDemoSessionToken(
    (await cookies()).get(DEMO_SESSION_COOKIE)?.value,
  );

  return (
    <html lang="en">
      <body className="antialiased">
        <ConvexClientProvider>
          <AppShell session={session}>{children}</AppShell>
          <Toaster richColors position="top-right" />
        </ConvexClientProvider>
      </body>
    </html>
  );
}
