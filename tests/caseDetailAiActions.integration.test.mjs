import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cwd = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function convexRun(functionName, args = {}) {
  const output = execFileSync(
    "npx",
    ["convex", "run", functionName, JSON.stringify(args)],
    {
      cwd,
      encoding: "utf8",
      env: process.env,
    },
  ).trim();

  return JSON.parse(output);
}

function convexRunFailure(functionName, args = {}) {
  try {
    execFileSync("npx", ["convex", "run", functionName, JSON.stringify(args)], {
      cwd,
      encoding: "utf8",
      env: process.env,
      stdio: "pipe",
    });
  } catch (error) {
    const stdout =
      typeof error.stdout === "string"
        ? error.stdout
        : Buffer.isBuffer(error.stdout)
          ? error.stdout.toString("utf8")
          : "";
    const stderr =
      typeof error.stderr === "string"
        ? error.stderr
        : Buffer.isBuffer(error.stderr)
          ? error.stderr.toString("utf8")
          : "";
    return `${stdout}\n${stderr}`.trim();
  }

  throw new Error(`Expected ${functionName} to fail.`);
}

function isGeminiCredentialFailure(output) {
  return (
    /invalid api key/i.test(output) ||
    /api key not valid/i.test(output) ||
    /configured with an invalid api key/i.test(output)
  );
}

function getCaseDetail(caseId) {
  return convexRun("cases:getCaseDetail", { caseId });
}

function getCases() {
  return convexRun("cases:listCases", { limit: 100 });
}

test(
  "case detail AI actions succeed with valid context and reject invalid denial flows without partial writes",
  { timeout: 240000 },
  async () => {
    const cases = getCases();

    let analysisCase = null;
    let denialCase = null;
    let noDenialCase = null;

    for (const caseItem of cases) {
      const detail = getCaseDetail(caseItem._id);
      if (!detail) {
        continue;
      }

      const hasDenialLetter = detail.documents.some(
        (document) => document.kind === "denial_letter",
      );

      if (!analysisCase && detail.documents.length > 0 && !hasDenialLetter) {
        analysisCase = detail;
      }

      if (!denialCase && hasDenialLetter) {
        denialCase = detail;
      }

      if (
        !noDenialCase &&
        !hasDenialLetter &&
        !detail.latestAppealDraft &&
        !detail.case.denialReason &&
        detail.case.status !== "appeal_drafted" &&
        detail.case.status !== "appealed"
      ) {
        noDenialCase = detail;
      }
    }

    assert.ok(analysisCase, "Expected a seeded case suitable for case analysis.");
    assert.ok(denialCase, "Expected a seeded case with a denial letter.");
    assert.ok(noDenialCase, "Expected a seeded case without denial context.");

    const analysisBeforeUpdatedAt = analysisCase.case.updatedAt;
    let hasWorkingGemini = true;
    let analysisAfter = null;

    try {
      const analysisResult = convexRun("ai:analyzeCase", {
        caseId: analysisCase.case._id,
      });
      assert.deepEqual(analysisResult, { ok: true });

      analysisAfter = getCaseDetail(analysisCase.case._id);
      assert.ok(analysisAfter.case.updatedAt >= analysisBeforeUpdatedAt);
      assert.ok(analysisAfter.case.aiSummary);
      assert.ok(analysisAfter.case.medicalNecessitySummary);
      assert.ok(analysisAfter.case.explanationStaff);
      assert.ok(analysisAfter.case.explanationDoctor);
      assert.equal(typeof analysisAfter.case.readinessScore, "number");
      assert.ok(
        analysisAfter.events.some((event) => event.type === "ai_analysis_completed"),
        "Expected an ai_analysis_completed case event after analyzeCase.",
      );
    } catch (error) {
      const output = `${error.stdout ?? ""}\n${error.stderr ?? ""}`;
      if (!isGeminiCredentialFailure(output)) {
        throw error;
      }

      hasWorkingGemini = false;
      analysisAfter = getCaseDetail(analysisCase.case._id);
      assert.equal(analysisAfter.case.updatedAt, analysisBeforeUpdatedAt);
      assert.ok(
        analysisAfter.events.some((event) => event.type === "ai_analysis_failed"),
        "Expected a failure event when Gemini credentials are invalid.",
      );
    }

    const denialBeforeUpdatedAt = denialCase.case.updatedAt;

    if (hasWorkingGemini) {
      const denialResult = convexRun("ai:analyzeDenial", {
        caseId: denialCase.case._id,
      });
      assert.deepEqual(denialResult, { ok: true });

      const denialAfter = getCaseDetail(denialCase.case._id);
      assert.ok(denialAfter.case.updatedAt >= denialBeforeUpdatedAt);
      assert.ok(denialAfter.case.denialReason);
      assert.ok(denialAfter.case.denialPlainEnglish);
      assert.ok(denialAfter.case.appealStrategy);
      assert.ok(
        denialAfter.events.some((event) => event.type === "denial_analysis_completed"),
        "Expected a denial_analysis_completed case event after analyzeDenial.",
      );

      const appealResult = convexRun("ai:generateAppealDraft", {
        caseId: denialCase.case._id,
      });
      assert.deepEqual(appealResult, { ok: true });

      const appealAfter = getCaseDetail(denialCase.case._id);
      assert.equal(appealAfter.case.status, "appeal_drafted");
      assert.ok(appealAfter.latestAppealDraft);
      assert.ok(appealAfter.latestAppealDraft.draftText);
      assert.ok(
        appealAfter.events.some((event) => event.type === "appeal_draft_created"),
        "Expected an appeal_draft_created case event after generateAppealDraft.",
      );
    } else {
      const denialFailure = convexRunFailure("ai:analyzeDenial", {
        caseId: denialCase.case._id,
      });
      assert.match(
        denialFailure,
        /invalid api key|api key not valid|configured with an invalid api key/i,
      );

      const denialAfterFailure = getCaseDetail(denialCase.case._id);
      assert.equal(denialAfterFailure.case.updatedAt, denialBeforeUpdatedAt);
      assert.ok(
        denialAfterFailure.events.some((event) => event.type === "denial_analysis_failed"),
        "Expected a denial_analysis_failed event when Gemini credentials are invalid.",
      );

      const appealFailure = convexRunFailure("ai:generateAppealDraft", {
        caseId: denialCase.case._id,
      });
      assert.match(
        appealFailure,
        /invalid api key|api key not valid|configured with an invalid api key/i,
      );
    }

    const noDenialBefore = getCaseDetail(noDenialCase.case._id);
    const analyzeDenialFailure = convexRunFailure("ai:analyzeDenial", {
      caseId: noDenialCase.case._id,
    });
    assert.match(analyzeDenialFailure, /Upload a denial letter before running denial analysis\./);

    const noDenialAfterFailedDenial = getCaseDetail(noDenialCase.case._id);
    assert.equal(
      noDenialAfterFailedDenial.case.denialReason ?? null,
      noDenialBefore.case.denialReason ?? null,
    );

    const generateAppealFailure = convexRunFailure("ai:generateAppealDraft", {
      caseId: noDenialCase.case._id,
    });
    assert.match(generateAppealFailure, /Upload a denial letter before generating an appeal draft\./);

    const noDenialAfterFailedAppeal = getCaseDetail(noDenialCase.case._id);
    assert.equal(noDenialAfterFailedAppeal.latestAppealDraft, null);
  },
);
