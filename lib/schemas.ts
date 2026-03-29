import { z } from "zod";
import { CASE_STATUSES, DOCUMENT_KINDS } from "./domain";

export const caseStatusSchema = z.enum(CASE_STATUSES);
export const documentKindSchema = z.enum(DOCUMENT_KINDS);

export const missingInfoItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
  resolved: z.boolean().default(false),
  answer: z.string().min(1).optional(),
});

export const interviewAnswerSchema = z.object({
  itemId: z.string().min(1),
  answer: z.string().min(1),
});

export const createCaseSchema = z.object({
  patient: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    dob: z.string().min(1),
    mrn: z.string().min(1),
    insuranceProvider: z.string().min(1),
  }),
  case: z.object({
    requestedService: z.string().min(1),
    procedureType: z.string().min(1),
    insurer: z.string().min(1),
    orderingProvider: z.string().min(1),
  }),
});

export const caseAnalysisResultSchema = z.object({
  aiSummary: z.string().min(1),
  medicalNecessitySummary: z.string().min(1),
  suggestedDiagnosisCodes: z.array(z.string().min(1)).max(8),
  suggestedProcedureCodes: z.array(z.string().min(1)).max(8),
  missingInfoItems: z.array(missingInfoItemSchema).max(12),
  explanationStaff: z.string().min(1),
  explanationDoctor: z.string().min(1),
  readinessScore: z.number().min(0).max(100),
  recommendedNextAction: z.string().min(1),
});

export const interviewUpdateResultSchema = z.object({
  missingInfoItems: z.array(missingInfoItemSchema).max(12),
  aiSummary: z.string().min(1),
  medicalNecessitySummary: z.string().min(1),
  explanationStaff: z.string().min(1),
  readinessScore: z.number().min(0).max(100),
  recommendedNextAction: z.string().min(1),
});

export const denialAnalysisResultSchema = z.object({
  denialReason: z.string().min(1),
  denialPlainEnglish: z.string().min(1),
  missingEvidence: z.array(z.string().min(1)).max(12),
  recommendedAttachments: z.array(z.string().min(1)).max(12),
  appealStrategy: z.string().min(1),
  recommendedNextAction: z.string().min(1),
});

export const appealDraftResultSchema = z.object({
  letterBody: z.string().min(1),
  evidenceBulletPoints: z.array(z.string().min(1)).max(12),
  attachmentChecklist: z.array(z.string().min(1)).max(12),
});

export type CreateCaseInput = z.infer<typeof createCaseSchema>;
export type MissingInfoItem = z.infer<typeof missingInfoItemSchema>;
export type InterviewAnswer = z.infer<typeof interviewAnswerSchema>;
export type CaseAnalysisResult = z.infer<typeof caseAnalysisResultSchema>;
export type InterviewUpdateResult = z.infer<typeof interviewUpdateResultSchema>;
export type DenialAnalysisResult = z.infer<typeof denialAnalysisResultSchema>;
export type AppealDraftResult = z.infer<typeof appealDraftResultSchema>;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function firstString(
  record: Record<string, unknown> | null,
  keys: string[],
): string | undefined {
  if (!record) {
    return undefined;
  }

  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }

  return undefined;
}

function firstNumber(
  record: Record<string, unknown> | null,
  keys: string[],
): number | undefined {
  if (!record) {
    return undefined;
  }

  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim().length > 0) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return undefined;
}

function firstArray(
  record: Record<string, unknown> | null,
  keys: string[],
): unknown[] | undefined {
  if (!record) {
    return undefined;
  }

  for (const key of keys) {
    const value = record[key];
    if (Array.isArray(value)) {
      return value;
    }
  }

  return undefined;
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function normalizeMissingInfoItems(value: unknown): MissingInfoItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item, index) => {
      if (typeof item === "string") {
        const description = item.trim();
        if (!description) {
          return null;
        }

        return {
          id: `missing-${index + 1}`,
          label: `Documentation item ${index + 1}`,
          description,
          resolved: false,
        } satisfies MissingInfoItem;
      }

      const record = asRecord(item);
      if (!record) {
        return null;
      }

      const description =
        firstString(record, ["description", "details", "item", "reason"]) ??
        firstString(record, ["label", "title", "name"]);
      const label =
        firstString(record, ["label", "title", "name"]) ??
        description ??
        `Documentation item ${index + 1}`;

      if (!description) {
        return null;
      }

      const id =
        firstString(record, ["id", "itemId", "key"]) ??
        slugify(label) ??
        `missing-${index + 1}`;
      const answer = firstString(record, ["answer", "response"]);
      const resolvedValue = record.resolved;

      return {
        id,
        label,
        description,
        resolved: typeof resolvedValue === "boolean" ? resolvedValue : false,
        ...(answer ? { answer } : {}),
      } satisfies MissingInfoItem;
    })
    .filter((item): item is MissingInfoItem => Boolean(item));
}

export function normalizeCaseAnalysisResult(raw: unknown) {
  const record = asRecord(raw);
  const caseDetails = asRecord(record?.caseDetails);

  const aiSummary =
    firstString(record, [
      "aiSummary",
      "caseSummaryForAdmin",
      "caseSummary",
      "adminSummary",
      "summary",
    ]) ?? "";
  const medicalNecessitySummary =
    firstString(record, [
      "medicalNecessitySummary",
      "medicalNecessityRationale",
      "medicalNecessityExplanation",
      "medicalNecessity",
    ]) ?? aiSummary;

  return {
    aiSummary,
    medicalNecessitySummary,
    suggestedDiagnosisCodes:
      normalizeStringArray(
        firstArray(record, ["suggestedDiagnosisCodes", "diagnosisCodes"]) ??
          firstArray(caseDetails, ["suggestedDiagnosisCodes", "diagnosisCodes"]),
      ).slice(0, 8),
    suggestedProcedureCodes:
      normalizeStringArray(
        firstArray(record, ["suggestedProcedureCodes", "procedureCodes"]) ??
          firstArray(caseDetails, ["suggestedProcedureCodes", "procedureCodes"]),
      ).slice(0, 8),
    missingInfoItems: normalizeMissingInfoItems(
      firstArray(record, [
        "missingInfoItems",
        "missingDocumentation",
        "missingInformation",
      ]),
    ).slice(0, 12),
    explanationStaff:
      firstString(record, [
        "explanationStaff",
        "caseExplanationForStaff",
        "explanationForStaff",
        "staffExplanation",
      ]) ?? "",
    explanationDoctor:
      firstString(record, [
        "explanationDoctor",
        "caseExplanationForOrderingDoctor",
        "explanationForOrderingDoctor",
        "orderingDoctorExplanation",
        "doctorExplanation",
      ]) ?? "",
    readinessScore: firstNumber(record, ["readinessScore", "readiness"]) ?? -1,
    recommendedNextAction:
      firstString(record, [
        "recommendedNextAction",
        "nextWorkflowStep",
        "nextStep",
        "recommendedAction",
      ]) ?? "",
  } satisfies Record<string, unknown>;
}
