"use node";

import { internal } from "./_generated/api";
import { action } from "./_generated/server";

const demoDocuments = {
  orthoNote: `Orthopedic clinic summary
Patient reports persistent right knee pain for six months with limited response to rest, bracing, and supervised physical therapy. Ordering provider requests MRI without contrast to evaluate suspected meniscal tear and confirm next-step treatment planning.
Administrative note: prior authorization packet currently does not include the PT duration or recent exam findings.`,
  orthoReferral: `Referral note
Requested service: MRI knee without contrast.
Insurer: Horizon North.
Ordering provider: Dr. Maya Chen.
Clinical question: persistent mechanical symptoms despite conservative management.`,
  cardiacNote: `Cardiology progress note
The patient has exertional chest discomfort with prior nondiagnostic stress testing. Requested service is coronary CTA. Recent documentation includes symptom progression, medication list, and ordering rationale. Packet appears complete for utilization review.`,
  denialLetter: `Denial letter placeholder
Reason for denial: Insufficient documentation of failed conservative treatment and lack of clear medical-necessity rationale for home infusion continuation.
Requested action: submit appeal with supporting clinical documentation and updated provider letter.`,
  infusionNote: `Infusion follow-up note
Patient has inflammatory bowel disease managed with maintenance biologic infusion. Ordering team is requesting continuation authorization. Packet includes response history and prior intolerance to formulary alternatives.`,
  appealDraftSupport: `Appeal support memo
Prior authorization team notes that the payer denial focused on missing duration of prior-step therapy and absence of recent inflammatory markers. Updated records can address both items.`,
  neuroNote: `Neurology consult summary
Patient reports recurrent migraine symptoms with escalating work absences despite trials of multiple preventive medications. Requested service is outpatient infusion therapy evaluation. Documentation includes medication history and current symptom burden, but the payer packet already contains the required trial-and-failure summary.`,
  sleepStudyNote: `Sleep medicine intake
Ordering team requests an attended sleep study because home sleep testing was inconclusive and the patient continues to report significant daytime fatigue. Packet needs a clearer note documenting why the home study was not sufficient.`,
  surgeryNote: `General surgery office note
Requested service is laparoscopic hernia repair. Prior authorization packet includes imaging summary, symptom progression, and surgeon recommendation. Submission was sent three days ago and is awaiting payer review.`,
  rehabNote: `Rehabilitation progress update
Patient completed an approved therapy episode and symptoms improved enough that no additional authorization work is needed. This fictional case is included only as a resolved workflow example.`,
  oncologyNote: `Oncology treatment continuation note
Requested service is maintenance infusion continuation. Appeal package has been sent with updated response markers and utilization notes. Team is waiting for post-appeal determination.`,
};

