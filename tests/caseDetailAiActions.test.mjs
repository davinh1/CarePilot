import assert from "node:assert/strict";
import test from "node:test";
import { getCaseDetailAiActionConfig } from "../lib/caseDetailAiActions.mjs";

test("case detail AI action metadata reflects button state and labels", () => {
  const initial = getCaseDetailAiActionConfig({
    hasCaseAnalysis: false,
    hasDenialLetter: false,
    hasDenialAnalysis: false,
    hasAppealDraft: false,
    busyAction: null,
  });

  assert.equal(initial.analyzeCase.label, "Analyze case");
  assert.equal(initial.analyzeCase.disabled, false);
  assert.equal(initial.analyzeDenial.disabled, true);
  assert.equal(initial.analyzeDenial.disabledReason, "Upload a denial letter to enable denial analysis and appeal drafting.");
  assert.equal(initial.generateAppealDraft.label, "Generate appeal draft");
  assert.equal(initial.generateAppealDraft.disabled, true);

  const rerunState = getCaseDetailAiActionConfig({
    hasCaseAnalysis: true,
    hasDenialLetter: true,
    hasDenialAnalysis: true,
    hasAppealDraft: true,
    busyAction: "appeal-draft",
  });

  assert.equal(rerunState.analyzeCase.label, "Re-run case analysis");
  assert.equal(rerunState.analyzeDenial.label, "Re-run denial analysis");
  assert.equal(rerunState.generateAppealDraft.label, "Regenerate appeal draft");
  assert.equal(rerunState.generateAppealDraft.loading, true);
  assert.equal(rerunState.generateAppealDraft.pendingLabel, "Regenerating appeal draft...");
  assert.equal(rerunState.analyzeCase.disabled, true);
  assert.equal(rerunState.analyzeDenial.disabled, true);
});
