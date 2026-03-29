"use client";

import { ReactNode } from "react";
import { ConvexProvider, ConvexReactClient } from "convex/react";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

export default function ConvexClientProvider({
  children,
}: {
  children: ReactNode;
}) {
  if (!convex) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl items-center px-4 py-10">
        <div className="surface-card w-full p-8">
          <p className="label-copy">Configuration issue</p>
          <h1 className="serif-display text-3xl text-[color:var(--foreground)]">
            Missing Convex URL
          </h1>
          <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
            Set <code>NEXT_PUBLIC_CONVEX_URL</code> in <code>.env.local</code>,
            then restart the app.
          </p>
        </div>
      </main>
    );
  }

  return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
