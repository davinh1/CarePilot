/**
 * @typedef {"analyze-case" | "denial" | "appeal-draft"} AiBusyAction
 */

/**
 * @param {object} input
 * @param {boolean} input.hasCaseAnalysis
 * @param {boolean} input.hasDenialLetter
 * @param {boolean} input.hasDenialAnalysis
 * @param {boolean} input.hasAppealDraft
 * @param {AiBusyAction | null} input.busyAction
 */
export function getCaseDetailAiActionConfig(input) {
  const noDenialContextReason =
    "Upload a denial letter to enable denial analysis and appeal drafting.";

  return {
    analyzeCase: {
      taskName: "analyze-case",
      disabled: Boolean(input.busyAction),
      loading: input.busyAction === "analyze-case",
      label: input.hasCaseAnalysis ? "Re-run case analysis" : "Analyze case",
      pendingLabel: input.hasCaseAnalysis ? "Re-running analysis..." : "Analyzing case...",
      successTitle: "Case analysis updated",
      successMessage: input.hasCaseAnalysis
        ? "Case analysis refreshed with the latest case materials."
        : "Case analysis completed and saved to the case.",
      retryLabel: input.hasCaseAnalysis ? "Retry case analysis" : "Retry analyze case",
    },
    analyzeDenial: {
      taskName: "denial",
      disabled: Boolean(input.busyAction) || !input.hasDenialLetter,
      loading: input.busyAction === "denial",
      label: input.hasDenialAnalysis ? "Re-run denial analysis" : "Analyze denial",
      pendingLabel: input.hasDenialAnalysis
        ? "Re-running denial analysis..."
        : "Analyzing denial...",
      successTitle: "Denial analysis updated",
      successMessage: input.hasDenialAnalysis
        ? "Denial analysis refreshed with the latest denial context."
        : "Denial analysis completed and saved to the case.",
      retryLabel: input.hasDenialAnalysis ? "Retry denial analysis" : "Retry analyze denial",
      disabledReason: input.hasDenialLetter ? null : noDenialContextReason,
    },
    generateAppealDraft: {
      taskName: "appeal-draft",
      disabled: Boolean(input.busyAction) || !input.hasDenialLetter,
      loading: input.busyAction === "appeal-draft",
      label: input.hasAppealDraft ? "Regenerate appeal draft" : "Generate appeal draft",
      pendingLabel: input.hasAppealDraft
        ? "Regenerating appeal draft..."
        : "Generating appeal draft...",
      successTitle: "Appeal draft updated",
      successMessage: input.hasAppealDraft
        ? "Appeal draft refreshed with the latest case context."
        : "Appeal draft generated and saved to the case.",
      retryLabel: input.hasAppealDraft ? "Retry appeal draft" : "Retry generate appeal draft",
      disabledReason: input.hasDenialLetter ? null : noDenialContextReason,
    },
  };
}
