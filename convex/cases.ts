import type { Doc } from "./_generated/dataModel";
import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import {
  appealDraftValidator,
  caseAnalysisValidator,
  caseStatusValidator,
  denialAnalysisValidator,
  documentKindValidator,
  interviewAnswerValidator,
  interviewUpdateValidator,
  missingInfoItemValidator,
} from "./validators";
import { clampReadinessScore } from "../lib/domain";

const STATUS_ACTION_COPY: Record<
  "draft" | "needs_info" | "ready_for_review" | "submitted" | "denied" | "appeal_drafted" | "appealed" | "resolved",
  { message: string; nextAction: string }
> = {
  draft: {
    message: "Case moved back to draft.",
    nextAction: "Upload supporting documents and run AI analysis.",
  },
  needs_info: {
    message: "Case needs additional documentation.",
    nextAction: "Answer the missing questions and review the readiness score.",
  },
  ready_for_review: {
    message: "Case marked ready for reviewer handoff.",
    nextAction: "Review the summary, codes, and attachments before submission.",
  },
  submitted: {
    message: "Case marked as submitted to the payer.",
    nextAction: "Monitor for payer response and upload any follow-up letters.",
  },
  denied: {
    message: "Case marked denied.",
    nextAction: "Upload the denial letter and run denial analysis.",
  },
  appeal_drafted: {
    message: "Appeal draft prepared.",
    nextAction: "Review the draft, attach evidence, and mark appealed when ready.",
  },
  appealed: {
    message: "Appeal marked as sent.",
    nextAction: "Track payer response and resolve the case when a decision is received.",
  },
  resolved: {
    message: "Case resolved.",
    nextAction: "Archive the case or create a follow-up case if more work is needed.",
  },
};

function omitUndefinedFields<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined),
  ) as T;
}

function mergeOptionalCaseFields(caseRecord: Doc<"cases">) {
  return omitUndefinedFields({
    aiSummary: caseRecord.aiSummary,
    medicalNecessitySummary: caseRecord.medicalNecessitySummary,
    explanationStaff: caseRecord.explanationStaff,
    explanationDoctor: caseRecord.explanationDoctor,
    denialReason: caseRecord.denialReason,
    denialPlainEnglish: caseRecord.denialPlainEnglish,
    appealStrategy: caseRecord.appealStrategy,
    recommendedNextAction: caseRecord.recommendedNextAction,
  });
}

