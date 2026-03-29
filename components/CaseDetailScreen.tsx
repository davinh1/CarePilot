"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import {
  ArrowRight,
  FilePlus2,
  Files,
  Loader2,
  Printer,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  TimerReset,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { getCaseDetailAiActionConfig } from "@/lib/caseDetailAiActions.mjs";
import {
  DOCUMENT_KIND_LABELS,
  DOCUMENT_KINDS,
  type DocumentKind,
  formatDate,
  formatDateTime,
} from "@/lib/domain";
import type { MissingInfoItem } from "@/lib/schemas";
import { uploadFileToConvexStorage } from "@/lib/uploads";
import AppealDraftViewer from "@/components/AppealDraftViewer";
import EmptyState from "@/components/EmptyState";
import FileUploadDropzone from "@/components/FileUploadDropzone";
import InlineBanner from "@/components/InlineBanner";
import InterviewForm from "@/components/InterviewForm";
import { LoadingCard, SkeletonBlock } from "@/components/LoadingSkeleton";
import MissingInfoChecklist from "@/components/MissingInfoChecklist";
import SectionHeader from "@/components/SectionHeader";
import StatusBadge from "@/components/StatusBadge";
import SummaryCard from "@/components/SummaryCard";

function DetailLoadingState() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-12 w-72" />
        <SkeletonBlock className="h-4 w-full max-w-3xl" />
      </div>
      <LoadingCard lines={3} />
      <div className="grid gap-6 xl:grid-cols-[1.45fr_0.95fr]">
        <div className="space-y-6">
          <LoadingCard lines={4} />
          <LoadingCard lines={6} />
          <LoadingCard lines={5} />
        </div>
        <div className="space-y-6">
          <LoadingCard lines={5} />
          <LoadingCard lines={4} />
          <LoadingCard lines={4} />
        </div>
      </div>
    </div>
  );
}

