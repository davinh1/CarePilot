"use node";

import type { Part } from "@google/genai";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { action, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  appealDraftResultSchema,
  caseAnalysisResultSchema,
  denialAnalysisResultSchema,
  interviewAnswerSchema,
  interviewUpdateResultSchema,
} from "../lib/schemas";
import { clampReadinessScore, formatPatientName } from "../lib/domain";
import {
  getDefaultModel,
  getFastModel,
  getSafeGeminiErrorMessage,
  runStructuredGemini,
  storageBlobToPart,
} from "./gemini";

async function getCaseContext(ctx: ActionCtx, caseId: Id<"cases">) {
  return ctx.runQuery(internal.cases.getCaseContext, { caseId });
}

type LoadedCaseContext = NonNullable<Awaited<ReturnType<typeof getCaseContext>>>;

async function buildDocumentParts(ctx: ActionCtx, caseContext: LoadedCaseContext) {
  const parts: Part[] = [];

  for (const document of caseContext.documents.slice(0, 6)) {
    const blob = await ctx.storage.get(document.storageId);
    if (!blob) {
      continue;
    }

    parts.push({
      text: `Document: ${document.fileName}\nKind: ${document.kind}\nMime type: ${document.mimeType}`,
    });

    if (document.mimeType === "application/pdf") {
      parts.push(await storageBlobToPart(blob, document.mimeType));
      continue;
    }

    if (document.mimeType.startsWith("text/") || document.mimeType.includes("json")) {
      parts.push({
        text: `Document text for ${document.fileName}:\n${(await blob.text()).slice(0, 12000)}`,
      });
      continue;
    }

    const text = await blob.text().catch(() => "");
    if (text) {
      parts.push({
        text: `Document text for ${document.fileName}:\n${text.slice(0, 12000)}`,
      });
    }
  }

  return parts;
}

function serializeCaseContext(caseContext: LoadedCaseContext) {
  return JSON.stringify(
    {
      patient: {
        name: formatPatientName(caseContext.patient),
        dob: caseContext.patient.dob,
        mrn: caseContext.patient.mrn,
        insuranceProvider: caseContext.patient.insuranceProvider,
      },
      case: {
        requestedService: caseContext.case.requestedService,
        procedureType: caseContext.case.procedureType,
        insurer: caseContext.case.insurer,
        orderingProvider: caseContext.case.orderingProvider,
        status: caseContext.case.status,
        aiSummary: caseContext.case.aiSummary ?? null,
        medicalNecessitySummary: caseContext.case.medicalNecessitySummary ?? null,
        suggestedDiagnosisCodes: caseContext.case.suggestedDiagnosisCodes,
        suggestedProcedureCodes: caseContext.case.suggestedProcedureCodes,
        missingInfoItems: caseContext.case.missingInfoItems,
        denialReason: caseContext.case.denialReason ?? null,
        denialPlainEnglish: caseContext.case.denialPlainEnglish ?? null,
      },
      priorInterviews: caseContext.interviews.map((interview: LoadedCaseContext["interviews"][number]) => ({
        completedAt: interview.completedAt ?? null,
        answers: interview.answers,
      })),
      existingAppealDrafts: caseContext.appealDrafts.map((draft: LoadedCaseContext["appealDrafts"][number]) => ({
        draftText: draft.draftText,
        supportingEvidenceBullets: draft.supportingEvidenceBullets,
      })),
      documentSummary: caseContext.documents.map((document: LoadedCaseContext["documents"][number]) => ({
        fileName: document.fileName,
        kind: document.kind,
        mimeType: document.mimeType,
        uploadedAt: document.uploadedAt,
      })),
    },
    null,
    2,
  );
}

async function runValidatedWorkflow({
  ctx,
  caseId,
  failureEventType,
  failureEventMessage,
  task,
}: {
  ctx: ActionCtx;
  caseId: Id<"cases">;
  failureEventType: string;
  failureEventMessage: string;
  task: () => Promise<void>;
}) {
  try {
    await task();
    return { ok: true };
  } catch (error) {
    const safeMessage = getSafeGeminiErrorMessage(error);
    await ctx.runMutation(internal.cases.recordCaseEvent, {
      caseId,
      type: failureEventType,
      message: `${failureEventMessage} ${safeMessage}`,
    });
    throw new Error(safeMessage);
  }
}

export const analyzeCase = action({
  args: {
    caseId: v.id("cases"),
  },
  handler: async (ctx, args) => {
    const caseContext = await getCaseContext(ctx, args.caseId);
    if (!caseContext) {
      throw new Error("Case not found.");
    }

    return runValidatedWorkflow({
      ctx,
      caseId: args.caseId,
      failureEventType: "ai_analysis_failed",
      failureEventMessage: "Case analysis failed.",
      task: async () => {
        const analysis = await runStructuredGemini({
          schema: caseAnalysisResultSchema,
          operationName: "case analysis",
          prompt: [
            "You are CarePilot, an administrative prior-authorization copilot for hospital operations teams.",
            "Return JSON only.",
            "Do not diagnose, suggest treatment, or give medical advice.",
            "Summarize the case for administrative review, highlight missing documentation, explain the case for staff and the ordering doctor, and recommend the next workflow step.",
            "If the case lacks clear supporting evidence, mark missing items as unresolved.",
            "The readinessScore must be a number from 0 to 100.",
            "",
            "Case context:",
            serializeCaseContext(caseContext),
          ].join("\n"),
          parts: await buildDocumentParts(ctx, caseContext),
          model: getDefaultModel(),
        });

        await ctx.runMutation(internal.cases.applyCaseAnalysis, {
          caseId: args.caseId,
          analysis: {
            ...analysis,
            readinessScore: clampReadinessScore(analysis.readinessScore),
          },
        });
      },
    });
  },
});

