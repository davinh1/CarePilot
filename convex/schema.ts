import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  caseStatusValidator,
  documentAiMetadataValidator,
  documentKindValidator,
  interviewAnswerValidator,
  missingInfoItemValidator,
} from "./validators";

export default defineSchema({
  patients: defineTable({
    firstName: v.string(),
    lastName: v.string(),
    dob: v.string(),
    mrn: v.string(),
    insuranceProvider: v.string(),
    createdAt: v.number(),
  })
    .index("by_lastName", ["lastName"])
    .index("by_mrn", ["mrn"]),
  cases: defineTable({
    patientId: v.id("patients"),
    requestedService: v.string(),
    procedureType: v.string(),
    insurer: v.string(),
    orderingProvider: v.string(),
    status: caseStatusValidator,
    aiSummary: v.optional(v.string()),
    medicalNecessitySummary: v.optional(v.string()),
    suggestedDiagnosisCodes: v.array(v.string()),
    suggestedProcedureCodes: v.array(v.string()),
    missingInfoItems: v.array(missingInfoItemValidator),
    explanationStaff: v.optional(v.string()),
    explanationDoctor: v.optional(v.string()),
    denialReason: v.optional(v.string()),
    denialPlainEnglish: v.optional(v.string()),
    denialMissingEvidence: v.array(v.string()),
    denialRecommendedAttachments: v.array(v.string()),
    appealStrategy: v.optional(v.string()),
    readinessScore: v.number(),
    recommendedNextAction: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_status_updatedAt", ["status", "updatedAt"])
    .index("by_updatedAt", ["updatedAt"])
    .index("by_patientId", ["patientId"]),
  documents: defineTable({
    caseId: v.id("cases"),
    patientId: v.id("patients"),
    kind: documentKindValidator,
    storageId: v.id("_storage"),
    fileName: v.string(),
    mimeType: v.string(),
    uploadedAt: v.number(),
    extractedText: v.optional(v.string()),
    aiMetadata: documentAiMetadataValidator,
  })
    .index("by_caseId", ["caseId"])
    .index("by_caseId_uploadedAt", ["caseId", "uploadedAt"])
    .index("by_patientId", ["patientId"]),
  caseEvents: defineTable({
    caseId: v.id("cases"),
    type: v.string(),
    message: v.string(),
    createdAt: v.number(),
  })
    .index("by_caseId", ["caseId"])
    .index("by_caseId_createdAt", ["caseId", "createdAt"]),
  interviews: defineTable({
    caseId: v.id("cases"),
    questions: v.array(missingInfoItemValidator),
    answers: v.array(interviewAnswerValidator),
    completedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_caseId", ["caseId"])
    .index("by_caseId_createdAt", ["caseId", "createdAt"]),
  appealDrafts: defineTable({
    caseId: v.id("cases"),
    draftText: v.string(),
    supportingEvidenceBullets: v.array(v.string()),
    attachmentChecklist: v.array(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_caseId", ["caseId"])
    .index("by_caseId_updatedAt", ["caseId", "updatedAt"]),
});
