"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { Printer } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { formatDate, formatDateTime } from "@/lib/domain";
import EmptyState from "@/components/EmptyState";
import { LoadingCard, SkeletonBlock } from "@/components/LoadingSkeleton";

export default function AppealPrintScreen({ caseId }: { caseId: string }) {
  const detail = useQuery(api.cases.getCaseDetail, { caseId: caseId as never });

  if (detail === undefined) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <div className="space-y-3">
          <SkeletonBlock className="h-4 w-24" />
          <SkeletonBlock className="h-12 w-80" />
          <SkeletonBlock className="h-4 w-full max-w-2xl" />
        </div>
        <LoadingCard lines={8} />
      </div>
    );
  }

  if (detail === null || !detail.latestAppealDraft) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState
          title="No appeal draft available"
          description="Generate an appeal draft from the case detail page before opening the printable view."
          action={
            <Link href={`/cases/${caseId}`} className="primary-btn">
              Back to case
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/cases/${caseId}`} className="secondary-btn">
          Back to case
        </Link>
        <button type="button" className="primary-btn" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print appeal
        </button>
      </div>

      <article className="surface-card p-8 print:rounded-none print:border-0 print:bg-white print:shadow-none">
        <div className="border-b border-[color:var(--line)] pb-6">
          <p className="label-copy">CarePilot Appeal Draft</p>
          <h1 className="serif-display text-4xl text-[color:var(--foreground)]">
            Prior Authorization Appeal
          </h1>
          <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
            Generated draft for {detail.patient.firstName} {detail.patient.lastName} •{" "}
            {detail.case.requestedService}
          </p>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <div className="rounded-[20px] bg-slate-50 px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                Patient and case
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                DOB {formatDate(detail.patient.dob)} • MRN {detail.patient.mrn}
                <br />
                Insurer {detail.case.insurer}
                <br />
                Ordering provider {detail.case.orderingProvider}
              </p>
            </div>
            <div className="rounded-[20px] bg-slate-50 px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                Draft metadata
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                Created {formatDateTime(detail.latestAppealDraft.createdAt)}
                <br />
                Updated {formatDateTime(detail.latestAppealDraft.updatedAt)}
              </p>
            </div>
          </div>
        </div>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-[color:var(--foreground)]">Letter body</h2>
          <div className="mt-4 rounded-[22px] border border-[color:var(--line)] bg-white px-5 py-5 text-sm leading-8 text-[color:var(--foreground)]">
            <pre className="whitespace-pre-wrap font-sans">
              {detail.latestAppealDraft.draftText}
            </pre>
          </div>
        </section>

        <section className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-[22px] border border-[color:var(--line)] bg-white px-5 py-5">
            <h2 className="text-lg font-semibold text-[color:var(--foreground)]">
              Supporting evidence
            </h2>
            <ul className="mt-4 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
              {detail.latestAppealDraft.supportingEvidenceBullets.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-[22px] border border-[color:var(--line)] bg-white px-5 py-5">
            <h2 className="text-lg font-semibold text-[color:var(--foreground)]">
              Attachment checklist
            </h2>
            <ul className="mt-4 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
              {detail.latestAppealDraft.attachmentChecklist.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        </section>
      </article>
    </div>
  );
}
