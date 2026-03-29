export const CASE_STATUSES = [
  "draft",
  "needs_info",
  "ready_for_review",
  "submitted",
  "denied",
  "appeal_drafted",
  "appealed",
  "resolved",
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

export const DOCUMENT_KINDS = [
  "clinical_note",
  "referral",
  "imaging",
  "lab",
  "denial_letter",
  "other",
] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  draft: "Draft",
  needs_info: "Needs info",
  ready_for_review: "Ready for review",
  submitted: "Submitted",
  denied: "Denied",
  appeal_drafted: "Appeal drafted",
  appealed: "Appealed",
  resolved: "Resolved",
};

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  clinical_note: "Clinical note",
  referral: "Referral",
  imaging: "Imaging",
  lab: "Lab",
  denial_letter: "Denial letter",
  other: "Other",
};

export function formatDateTime(value: number) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
  }).format(new Date(value));
}

export function formatPatientName(patient: {
  firstName: string;
  lastName: string;
}) {
  return `${patient.firstName} ${patient.lastName}`;
}

export function clampReadinessScore(score: number) {
  return Math.max(0, Math.min(100, Math.round(score)));
}
