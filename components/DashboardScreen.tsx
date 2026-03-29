"use client";

import Link from "next/link";
import { useAction, useQuery } from "convex/react";
import { toast } from "sonner";
import { Activity, ClipboardList, FileWarning, Sparkles } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { CASE_STATUS_LABELS, formatDateTime } from "@/lib/domain";
import EmptyState from "@/components/EmptyState";
import { LoadingCard, SkeletonBlock } from "@/components/LoadingSkeleton";
import SectionHeader from "@/components/SectionHeader";
import StatusBadge from "@/components/StatusBadge";
import SummaryCard from "@/components/SummaryCard";

const metricCards = [
  {
    key: "activeCases",
    label: "Active cases",
    icon: Activity,
  },
  {
    key: "readyForReview",
    label: "Ready for review",
    icon: Sparkles,
  },
  {
    key: "deniedCases",
    label: "Denied",
    icon: FileWarning,
  },
  {
    key: "averageReadiness",
    label: "Avg readiness",
    icon: ClipboardList,
  },
] as const;

export default function DashboardScreen() {
  const dashboard = useQuery(api.dashboard.getDashboard, {});
  const seedDemoData = useAction(api.seed.seedDemoData);

  if (!dashboard) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <SkeletonBlock className="h-4 w-24" />
          <SkeletonBlock className="h-12 w-72" />
          <SkeletonBlock className="h-4 w-full max-w-3xl" />
        </div>
        <div className="grid gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <LoadingCard key={index} lines={2} />
          ))}
        </div>
        <div className="grid gap-6 xl:grid-cols-[1.5fr_0.9fr]">
          <LoadingCard lines={6} />
          <LoadingCard lines={5} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Overview"
        title="CarePilot Dashboard"
        subtitle="Track prior-authorization cases, surface missing documentation, and keep appeal-ready work moving without leaving the workspace."
      />

      {dashboard.recentCases.length === 0 ? (
        <EmptyState
          title="Start with demo cases"
          description="Seed a realistic fictional dataset with different case statuses so the dashboard, denial flow, and appeal drafting views are ready for live demo use."
          action={
            <button
              className="primary-btn"
              onClick={async () => {
                try {
                  const result = await seedDemoData({});
                  toast.success(result.message);
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Unable to seed demo data.");
                }
              }}
            >
              Load demo data
            </button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-4">
            {metricCards.map(({ key, label, icon: Icon }) => (
              <div key={key} className="surface-card p-5">
                <div className="flex items-center justify-between">
                  <div className="rounded-2xl bg-[color:var(--accent-soft)] p-3 text-[color:var(--accent)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                    {label}
                  </p>
                </div>
                <p className="mt-6 text-4xl font-semibold text-[color:var(--foreground)]">
                  {dashboard.totals[key]}
                  {key === "averageReadiness" ? "%" : ""}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.5fr_0.9fr]">
            <SummaryCard
              title="Recent cases"
              subtitle="Most recently updated prior-auth work across the command deck."
              action={
                <Link href="/cases" className="secondary-btn">
                  View all cases
                </Link>
              }
            >
              <div className="overflow-x-auto">
                <table className="min-w-full text-left">
                  <thead>
                    <tr className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                      <th className="pb-3 pr-4">Patient</th>
                      <th className="pb-3 pr-4">Service</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 pr-4">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--line)]">
                    {dashboard.recentCases.map((caseItem) => (
                      <tr key={caseItem._id} className="text-sm text-[color:var(--foreground)]">
                        <td className="py-4 pr-4">
                          <Link href={`/cases/${caseItem._id}`} className="font-semibold hover:underline">
                            {caseItem.patientName}
                          </Link>
                        </td>
                        <td className="py-4 pr-4">{caseItem.requestedService}</td>
                        <td className="py-4 pr-4">
                          <StatusBadge status={caseItem.status} />
                        </td>
                        <td className="py-4 pr-4 text-[color:var(--muted)]">
                          {formatDateTime(caseItem.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SummaryCard>

            <SummaryCard title="Status mix" subtitle="Useful for showing workflow distribution in the demo.">
              <div className="space-y-3">
                {Object.entries(dashboard.statusCounts).map(([status, count]) => (
                  <div
                    key={status}
                    className="flex items-center justify-between rounded-[22px] border border-[color:var(--line)] bg-white/75 px-4 py-3"
                  >
                    <span className="text-sm font-medium text-[color:var(--foreground)]">
                      {CASE_STATUS_LABELS[status as keyof typeof CASE_STATUS_LABELS]}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </SummaryCard>
          </div>
        </>
      )}
    </div>
  );
}