export const createCase = mutation({
  args: {
    patient: v.object({
      firstName: v.string(),
      lastName: v.string(),
      dob: v.string(),
      mrn: v.string(),
      insuranceProvider: v.string(),
    }),
    caseInput: v.object({
      requestedService: v.string(),
      procedureType: v.string(),
      insurer: v.string(),
      orderingProvider: v.string(),
    }),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const patientId = await ctx.db.insert("patients", {
      ...args.patient,
      createdAt: now,
    });

    const caseId = await ctx.db.insert("cases", {
      patientId,
      requestedService: args.caseInput.requestedService,
      procedureType: args.caseInput.procedureType,
      insurer: args.caseInput.insurer,
      orderingProvider: args.caseInput.orderingProvider,
      status: "draft",
      suggestedDiagnosisCodes: [],
      suggestedProcedureCodes: [],
      missingInfoItems: [],
      denialMissingEvidence: [],
      denialRecommendedAttachments: [],
      readinessScore: 12,
      recommendedNextAction: "Upload supporting documents and run AI analysis.",
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("caseEvents", {
      caseId,
      type: "case_created",
      message: "Case created and ready for document upload.",
      createdAt: now,
    });

    return { caseId, patientId };
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return ctx.storage.generateUploadUrl();
  },
});

export const saveDocument = mutation({
  args: {
    caseId: v.id("cases"),
    patientId: v.id("patients"),
    kind: documentKindValidator,
    storageId: v.id("_storage"),
    fileName: v.string(),
    mimeType: v.string(),
    extractedText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    const documentId = await ctx.db.insert("documents", {
      ...args,
      uploadedAt: now,
    });

    const caseRecord = await ctx.db.get(args.caseId);
    if (!caseRecord) {
      return { documentId };
    }

    if (args.kind === "denial_letter") {
      await ctx.db.patch(args.caseId, {
        status: "denied",
        updatedAt: now,
        recommendedNextAction: "Run denial analysis and review the appeal strategy.",
      });

      await ctx.db.insert("caseEvents", {
        caseId: args.caseId,
        type: "denial_letter_uploaded",
        message: `Denial letter uploaded: ${args.fileName}.`,
        createdAt: now,
      });
    } else {
      await ctx.db.patch(args.caseId, {
        updatedAt: now,
      });

      await ctx.db.insert("caseEvents", {
        caseId: args.caseId,
        type: "document_uploaded",
        message: `Document uploaded: ${args.fileName}.`,
        createdAt: now,
      });
    }

    return { documentId };
  },
});

export const updateCaseStatus = mutation({
  args: {
    caseId: v.id("cases"),
    status: caseStatusValidator,
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const defaults = STATUS_ACTION_COPY[args.status];

    await ctx.db.patch(args.caseId, {
      status: args.status,
      updatedAt: now,
      recommendedNextAction: defaults.nextAction,
    });

    await ctx.db.insert("caseEvents", {
      caseId: args.caseId,
      type: "status_updated",
      message: args.message ?? defaults.message,
      createdAt: now,
    });
  },
});

export const recordCaseEvent = internalMutation({
  args: {
    caseId: v.id("cases"),
    type: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const caseRecord = await ctx.db.get(args.caseId);
    if (!caseRecord) {
      return;
    }

    await ctx.db.insert("caseEvents", {
      caseId: args.caseId,
      type: args.type,
      message: args.message,
      createdAt: Date.now(),
    });
  },
});

export const listCases = query({
  args: {
    status: v.optional(caseStatusValidator),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 50;
    const caseRecords = args.status
      ? await ctx.db
          .query("cases")
          .withIndex("by_status_updatedAt", (q) => q.eq("status", args.status!))
          .order("desc")
          .take(limit)
      : await ctx.db.query("cases").withIndex("by_updatedAt").order("desc").take(limit);

    return Promise.all(
      caseRecords.map(async (caseRecord) => {
        const patient = await ctx.db.get(caseRecord.patientId);
        return {
          ...caseRecord,
          patientName: patient ? `${patient.firstName} ${patient.lastName}` : "Unknown patient",
          patientDob: patient?.dob ?? null,
        };
      }),
    );
  },
});

export const getCaseDetail = query({
  args: {
    caseId: v.id("cases"),
  },
  handler: async (ctx, args) => {
    const caseRecord = await ctx.db.get(args.caseId);
    if (!caseRecord) {
      return null;
    }

    const patient = await ctx.db.get(caseRecord.patientId);
    if (!patient) {
      return null;
    }

    const documents = await ctx.db
      .query("documents")
      .withIndex("by_caseId_uploadedAt", (q) => q.eq("caseId", args.caseId))
      .order("desc")
      .collect();

    const events = await ctx.db
      .query("caseEvents")
      .withIndex("by_caseId_createdAt", (q) => q.eq("caseId", args.caseId))
      .order("desc")
      .take(12);

    const latestInterview = (
      await ctx.db
        .query("interviews")
        .withIndex("by_caseId_createdAt", (q) => q.eq("caseId", args.caseId))
        .order("desc")
        .take(1)
    )[0] ?? null;

    const latestAppealDraft = (
      await ctx.db
        .query("appealDrafts")
        .withIndex("by_caseId_updatedAt", (q) => q.eq("caseId", args.caseId))
        .order("desc")
        .take(1)
    )[0] ?? null;

    const documentsWithUrl = await Promise.all(
      documents.map(async (document) => ({
        ...document,
        url: await ctx.storage.getUrl(document.storageId),
      })),
    );

    return {
      case: caseRecord,
      patient,
      documents: documentsWithUrl,
      events,
      latestInterview,
      latestAppealDraft,
    };
  },
});

export const getCaseContext = internalQuery({
  args: {
    caseId: v.id("cases"),
  },
  handler: async (ctx, args) => {
    const caseRecord = await ctx.db.get(args.caseId);
    if (!caseRecord) {
      return null;
    }

    const patient = await ctx.db.get(caseRecord.patientId);
    if (!patient) {
      return null;
    }

    const documents = await ctx.db
      .query("documents")
      .withIndex("by_caseId_uploadedAt", (q) => q.eq("caseId", args.caseId))
      .order("desc")
      .collect();

    const interviews = await ctx.db
      .query("interviews")
      .withIndex("by_caseId_createdAt", (q) => q.eq("caseId", args.caseId))
      .order("desc")
      .take(5);

    const appealDrafts = await ctx.db
      .query("appealDrafts")
      .withIndex("by_caseId_updatedAt", (q) => q.eq("caseId", args.caseId))
      .order("desc")
      .take(3);

    return {
      case: caseRecord,
      patient,
      documents,
      interviews,
      appealDrafts,
    };
  },
});

export const applyCaseAnalysis = internalMutation({
  args: {
    caseId: v.id("cases"),
    analysis: caseAnalysisValidator,
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const caseRecord = await ctx.db.get(args.caseId);
    if (!caseRecord) {
      return;
    }
    const openItems = args.analysis.missingInfoItems.filter((item) => !item.resolved);
    const nextStatus = openItems.length > 0 ? "needs_info" : "ready_for_review";

    await ctx.db.patch(
      args.caseId,
      omitUndefinedFields({
        ...mergeOptionalCaseFields(caseRecord),
        status: nextStatus,
        aiSummary: args.analysis.aiSummary,
        medicalNecessitySummary: args.analysis.medicalNecessitySummary,
        suggestedDiagnosisCodes: args.analysis.suggestedDiagnosisCodes,
        suggestedProcedureCodes: args.analysis.suggestedProcedureCodes,
        missingInfoItems: args.analysis.missingInfoItems,
        explanationStaff: args.analysis.explanationStaff,
        explanationDoctor: args.analysis.explanationDoctor,
        readinessScore: clampReadinessScore(args.analysis.readinessScore),
        recommendedNextAction: args.analysis.recommendedNextAction,
        updatedAt: now,
      }),
    );

    await ctx.db.insert("caseEvents", {
      caseId: args.caseId,
      type: "ai_analysis_completed",
      message:
        openItems.length > 0
          ? `AI analysis completed. ${openItems.length} missing information item(s) remain.`
          : "AI analysis completed. Case is ready for review.",
      createdAt: now,
    });
  },
});

export const applyInterviewUpdate = internalMutation({
  args: {
    caseId: v.id("cases"),
    questions: v.array(missingInfoItemValidator),
    answers: v.array(interviewAnswerValidator),
    analysis: interviewUpdateValidator,
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const caseRecord = await ctx.db.get(args.caseId);
    if (!caseRecord) {
      return;
    }
    const openItems = args.analysis.missingInfoItems.filter((item) => !item.resolved);
    const nextStatus = openItems.length > 0 ? "needs_info" : "ready_for_review";

    await ctx.db.insert("interviews", {
      caseId: args.caseId,
      questions: args.questions,
      answers: args.answers,
      completedAt: now,
      createdAt: now,
    });

    await ctx.db.patch(
      args.caseId,
      omitUndefinedFields({
        ...mergeOptionalCaseFields(caseRecord),
        status: nextStatus,
        missingInfoItems: args.analysis.missingInfoItems,
        aiSummary: args.analysis.aiSummary,
        medicalNecessitySummary: args.analysis.medicalNecessitySummary,
        explanationStaff: args.analysis.explanationStaff,
        readinessScore: clampReadinessScore(args.analysis.readinessScore),
        recommendedNextAction: args.analysis.recommendedNextAction,
        updatedAt: now,
      }),
    );

    await ctx.db.insert("caseEvents", {
      caseId: args.caseId,
      type: "interview_completed",
      message:
        openItems.length > 0
          ? "Interview saved and case still needs follow-up."
          : "Interview saved and case advanced to ready for review.",
      createdAt: now,
    });
  },
});

export const applyDenialAnalysis = internalMutation({
  args: {
    caseId: v.id("cases"),
    analysis: denialAnalysisValidator,
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const caseRecord = await ctx.db.get(args.caseId);
    if (!caseRecord) {
      return;
    }

    await ctx.db.patch(
      args.caseId,
      omitUndefinedFields({
        ...mergeOptionalCaseFields(caseRecord),
        status: "denied",
        denialReason: args.analysis.denialReason,
        denialPlainEnglish: args.analysis.denialPlainEnglish,
        denialMissingEvidence: args.analysis.missingEvidence,
        denialRecommendedAttachments: args.analysis.recommendedAttachments,
        appealStrategy: args.analysis.appealStrategy,
        recommendedNextAction: args.analysis.recommendedNextAction,
        updatedAt: now,
      }),
    );

    await ctx.db.insert("caseEvents", {
      caseId: args.caseId,
      type: "denial_analysis_completed",
      message: "Denial analysis completed and appeal strategy drafted.",
      createdAt: now,
    });
  },
});

export const upsertAppealDraft = internalMutation({
  args: {
    caseId: v.id("cases"),
    draft: appealDraftValidator,
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existingDraft = (
      await ctx.db
        .query("appealDrafts")
        .withIndex("by_caseId_updatedAt", (q) => q.eq("caseId", args.caseId))
        .order("desc")
        .take(1)
    )[0];

    if (existingDraft) {
      await ctx.db.patch(existingDraft._id, {
        draftText: args.draft.letterBody,
        supportingEvidenceBullets: args.draft.evidenceBulletPoints,
        attachmentChecklist: args.draft.attachmentChecklist,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("appealDrafts", {
        caseId: args.caseId,
        draftText: args.draft.letterBody,
        supportingEvidenceBullets: args.draft.evidenceBulletPoints,
        attachmentChecklist: args.draft.attachmentChecklist,
        createdAt: now,
        updatedAt: now,
      });
    }

    await ctx.db.patch(args.caseId, {
      status: "appeal_drafted",
      recommendedNextAction: "Review the appeal draft, attach the listed evidence, and mark appealed when ready.",
      updatedAt: now,
    });

    await ctx.db.insert("caseEvents", {
      caseId: args.caseId,
      type: "appeal_draft_created",
      message: "Appeal draft generated.",
      createdAt: now,
    });
  },
});