export const seedDemoData = action({
  args: {},
  handler: async (ctx) => {
    const existingCount = await ctx.runQuery(internal.seedData.caseCount, {});
    if (existingCount > 0) {
      return { created: false, message: "Demo data already exists." };
    }

    const storedFiles = await Promise.all(
      Object.entries(demoDocuments).map(async ([key, content]) => {
        const storageId = await ctx.storage.store(new Blob([content], { type: "text/plain" }));
        return [key, storageId] as const;
      }),
    );

    const fileMap = Object.fromEntries(storedFiles);

    await ctx.runMutation(internal.seedData.bootstrapDemoData, {
      bundles: [
        {
          patient: {
            firstName: "Elena",
            lastName: "Vargas",
            dob: "1983-04-16",
            mrn: "CP-10021",
            insuranceProvider: "Horizon North",
          },
          cases: [
            {
              requestedService: "MRI knee without contrast",
              procedureType: "Advanced imaging",
              insurer: "Horizon North",
              orderingProvider: "Dr. Maya Chen",
              status: "needs_info",
              aiSummary:
                "MRI request appears clinically aligned with persistent knee pain, but conservative treatment documentation is incomplete.",
              medicalNecessitySummary:
                "Current packet references persistent pain and mechanical symptoms, but it does not clearly show the duration of failed therapy or the latest focused knee exam.",
              suggestedDiagnosisCodes: ["M25.561", "M23.91"],
              suggestedProcedureCodes: ["73721"],
              missingInfoItems: [
                {
                  id: "pt-duration",
                  label: "Physical therapy duration",
                  description: "Document the number of weeks of supervised PT already completed.",
                  resolved: false,
                },
                {
                  id: "recent-exam",
                  label: "Recent physical exam",
                  description: "Add the most recent knee exam findings from the ordering provider.",
                  resolved: false,
                },
              ],
              explanationStaff:
                "The payer is likely to ask whether conservative therapy has already been tried and whether recent exam findings justify advanced imaging.",
              explanationDoctor:
                "Please document the duration of prior therapy and the latest exam findings so the packet clearly supports why MRI is needed now.",
              readinessScore: 58,
              denialMissingEvidence: [],
              denialRecommendedAttachments: [],
              recommendedNextAction:
                "Answer the missing questions, attach the updated note, and rerun AI analysis.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "ortho-followup.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.orthoNote,
                },
                {
                  kind: "referral",
                  fileName: "mri-referral.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.orthoReferral,
                },
              ],
            },
            {
              requestedService: "Coronary CTA",
              procedureType: "Advanced imaging",
              insurer: "Horizon North",
              orderingProvider: "Dr. Idris Halim",
              status: "ready_for_review",
              aiSummary:
                "Coronary CTA request has a complete admin packet and is ready for reviewer handoff.",
              medicalNecessitySummary:
                "Supporting documentation connects persistent symptoms, prior testing, and the requested imaging study clearly enough for prior-auth review.",
              suggestedDiagnosisCodes: ["R07.9", "I25.10"],
              suggestedProcedureCodes: ["75574"],
              missingInfoItems: [],
              explanationStaff:
                "No blocking documentation gaps were detected. Reviewer can validate attachments and submit.",
              explanationDoctor:
                "The packet reads as complete for utilization review. No additional note is needed before submission.",
              readinessScore: 91,
              denialMissingEvidence: [],
              denialRecommendedAttachments: [],
              recommendedNextAction: "Mark submitted after final reviewer check.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "cardiology-progress.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.cardiacNote,
                },
              ],
            },
          ],
        },
        {
          patient: {
            firstName: "Marcus",
            lastName: "Bell",
            dob: "1975-09-02",
            mrn: "CP-10078",
            insuranceProvider: "Blue Summit Health",
          },
          cases: [
            {
              requestedService: "Biologic infusion continuation",
              procedureType: "Infusion therapy",
              insurer: "Blue Summit Health",
              orderingProvider: "Dr. Priya Raman",
              status: "denied",
              aiSummary:
                "Continuation request was denied because the packet did not clearly document step-therapy history and recent objective response markers.",
              medicalNecessitySummary:
                "Existing notes support ongoing therapy need, but the payer letter says the submission lacks enough objective support for continuation approval.",
              suggestedDiagnosisCodes: ["K50.90"],
              suggestedProcedureCodes: ["96365"],
              missingInfoItems: [
                {
                  id: "inflammatory-markers",
                  label: "Recent inflammatory markers",
                  description: "Add the latest CRP or ESR results referenced in the GI follow-up.",
                  resolved: false,
                },
              ],
              explanationStaff:
                "This denial is addressable if the updated labs and prior-step therapy history are attached in the appeal packet.",
              explanationDoctor:
                "Please add the latest objective response markers and prior therapy history to strengthen the continuation rationale.",
              denialReason:
                "Payer states the submission did not demonstrate failed conservative or formulary-step options clearly enough for continuation review.",
              denialPlainEnglish:
                "The insurer is saying the file did not show enough proof that standard alternatives were already tried or that the current infusion is still clearly necessary.",
              denialMissingEvidence: [
                "Recent inflammatory marker results",
                "Clear note about prior formulary alternative intolerance",
              ],
              denialRecommendedAttachments: [
                "Updated GI follow-up note",
                "Lab results with recent inflammatory markers",
                "Provider statement summarizing failed alternatives",
              ],
              appealStrategy:
                "Submit a concise appeal with objective response data, prior-step therapy history, and a provider statement tying the continuation request to documented benefit.",
              readinessScore: 42,
              recommendedNextAction:
                "Run denial analysis or generate an appeal draft after attaching the updated support memo.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "infusion-followup.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.infusionNote,
                },
                {
                  kind: "denial_letter",
                  fileName: "payer-denial-letter.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.denialLetter,
                },
                {
                  kind: "other",
                  fileName: "appeal-support-memo.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.appealDraftSupport,
                },
              ],
            },
            {
              requestedService: "Biologic infusion continuation appeal",
              procedureType: "Appeal package",
              insurer: "Blue Summit Health",
              orderingProvider: "Dr. Priya Raman",
              status: "appeal_drafted",
              aiSummary:
                "Appeal package is drafted and waiting for final review before submission.",
              medicalNecessitySummary:
                "The updated packet now references objective response markers, prior-step therapy intolerance, and a direct provider justification.",
              suggestedDiagnosisCodes: ["K50.90"],
              suggestedProcedureCodes: ["96365"],
              missingInfoItems: [],
              explanationStaff:
                "The appeal is assembled with a clear evidence checklist and only needs reviewer approval.",
              explanationDoctor:
                "Review the appeal letter and make any final specialty-specific edits before it goes out.",
              denialReason:
                "Initial continuation request was denied for insufficient documentation.",
              denialPlainEnglish:
                "The payer wanted clearer proof that prior therapies were inadequate and that the requested infusion continues to be necessary.",
              denialMissingEvidence: [],
              denialRecommendedAttachments: [
                "Updated GI follow-up note",
                "Recent CRP lab result",
              ],
              appealStrategy:
                "Lead with objective benefit, then show why formulary alternatives were not adequate.",
              readinessScore: 88,
              recommendedNextAction:
                "Review the appeal draft and mark appealed once the packet is finalized.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "infusion-followup.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.infusionNote,
                },
                {
                  kind: "denial_letter",
                  fileName: "payer-denial-letter.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.denialLetter,
                },
              ],
              appealDraft: {
                draftText:
                  "To the Utilization Review Team,\n\nWe are appealing the denial of biologic infusion continuation for this fictional demo patient. Updated records now include prior-step therapy history, evidence of intolerance to alternatives, and recent objective markers supporting ongoing benefit. Please reconsider authorization based on the attached materials.\n\nSincerely,\nCarePilot Demo Team",
                supportingEvidenceBullets: [
                  "Recent GI follow-up documents clinical stability tied to the requested therapy.",
                  "Updated records summarize prior formulary alternative intolerance.",
                  "Attached lab results provide current objective support.",
                ],
                attachmentChecklist: [
                  "GI follow-up note",
                  "Recent inflammatory marker lab result",
                  "Provider appeal statement",
                ],
              },
            },
          ],
        },
        {
          patient: {
            firstName: "Nina",
            lastName: "Shaw",
            dob: "1991-11-28",
            mrn: "CP-10114",
            insuranceProvider: "Atlas Care",
          },
          cases: [
            {
              requestedService: "Lumbar spine MRI",
              procedureType: "Advanced imaging",
              insurer: "Atlas Care",
              orderingProvider: "Dr. Sonia Patel",
              status: "draft",
              suggestedDiagnosisCodes: [],
              suggestedProcedureCodes: [],
              missingInfoItems: [],
              denialMissingEvidence: [],
              denialRecommendedAttachments: [],
              readinessScore: 10,
              recommendedNextAction: "Upload the clinical note and run AI analysis.",
              documents: [
                {
                  kind: "referral",
                  fileName: "lumbar-referral.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.orthoReferral,
                },
              ],
            },
          ],
        },
        {
          patient: {
            firstName: "Avery",
            lastName: "Marlowe",
            dob: "1988-02-09",
            mrn: "CP-10162",
            insuranceProvider: "Summit Harbor Plan",
          },
          cases: [
            {
              requestedService: "Attended sleep study",
              procedureType: "Diagnostic testing",
              insurer: "Summit Harbor Plan",
              orderingProvider: "Dr. Elina Brooks",
              status: "needs_info",
              aiSummary:
                "The sleep study request is plausible for review, but the packet still needs a clearer explanation of why home testing was inconclusive.",
              medicalNecessitySummary:
                "Current records document persistent fatigue and an inconclusive home study, but the submission would be stronger with a short note linking those facts to the request for attended testing.",
              suggestedDiagnosisCodes: ["G47.30", "R53.83"],
              suggestedProcedureCodes: ["95810"],
              missingInfoItems: [
                {
                  id: "home-study-rationale",
                  label: "Why home testing was insufficient",
                  description: "Add a concise note explaining why the prior home sleep study did not answer the clinical question.",
                  resolved: false,
                },
              ],
              explanationStaff:
                "The case likely needs one more short supporting note before it is ready for reviewer handoff.",
              explanationDoctor:
                "Please document why the prior home study was inconclusive and why attended testing is now requested.",
              denialMissingEvidence: [],
              denialRecommendedAttachments: [],
              readinessScore: 63,
              recommendedNextAction:
                "Capture the home-study rationale and rerun analysis before submission.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "sleep-medicine-intake.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.sleepStudyNote,
                },
              ],
            },
            {
              requestedService: "Laparoscopic hernia repair",
              procedureType: "Surgical authorization",
              insurer: "Summit Harbor Plan",
              orderingProvider: "Dr. Mira Osei",
              status: "submitted",
              aiSummary:
                "The surgical authorization packet was submitted with imaging summary, surgeon recommendation, and symptom progression already attached.",
              medicalNecessitySummary:
                "Records describe increasing symptoms and completed pre-op evaluation, and the packet appears sufficient for payer review at this stage.",
              suggestedDiagnosisCodes: ["K40.90"],
              suggestedProcedureCodes: ["49650"],
              missingInfoItems: [],
              explanationStaff:
                "This case is in monitoring mode while the payer reviews the already-submitted packet.",
              explanationDoctor:
                "No immediate documentation changes are requested while the case is pending payer review.",
              denialMissingEvidence: [],
              denialRecommendedAttachments: [],
              readinessScore: 94,
              recommendedNextAction:
                "Monitor the submitted case and upload any payer correspondence if it arrives.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "general-surgery-office-note.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.surgeryNote,
                },
              ],
            },
          ],
        },
        {
          patient: {
            firstName: "Rowan",
            lastName: "Vale",
            dob: "1979-07-15",
            mrn: "CP-10203",
            insuranceProvider: "Northline Choice",
          },
          cases: [
            {
              requestedService: "Maintenance infusion continuation appeal",
              procedureType: "Appeal follow-up",
              insurer: "Northline Choice",
              orderingProvider: "Dr. Harlan Pike",
              status: "appealed",
              aiSummary:
                "The appeal packet has been sent with updated support materials and is currently awaiting payer response.",
              medicalNecessitySummary:
                "The revised packet now includes utilization notes and response markers that directly address the earlier denial themes.",
              suggestedDiagnosisCodes: ["C80.1"],
              suggestedProcedureCodes: ["96413"],
              missingInfoItems: [],
              explanationStaff:
                "No additional action is needed unless the payer requests more material or issues a determination.",
              explanationDoctor:
                "The appeal is already in flight. Review only if the payer asks for supplemental documentation.",
              denialReason:
                "Initial continuation review cited insufficient demonstration of ongoing benefit in the prior packet.",
              denialPlainEnglish:
                "The payer wanted clearer proof that the ongoing infusion continues to be appropriate and supported by the latest records.",
              denialMissingEvidence: [],
              denialRecommendedAttachments: ["Updated utilization note", "Recent response marker summary"],
              appealStrategy:
                "Wait for the post-appeal determination while keeping updated clinical notes ready for follow-up.",
              readinessScore: 89,
              recommendedNextAction:
                "Track the appeal outcome and mark resolved when the decision is received.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "oncology-treatment-continuation.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.oncologyNote,
                },
                {
                  kind: "denial_letter",
                  fileName: "appeal-reference-denial.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.denialLetter,
                },
              ],
            },
            {
              requestedService: "Post-therapy rehabilitation extension",
              procedureType: "Resolved authorization",
              insurer: "Northline Choice",
              orderingProvider: "Dr. Lena Mercer",
              status: "resolved",
              aiSummary:
                "This fictional rehab authorization was completed and closed after symptoms improved and no further extension was needed.",
              medicalNecessitySummary:
                "The case no longer needs prior-auth activity because the care team documented improvement and closed the request.",
              suggestedDiagnosisCodes: ["M54.50"],
              suggestedProcedureCodes: ["97110"],
              missingInfoItems: [],
              explanationStaff:
                "The case is complete and only retained as a resolved workflow example.",
              explanationDoctor:
                "No follow-up documentation is needed for this closed case.",
              denialMissingEvidence: [],
              denialRecommendedAttachments: [],
              readinessScore: 100,
              recommendedNextAction:
                "Keep the case closed unless a new authorization need emerges.",
              documents: [
                {
                  kind: "clinical_note",
                  fileName: "rehab-progress-update.txt",
                  mimeType: "text/plain",
                  storageId: fileMap.rehabNote,
                },
              ],
            },
          ],
        },
      ],
    });

    return { created: true, message: "Demo data created." };
  },
});