export default function CaseDetailScreen({ caseId }: { caseId: string }) {
  const detail = useQuery(api.cases.getCaseDetail, { caseId: caseId as never });
  const updateCaseStatus = useMutation(api.cases.updateCaseStatus);
  const generateUploadUrl = useMutation(api.cases.generateUploadUrl);
  const saveDocument = useMutation(api.cases.saveDocument);
  const analyzeCase = useAction(api.ai.analyzeCase);
  const submitInterview = useAction(api.ai.submitInterview);
  const analyzeDenial = useAction(api.ai.analyzeDenial);
  const generateAppealDraft = useAction(api.ai.generateAppealDraft);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showInterview, setShowInterview] = useState(false);
  const [showDenialUpload, setShowDenialUpload] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [retryAction, setRetryAction] = useState<null | (() => Promise<void>)>(null);
  const [retryLabel, setRetryLabel] = useState<string | null>(null);
  const [inlineSuccess, setInlineSuccess] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [supportingUploadKind, setSupportingUploadKind] = useState<DocumentKind>("clinical_note");

  const unresolvedItems = useMemo(
    () =>
      (detail?.case.missingInfoItems ?? []).filter((item: MissingInfoItem) => !item.resolved),
    [detail?.case.missingInfoItems],
  );
  const hasDenialLetter = useMemo(
    () => detail?.documents.some((document) => document.kind === "denial_letter") ?? false,
    [detail?.documents],
  );
  const aiActionConfig = useMemo(
    () =>
      getCaseDetailAiActionConfig({
        hasCaseAnalysis: Boolean(detail?.case.aiSummary),
        hasDenialLetter,
        hasDenialAnalysis: Boolean(detail?.case.denialReason || detail?.case.denialPlainEnglish),
        hasAppealDraft: Boolean(detail?.latestAppealDraft),
        busyAction: (busyAction as "analyze-case" | "denial" | "appeal-draft" | null) ?? null,
      }),
    [
      busyAction,
      detail?.case.aiSummary,
      detail?.case.denialPlainEnglish,
      detail?.case.denialReason,
      detail?.latestAppealDraft,
      hasDenialLetter,
    ],
  );
  const aiDisabledReason = useMemo(() => {
    return (
      aiActionConfig.analyzeDenial.disabledReason ??
      aiActionConfig.generateAppealDraft.disabledReason ??
      null
    );
  }, [aiActionConfig]);

  if (detail === undefined) {
    return <DetailLoadingState />;
  }

  if (detail === null) {
    return (
      <EmptyState
        title="Case not found"
        description="The case may have been removed or the identifier is invalid."
        action={
          <Link href="/cases" className="primary-btn">
            Back to cases
          </Link>
        }
      />
    );
  }

  const runTask = async (
    taskName: string,
    task: () => Promise<unknown>,
    successMessage: string,
    successTitle = "Action completed",
    retryable = true,
    nextRetryLabel = "Retry action",
  ) => {
    setBusyAction(taskName);
    setInlineError(null);
    setInlineSuccess(null);
    setRetryAction(null);
    setRetryLabel(null);
    try {
      await task();
      setRetryAction(null);
      setRetryLabel(null);
      setInlineSuccess({
        title: successTitle,
        message: successMessage,
      });
      toast.success(successMessage);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setInlineError(message);
      setInlineSuccess(null);
      setRetryAction(
        retryable
          ? async () => {
              await runTask(
                taskName,
                task,
                successMessage,
                successTitle,
                retryable,
                nextRetryLabel,
              );
            }
          : null,
      );
      setRetryLabel(retryable ? nextRetryLabel : null);
      toast.error(message);
    } finally {
      setBusyAction(null);
    }
  };

  const uploadFiles = async (files: File[], kind: DocumentKind) => {
    await runTask(
      `upload-${kind}`,
      async () => {
        for (const file of files) {
          const uploadUrl = await generateUploadUrl({});
          const storageId = await uploadFileToConvexStorage(uploadUrl, file);

          await saveDocument({
            caseId: detail.case._id,
            patientId: detail.patient._id,
            kind,
            storageId: storageId as never,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
          });
        }
      },
      kind === "denial_letter" ? "Denial letter uploaded." : "Documents uploaded.",
      kind === "denial_letter" ? "Denial letter uploaded" : "Documents uploaded",
    );
  };

  const actionLoading = (taskName: string) => busyAction === taskName;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Case detail"
        title={`${detail.patient.firstName} ${detail.patient.lastName}`}
        subtitle={`${detail.case.requestedService} for ${detail.case.insurer} • Ordered by ${detail.case.orderingProvider}`}
      />

      {inlineError ? (
        <InlineBanner
          title="Workflow action did not complete"
          message={inlineError}
          actionLabel={retryAction ? retryLabel ?? "Retry action" : undefined}
          onAction={retryAction ? () => void retryAction() : undefined}
          onDismiss={() => {
            setInlineError(null);
            setRetryAction(null);
            setRetryLabel(null);
          }}
        />
      ) : null}
      {inlineSuccess ? (
        <InlineBanner
          tone="success"
          title={inlineSuccess.title}
          message={inlineSuccess.message}
          onDismiss={() => setInlineSuccess(null)}
        />
      ) : null}

      <section className="surface-card overflow-hidden">
        <div className="grid gap-6 p-6 xl:grid-cols-[1.2fr_0.8fr] xl:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={detail.case.status} />
              <span className="rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                {detail.case.insurer}
              </span>
            </div>
            <h2 className="serif-display mt-5 text-4xl leading-none text-[color:var(--foreground)]">
              {detail.case.requestedService}
            </h2>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-[color:var(--muted)]">
              {detail.case.aiSummary ??
                "Run AI analysis to generate an administrative summary, detect missing documentation, and produce the next recommended action."}
            </p>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <div className="muted-card px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  Readiness
                </p>
                <p className="mt-2 text-4xl font-semibold text-[color:var(--foreground)]">
                  {detail.case.readinessScore}%
                </p>
              </div>
              <div className="muted-card px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  Missing items
                </p>
                <p className="mt-2 text-4xl font-semibold text-[color:var(--foreground)]">
                  {unresolvedItems.length}
                </p>
              </div>
              <div className="muted-card px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  Documents
                </p>
                <p className="mt-2 text-4xl font-semibold text-[color:var(--foreground)]">
                  {detail.documents.length}
                </p>
              </div>
            </div>
          </div>

          <div className="muted-card bg-[linear-gradient(135deg,rgba(17,100,102,0.08),rgba(255,255,255,0.92))] px-5 py-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              Quick actions
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                className="primary-btn"
                disabled={aiActionConfig.analyzeCase.disabled}
                onClick={() =>
                  runTask(
                    aiActionConfig.analyzeCase.taskName,
                    () => analyzeCase({ caseId: detail.case._id }),
                    aiActionConfig.analyzeCase.successMessage,
                    aiActionConfig.analyzeCase.successTitle,
                    true,
                    aiActionConfig.analyzeCase.retryLabel,
                  )
                }
              >
                {aiActionConfig.analyzeCase.loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {aiActionConfig.analyzeCase.loading
                  ? aiActionConfig.analyzeCase.pendingLabel
                  : aiActionConfig.analyzeCase.label}
              </button>
              <button className="secondary-btn" onClick={() => setShowInterview((value) => !value)}>
                Answer missing questions
              </button>
              <button
                className="secondary-btn"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  runTask(
                    "ready",
                    () =>
                      updateCaseStatus({
                        caseId: detail.case._id,
                        status: "ready_for_review",
                      }),
                    "Case marked ready for review.",
                  )
                }
              >
                Mark ready for review
              </button>
              <button
                className="secondary-btn"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  runTask(
                    "submitted",
                    () =>
                      updateCaseStatus({
                        caseId: detail.case._id,
                        status: "submitted",
                      }),
                    "Case marked submitted.",
                  )
                }
              >
                Mark submitted
              </button>
              <button className="secondary-btn" onClick={() => setShowDenialUpload((value) => !value)}>
                Upload denial letter
              </button>
              <button
                className="secondary-btn"
                disabled={aiActionConfig.analyzeDenial.disabled}
                onClick={() =>
                  runTask(
                    aiActionConfig.analyzeDenial.taskName,
                    () => analyzeDenial({ caseId: detail.case._id }),
                    aiActionConfig.analyzeDenial.successMessage,
                    aiActionConfig.analyzeDenial.successTitle,
                    true,
                    aiActionConfig.analyzeDenial.retryLabel,
                  )
                }
              >
                {aiActionConfig.analyzeDenial.loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {aiActionConfig.analyzeDenial.loading
                  ? aiActionConfig.analyzeDenial.pendingLabel
                  : aiActionConfig.analyzeDenial.label}
              </button>
              <button
                className="secondary-btn"
                disabled={aiActionConfig.generateAppealDraft.disabled}
                onClick={() =>
                  runTask(
                    aiActionConfig.generateAppealDraft.taskName,
                    () => generateAppealDraft({ caseId: detail.case._id }),
                    aiActionConfig.generateAppealDraft.successMessage,
                    aiActionConfig.generateAppealDraft.successTitle,
                    true,
                    aiActionConfig.generateAppealDraft.retryLabel,
                  )
                }
              >
                {aiActionConfig.generateAppealDraft.loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {aiActionConfig.generateAppealDraft.loading
                  ? aiActionConfig.generateAppealDraft.pendingLabel
                  : aiActionConfig.generateAppealDraft.label}
              </button>
              <button
                className="secondary-btn"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  runTask(
                    "appealed",
                    () =>
                      updateCaseStatus({
                        caseId: detail.case._id,
                        status: "appealed",
                      }),
                    "Case marked appealed.",
                  )
                }
              >
                Mark appealed
              </button>
              <button
                className="secondary-btn"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  runTask(
                    "resolved",
                    () =>
                      updateCaseStatus({
                        caseId: detail.case._id,
                        status: "resolved",
                      }),
                    "Case marked resolved.",
                  )
                }
              >
                Mark resolved
              </button>
            </div>
            {aiDisabledReason ? (
              <p className="mt-4 text-sm leading-6 text-[color:var(--muted)]">
                {aiDisabledReason}
              </p>
            ) : null}

            <div className="mt-6 grid gap-3">
              <div className="rounded-[22px] bg-white/85 px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  Patient snapshot
                </p>
                <p className="mt-2 text-sm leading-6 text-[color:var(--foreground)]">
                  DOB {formatDate(detail.patient.dob)} • MRN {detail.patient.mrn}
                </p>
              </div>
              <div className="rounded-[22px] bg-white/85 px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  Recommended next step
                </p>
                <p className="mt-2 text-sm leading-6 text-[color:var(--foreground)]">
                  {detail.case.recommendedNextAction ??
                    "Run AI analysis to generate the next-step recommendation."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_0.95fr]">
        <div className="space-y-6">
          <SummaryCard
            title="Structured fields"
            subtitle="Key extracted fields, code suggestions, and administrative rationale."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="muted-card px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  Procedure type
                </p>
                <p className="mt-3 text-base font-semibold text-[color:var(--foreground)]">
                  {detail.case.procedureType}
                </p>
              </div>
              <div className="muted-card px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  Last updated
                </p>
                <p className="mt-3 text-base font-semibold text-[color:var(--foreground)]">
                  {formatDateTime(detail.case.updatedAt)}
                </p>
              </div>
              <div className="muted-card px-4 py-4">
                <p className="text-sm font-semibold text-[color:var(--foreground)]">Diagnosis codes</p>
                <p className="mt-3 text-sm text-[color:var(--muted)]">
                  {detail.case.suggestedDiagnosisCodes.length > 0
                    ? detail.case.suggestedDiagnosisCodes.join(", ")
                    : "No suggested diagnosis codes yet."}
                </p>
              </div>
              <div className="muted-card px-4 py-4">
                <p className="text-sm font-semibold text-[color:var(--foreground)]">Procedure codes</p>
                <p className="mt-3 text-sm text-[color:var(--muted)]">
                  {detail.case.suggestedProcedureCodes.length > 0
                    ? detail.case.suggestedProcedureCodes.join(", ")
                    : "No suggested procedure codes yet."}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-[24px] bg-slate-950 px-5 py-5 text-sm leading-7 text-slate-100">
              {detail.case.medicalNecessitySummary ??
                "Medical necessity summary will appear after AI analysis."}
            </div>
          </SummaryCard>

          <SummaryCard
            title="Uploaded documents"
            subtitle="Supporting files attached to the case."
            action={<FilePlus2 className="h-5 w-5 text-[color:var(--muted)]" />}
          >
            <div className="space-y-4">
              <div className="rounded-[22px] border border-[color:var(--line)] bg-white/65 px-4 py-4">
                <label className="block">
                  <span className="label-copy">Supporting file kind</span>
                  <select
                    className="input-field"
                    value={supportingUploadKind}
                    onChange={(event) =>
                      setSupportingUploadKind(event.target.value as DocumentKind)
                    }
                    disabled={Boolean(busyAction)}
                  >
                    {DOCUMENT_KINDS.filter((kind) => kind !== "denial_letter").map((kind) => (
                      <option key={kind} value={kind}>
                        {DOCUMENT_KIND_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <FileUploadDropzone
                title="Add supporting document"
                description="Use this for clinical notes, referrals, imaging summaries, labs, and other supporting documentation."
                disabled={Boolean(busyAction)}
                onFilesSelected={(files) => void uploadFiles(files, supportingUploadKind)}
              />

              {showDenialUpload ? (
                <FileUploadDropzone
                  title="Add denial letter"
                  description="Uploading a denial letter automatically moves the case into denied status."
                  disabled={Boolean(busyAction)}
                  onFilesSelected={(files) => void uploadFiles(files, "denial_letter")}
                />
              ) : null}

              {detail.documents.length === 0 ? (
                <EmptyState
                  title="No documents uploaded"
                  description="Add supporting documentation so CarePilot can analyze the case."
                />
              ) : (
                <div className="space-y-3">
                  {detail.documents.map((document) => (
                    <div
                      key={document._id}
                      className="flex flex-col gap-3 rounded-[22px] border border-[color:var(--line)] bg-white/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <div className="rounded-2xl bg-[color:var(--accent-soft)] p-3 text-[color:var(--accent)]">
                          <Files className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[color:var(--foreground)]">
                            {document.fileName}
                          </p>
                          <p className="mt-1 text-xs text-[color:var(--muted)]">
                            {DOCUMENT_KIND_LABELS[document.kind]} • {formatDateTime(document.uploadedAt)}
                          </p>
                        </div>
                      </div>
                      {document.url ? (
                        <a href={document.url} target="_blank" rel="noreferrer" className="ghost-btn">
                          Open file
                        </a>
                      ) : (
                        <span className="text-xs text-[color:var(--muted)]">Preview unavailable</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SummaryCard>

          {detail.latestAppealDraft ? (
            <SummaryCard
              title="Appeal draft"
              subtitle="Latest saved draft, evidence bullets, and printable output."
              action={
                <Link href={`/cases/${detail.case._id}/appeal`} className="secondary-btn">
                  <Printer className="h-4 w-4" />
                  Print view
                </Link>
              }
            >
              <AppealDraftViewer
                draft={detail.latestAppealDraft}
                printHref={`/cases/${detail.case._id}/appeal`}
              />
            </SummaryCard>
          ) : null}

          <SummaryCard title="Case activity" subtitle="Recent events attached to this case.">
            <div className="space-y-3">
              {detail.events.map((event) => (
                <div key={event._id} className="muted-card px-4 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm font-medium text-[color:var(--foreground)]">{event.message}</p>
                    <span className="text-xs text-[color:var(--muted)]">{formatDateTime(event.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </SummaryCard>
        </div>

        <div className="space-y-6">
          <SummaryCard title="Missing info checklist" subtitle="Blocking items the payer or reviewer is most likely to ask for.">
            <MissingInfoChecklist items={detail.case.missingInfoItems} />
          </SummaryCard>

          {showInterview ? (
            <SummaryCard
              title="Missing-info interview"
              subtitle="Capture follow-up answers and let AI update the case summary."
            >
              <InterviewForm
                items={detail.case.missingInfoItems}
                loading={actionLoading("interview")}
                onSubmit={(answers) =>
                  runTask(
                    "interview",
                    () => submitInterview({ caseId: detail.case._id, answers }),
                    "Interview answers saved.",
                  )
                }
              />
            </SummaryCard>
          ) : null}

          <SummaryCard
            title="Plain-English explanation"
            subtitle="One version for staff and one for the ordering physician."
          >
            <div className="space-y-4">
              <div className="muted-card px-4 py-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[color:var(--foreground)]">
                  <Sparkles className="h-4 w-4 text-[color:var(--accent)]" />
                  Staff view
                </div>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                  {detail.case.explanationStaff ?? "No staff explanation yet."}
                </p>
              </div>
              <div className="muted-card px-4 py-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[color:var(--foreground)]">
                  <Stethoscope className="h-4 w-4 text-[color:var(--accent)]" />
                  Doctor view
                </div>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                  {detail.case.explanationDoctor ?? "No doctor explanation yet."}
                </p>
              </div>
            </div>
          </SummaryCard>

          <SummaryCard title="Recommended next action" subtitle="Current workflow guidance based on case state.">
            <div className="rounded-[24px] bg-[color:var(--accent-soft)] px-4 py-4">
              <div className="flex items-start gap-3">
                <ArrowRight className="mt-1 h-4 w-4 text-[color:var(--accent)]" />
                <p className="text-sm leading-7 text-[color:var(--foreground)]">
                  {detail.case.recommendedNextAction ??
                    "Run AI analysis to generate the next-step recommendation."}
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3">
              <div className="muted-card px-4 py-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[color:var(--foreground)]">
                  <TimerReset className="h-4 w-4 text-[color:var(--accent)]" />
                  Open blockers
                </div>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {unresolvedItems.length} unresolved item(s)
                </p>
              </div>
              <div className="muted-card px-4 py-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[color:var(--foreground)]">
                  <ShieldAlert className="h-4 w-4 text-[color:var(--accent)]" />
                  Denial status
                </div>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {detail.case.denialReason ? "Denial details available." : "No denial analysis on file."}
                </p>
              </div>
            </div>
          </SummaryCard>

          {(detail.case.denialReason || detail.case.denialPlainEnglish) && (
            <SummaryCard title="Denial summary" subtitle="Payer denial explanation and appeal planning notes.">
              <div className="space-y-4">
                <div className="muted-card px-4 py-4">
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">Denial reason</p>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                    {detail.case.denialReason}
                  </p>
                </div>
                <div className="muted-card px-4 py-4">
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">Plain English</p>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                    {detail.case.denialPlainEnglish}
                  </p>
                </div>
                {detail.case.denialMissingEvidence.length > 0 ? (
                  <div className="muted-card px-4 py-4">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">Missing evidence</p>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
                      {detail.case.denialMissingEvidence.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {detail.case.denialRecommendedAttachments.length > 0 ? (
                  <div className="muted-card px-4 py-4">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      Recommended attachments
                    </p>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
                      {detail.case.denialRecommendedAttachments.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </SummaryCard>
          )}
        </div>
      </div>
    </div>
  );
}
