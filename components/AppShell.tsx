"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  BrainCircuit,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  PlusCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DemoSession } from "@/lib/demoAuth";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/cases", label: "Cases", icon: FolderKanban },
  { href: "/cases/new", label: "New Case", icon: PlusCircle },
];

export default function AppShell({
  children,
  session,
}: {
  children: ReactNode;
  session: DemoSession | null;
}) {
  const pathname = usePathname();
  const isLoginPage = pathname === "/login";

  if (isLoginPage) {
    return <div className="min-h-screen">{children}</div>;
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-4 py-4 print:max-w-none print:px-0 print:py-0 lg:flex-row lg:px-6">
        <aside className="surface-card hidden overflow-hidden print:hidden lg:sticky lg:top-4 lg:block lg:h-[calc(100vh-2rem)] lg:w-[290px]">
          <div className="border-b border-[color:var(--line)] px-5 py-5">
            <div className="inline-flex items-center gap-3 rounded-full bg-[color:var(--accent-soft)] px-3 py-2 text-sm font-semibold text-[color:var(--accent)]">
              <BrainCircuit className="h-4 w-4" />
              Hackathon demo
            </div>
            <div className="mt-5">
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-[color:var(--muted)]">
                CarePilot
              </p>
              <h1 className="serif-display mt-2 text-4xl leading-none text-[color:var(--foreground)]">
                Prior Auth
                <br />
                Command Deck
              </h1>
              <p className="mt-4 max-w-sm text-sm leading-6 text-[color:var(--muted)]">
                A focused case-management copilot for missing-info follow-up,
                denial explanation, and appeal drafting.
              </p>
            </div>
          </div>

          <nav className="flex gap-2 overflow-x-auto px-3 py-3 lg:flex-col lg:overflow-visible">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex min-w-fit items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition",
                    isActive
                      ? "bg-[color:var(--foreground)] text-white shadow-[0_12px_26px_rgba(24,50,47,0.18)]"
                      : "text-[color:var(--muted)] hover:bg-white/70 hover:text-[color:var(--foreground)]",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden px-5 pb-5 lg:block">
            {session ? (
              <div className="muted-card mb-4 px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  Signed in
                </p>
                <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                  {session.name}
                </p>
                <p className="mt-1 text-xs text-[color:var(--muted)]">{session.email}</p>
                <form action="/api/auth/logout" method="post" className="mt-4">
                  <button type="submit" className="secondary-btn w-full">
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </form>
              </div>
            ) : null}
            <div className="muted-card bg-[linear-gradient(135deg,rgba(17,100,102,0.08),rgba(255,255,255,0.9))] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Demo goals
              </p>
              <p className="mt-3 text-sm leading-6 text-[color:var(--foreground)]">
                Keep every case moving from draft to review, denial analysis, and
                appeal-ready output without pretending to be an EHR or payer API.
              </p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 print:w-full">
          {session ? (
            <div className="mb-4 flex items-center justify-end gap-3 print:hidden lg:hidden">
              <div className="rounded-full border border-[color:var(--line)] bg-white/85 px-4 py-2 text-right">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  Signed in
                </p>
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  {session.name}
                </p>
              </div>
              <form action="/api/auth/logout" method="post">
                <button type="submit" className="secondary-btn">
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              </form>
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