export const submitInterview = action({
  args: {
    caseId: v.id("cases"),
    answers: v.array(
      v.object({
        itemId: v.string(),
        answer: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const caseContext = await getCaseContext(ctx, args.caseId);
    if (!caseContext) {
      throw new Error("Case not found.");
    }

    const parsedAnswers = args.answers.map((answer) => interviewAnswerSchema.parse(answer));

    return runValidatedWorkflow({
      ctx,
      caseId: args.caseId,
      failureEventType: "interview_update_failed",
      failureEventMessage: "Missing-info interview update failed.",
      task: async () => {
        const analysis = await runStructuredGemini({
          schema: interviewUpdateResultSchema,
          operationName: "interview update",
          prompt: [
            "You are CarePilot, an administrative prior-authorization copilot.",
            "Return JSON only.",
            "Do not diagnose, recommend treatment, or add clinical facts that are not supported by the provided answers.",
            "Use the interview answers to update the missing information checklist, administrative summary, medical necessity summary, staff explanation, readiness score, and recommended next action.",
            "Only mark a missing item resolved if the answer clearly addresses it.",
            "",
            "Case context:",
            serializeCaseContext(caseContext),
            "",
            "Interview answers:",
            JSON.stringify(parsedAnswers, null, 2),
          ].join("\n"),
          model: getFastModel(),
        });

        await ctx.runMutation(internal.cases.applyInterviewUpdate, {
          caseId: args.caseId,
          questions: caseContext.case.missingInfoItems,
          answers: parsedAnswers,
          analysis: {
            ...analysis,
            readinessScore: clampReadinessScore(analysis.readinessScore),
          },
        });
      },
    });
  },
});

export const analyzeDenial = action({
  args: {
    caseId: v.id("cases"),
  },
  handler: async (ctx, args) => {
    const caseContext = await getCaseContext(ctx, args.caseId);
    if (!caseContext) {
      throw new Error("Case not found.");
    }

    if (
      !caseContext.documents.some(
        (document: LoadedCaseContext["documents"][number]) => document.kind === "denial_letter",
      )
    ) {
      throw new Error("Upload a denial letter before running denial analysis.");
    }

    return runValidatedWorkflow({
      ctx,
      caseId: args.caseId,
      failureEventType: "denial_analysis_failed",
      failureEventMessage: "Denial analysis failed.",
      task: async () => {
        const analysis = await runStructuredGemini({
          schema: denialAnalysisResultSchema,
          operationName: "denial analysis",
          prompt: [
            "You are CarePilot, an administrative denial-analysis assistant for prior authorizations.",
            "Return JSON only.",
            "Do not diagnose, recommend treatment, or speculate beyond the provided case materials.",
            "Explain the denial plainly, list missing evidence, recommend attachments, outline an appeal strategy, and recommend the next workflow step.",
            "",
            "Case context:",
            serializeCaseContext(caseContext),
          ].join("\n"),
          parts: await buildDocumentParts(ctx, caseContext),
          model: getDefaultModel(),
        });

        await ctx.runMutation(internal.cases.applyDenialAnalysis, {
          caseId: args.caseId,
          analysis,
        });
      },
    });
  },
});

export const generateAppealDraft = action({
  args: {
    caseId: v.id("cases"),
  },
  handler: async (ctx, args) => {
    const caseContext = await getCaseContext(ctx, args.caseId);
    if (!caseContext) {
      throw new Error("Case not found.");
    }

    const hasDenialLetter = caseContext.documents.some(
      (document: LoadedCaseContext["documents"][number]) => document.kind === "denial_letter",
    );
    if (!hasDenialLetter) {
      throw new Error("Upload a denial letter before generating an appeal draft.");
    }

    return runValidatedWorkflow({
      ctx,
      caseId: args.caseId,
      failureEventType: "appeal_draft_failed",
      failureEventMessage: "Appeal drafting failed.",
      task: async () => {
        const draft = await runStructuredGemini({
          schema: appealDraftResultSchema,
          operationName: "appeal drafting",
          prompt: [
            "You are CarePilot, an administrative appeal-drafting assistant for hospital prior-authorization teams.",
            "Return JSON only.",
            "Do not diagnose, recommend treatment, or imply payer integration.",
            "Draft a concise professional appeal letter that uses the provided denial explanation, case context, and interview answers.",
            "The letter should be ready for human review and editing, not direct submission.",
            "",
            "Case context:",
            serializeCaseContext(caseContext),
          ].join("\n"),
          parts: await buildDocumentParts(ctx, caseContext),
          model: getDefaultModel(),
        });

        await ctx.runMutation(internal.cases.upsertAppealDraft, {
          caseId: args.caseId,
          draft,
        });
      },
    });
  },
});
