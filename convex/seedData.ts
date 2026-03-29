import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

function omitUndefinedFields<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined),
  ) as T;
}

export const caseCount = internalQuery({
  args: {},
  handler: async (ctx) => {
    const allCases = await ctx.db.query("cases").withIndex("by_updatedAt").collect();
    return allCases.length;
  },
});

export const bootstrapDemoData = internalMutation({
  args: {
    bundles: v.array(
      v.object({
        patient: v.object({
          firstName: v.string(),
          lastName: v.string(),
          dob: v.string(),
          mrn: v.string(),
          insuranceProvider: v.string(),
        }),
        cases: v.array(
          v.object({
            requestedService: v.string(),
            procedureType: v.string(),
            insurer: v.string(),
            orderingProvider: v.string(),
            status: v.union(
              v.literal("draft"),
              v.literal("needs_info"),
              v.literal("ready_for_review"),
              v.literal("submitted"),
              v.literal("denied"),
              v.literal("appeal_drafted"),
              v.literal("appealed"),
              v.literal("resolved"),
            ),
            aiSummary: v.optional(v.string()),
            medicalNecessitySummary: v.optional(v.string()),
            suggestedDiagnosisCodes: v.array(v.string()),
            suggestedProcedureCodes: v.array(v.string()),
            missingInfoItems: v.array(
              v.object({
                id: v.string(),
                label: v.string(),
                description: v.string(),
                resolved: v.boolean(),
                answer: v.optional(v.string()),
              }),
            ),
            explanationStaff: v.optional(v.string()),
            explanationDoctor: v.optional(v.string()),
            denialReason: v.optional(v.string()),
            denialPlainEnglish: v.optional(v.string()),
            denialMissingEvidence: v.array(v.string()),
            denialRecommendedAttachments: v.array(v.string()),
            appealStrategy: v.optional(v.string()),
            readinessScore: v.number(),
            recommendedNextAction: v.string(),
            documents: v.array(
              v.object({
                kind: v.union(
                  v.literal("clinical_note"),
                  v.literal("referral"),
                  v.literal("imaging"),
                  v.literal("lab"),
                  v.literal("denial_letter"),
                  v.literal("other"),
                ),
                fileName: v.string(),
                mimeType: v.string(),
                storageId: v.id("_storage"),
              }),
            ),
            appealDraft: v.optional(
              v.object({
                draftText: v.string(),
                supportingEvidenceBullets: v.array(v.string()),
                attachmentChecklist: v.array(v.string()),
              }),
            ),
          }),
        ),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const baseTime = Date.now() - 1000 * 60 * 60 * 24 * 3;

    for (const [bundleIndex, bundle] of args.bundles.entries()) {
      const patientId = await ctx.db.insert("patients", {
        ...bundle.patient,
        createdAt: baseTime + bundleIndex * 1000,
      });

      for (const [caseIndex, demoCase] of bundle.cases.entries()) {
        const createdAt = baseTime + bundleIndex * 10000 + caseIndex * 1000;
        const caseId = await ctx.db.insert(
          "cases",
          omitUndefinedFields({
            patientId,
            requestedService: demoCase.requestedService,
            procedureType: demoCase.procedureType,
            insurer: demoCase.insurer,
            orderingProvider: demoCase.orderingProvider,
            status: demoCase.status,
            aiSummary: demoCase.aiSummary,
            medicalNecessitySummary: demoCase.medicalNecessitySummary,
            suggestedDiagnosisCodes: demoCase.suggestedDiagnosisCodes,
            suggestedProcedureCodes: demoCase.suggestedProcedureCodes,
            missingInfoItems: demoCase.missingInfoItems,
            explanationStaff: demoCase.explanationStaff,
            explanationDoctor: demoCase.explanationDoctor,
            denialReason: demoCase.denialReason,
            denialPlainEnglish: demoCase.denialPlainEnglish,
            denialMissingEvidence: demoCase.denialMissingEvidence,
            denialRecommendedAttachments: demoCase.denialRecommendedAttachments,
            appealStrategy: demoCase.appealStrategy,
            readinessScore: demoCase.readinessScore,
            recommendedNextAction: demoCase.recommendedNextAction,
            createdAt,
            updatedAt: createdAt,
          }),
        );

        await ctx.db.insert("caseEvents", {
          caseId,
          type: "seed_created",
          message: "Demo case seeded for hackathon review.",
          createdAt,
        });

        for (const document of demoCase.documents) {
          await ctx.db.insert("documents", {
            caseId,
            patientId,
            kind: document.kind,
            storageId: document.storageId,
            fileName: document.fileName,
            mimeType: document.mimeType,
            uploadedAt: createdAt,
          });
        }

        if (demoCase.missingInfoItems.length > 0) {
          await ctx.db.insert("interviews", {
            caseId,
            questions: demoCase.missingInfoItems,
            answers: demoCase.missingInfoItems
              .filter((item) => item.answer)
              .map((item) => ({
                itemId: item.id,
                answer: item.answer ?? "",
              })),
            completedAt: createdAt,
            createdAt,
          });
        }

        if (demoCase.appealDraft) {
          await ctx.db.insert("appealDrafts", {
            caseId,
            draftText: demoCase.appealDraft.draftText,
            supportingEvidenceBullets: demoCase.appealDraft.supportingEvidenceBullets,
            attachmentChecklist: demoCase.appealDraft.attachmentChecklist,
            createdAt,
            updatedAt: createdAt,
          });
        }
      }
    }
  },
});
