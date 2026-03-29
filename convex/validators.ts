import { v } from "convex/values";

export const caseStatusValidator = v.union(
  v.literal("draft"),
  v.literal("needs_info"),
  v.literal("ready_for_review"),
  v.literal("submitted"),
  v.literal("denied"),
  v.literal("appeal_drafted"),
  v.literal("appealed"),
  v.literal("resolved"),
);

export const documentKindValidator = v.union(
  v.literal("clinical_note"),
  v.literal("referral"),
  v.literal("imaging"),
  v.literal("lab"),
  v.literal("denial_letter"),
  v.literal("other"),
);

export const missingInfoItemValidator = v.object({
  id: v.string(),
  label: v.string(),
  description: v.string(),
  resolved: v.boolean(),
  answer: v.optional(v.string()),
});

export const interviewAnswerValidator = v.object({
  itemId: v.string(),
  answer: v.string(),
});

export const documentAiMetadataValidator = v.optional(
  v.object({
    summary: v.optional(v.string()),
    highlights: v.optional(v.array(v.string())),
  }),
);

export const caseAnalysisValidator = v.object({
  aiSummary: v.string(),
  medicalNecessitySummary: v.string(),
  suggestedDiagnosisCodes: v.array(v.string()),
  suggestedProcedureCodes: v.array(v.string()),
  missingInfoItems: v.array(missingInfoItemValidator),
  explanationStaff: v.string(),
  explanationDoctor: v.string(),
  readinessScore: v.number(),
  recommendedNextAction: v.string(),
});

export const interviewUpdateValidator = v.object({
  missingInfoItems: v.array(missingInfoItemValidator),
  aiSummary: v.string(),
  medicalNecessitySummary: v.string(),
  explanationStaff: v.string(),
  readinessScore: v.number(),
  recommendedNextAction: v.string(),
});

export const denialAnalysisValidator = v.object({
  denialReason: v.string(),
  denialPlainEnglish: v.string(),
  missingEvidence: v.array(v.string()),
  recommendedAttachments: v.array(v.string()),
  appealStrategy: v.string(),
  recommendedNextAction: v.string(),
});

export const appealDraftValidator = v.object({
  letterBody: v.string(),
  evidenceBulletPoints: v.array(v.string()),
  attachmentChecklist: v.array(v.string()),
});
