"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { CASE_STATUSES, CASE_STATUS_LABELS, formatDateTime, type CaseStatus } from "@/lib/domain";
import EmptyState from "@/components/EmptyState";
import { LoadingCard, SkeletonBlock } from "@/components/LoadingSkeleton";
import SectionHeader from "@/components/SectionHeader";
import StatusBadge from "@/components/StatusBadge";
import SummaryCard from "@/components/SummaryCard";

export default function CasesListScreen() {
  const [status, setStatus] = useState<CaseStatus | "all">("all");
  const cases = useQuery(api.cases.listCases, {
    status: status === "all" ? undefined : status,
    limit: 100,
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Cases"
        title="All Cases"
        subtitle="Filter by workflow status, jump into detail pages, and keep reviewer handoffs easy to follow."
      />

      <div className="surface-card p-4">
        <div className="flex flex-wrap gap-2">
          <button
            className={status === "all" ? "primary-btn" : "secondary-btn"}
            onClick={() => setStatus("all")}
          >
            All
          </button>
          {CASE_STATUSES.map((value) => (
            <button
              key={value}
              className={status === value ? "primary-btn" : "secondary-btn"}
              onClick={() => setStatus(value)}
            >
              {CASE_STATUS_LABELS[value]}
            </button>
          ))}
        </div>
      </div>

      {!cases ? (
        <div className="space-y-6">
          <div className="surface-card p-4">
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <SkeletonBlock key={index} className="h-10 w-28 rounded-2xl" />
              ))}
            </div>
          </div>
          <LoadingCard lines={8} />
        </div>
      ) : cases.length === 0 ? (
        <EmptyState
          title="No cases match this view"
          description="Create a new case or change the status filter to see more prior-auth workflows."
          action={
            <Link href="/cases/new" className="primary-btn">
              Create new case
            </Link>
          }
        />
      ) : (
        <SummaryCard title="Case queue" subtitle="Sorted by most recently updated.">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  <th className="pb-3 pr-4">Patient</th>
                  <th className="pb-3 pr-4">Requested service</th>
                  <th className="pb-3 pr-4">Provider</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Readiness</th>
                  <th className="pb-3 pr-4">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--line)]">
                {cases.map((caseItem) => (
                  <tr key={caseItem._id} className="text-sm">
                    <td className="py-4 pr-4">
                      <Link href={`/cases/${caseItem._id}`} className="font-semibold hover:underline">
                        {caseItem.patientName}
                      </Link>
                      <p className="mt-1 text-xs text-[color:var(--muted)]">{caseItem.patientDob}</p>
                    </td>
                    <td className="py-4 pr-4">
                      <p className="font-medium text-[color:var(--foreground)]">{caseItem.requestedService}</p>
                      <p className="mt-1 text-xs text-[color:var(--muted)]">{caseItem.insurer}</p>
                    </td>
                    <td className="py-4 pr-4 text-[color:var(--foreground)]">{caseItem.orderingProvider}</td>
                    <td className="py-4 pr-4">
                      <StatusBadge status={caseItem.status} />
                    </td>
                    <td className="py-4 pr-4 text-[color:var(--foreground)]">{caseItem.readinessScore}%</td>
                    <td className="py-4 pr-4 text-[color:var(--muted)]">
                      {formatDateTime(caseItem.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SummaryCard>
      )}
    </div>
  );
}
