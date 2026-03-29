"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { DOCUMENT_KIND_LABELS, type DocumentKind } from "@/lib/domain";
import { createCaseSchema } from "@/lib/schemas";
import { uploadFileToConvexStorage } from "@/lib/uploads";
import FileUploadDropzone from "@/components/FileUploadDropzone";
import SectionHeader from "@/components/SectionHeader";
import SummaryCard from "@/components/SummaryCard";

type PendingUpload = {
  id: string;
  file: File;
  kind: DocumentKind;
};

const defaultForm = {
  patient: {
    firstName: "",
    lastName: "",
    dob: "",
    mrn: "",
    insuranceProvider: "",
  },
  case: {
    requestedService: "",
    procedureType: "",
    insurer: "",
    orderingProvider: "",
  },
};

export default function NewCaseScreen() {
  const router = useRouter();
  const createCase = useMutation(api.cases.createCase);
  const generateUploadUrl = useMutation(api.cases.generateUploadUrl);
  const saveDocument = useMutation(api.cases.saveDocument);
  const [form, setForm] = useState(defaultForm);
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = useMemo(
    () =>
      Object.values(form.patient).every(Boolean) &&
      Object.values(form.case).every(Boolean) &&
      !submitting,
    [form, submitting],
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="New case"
        title="Create Prior-Auth Case"
        subtitle="Capture patient details, requested service, and supporting files, then jump directly into the case workspace."
      />

      <form
        className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]"
        onSubmit={async (event) => {
          event.preventDefault();
          setSubmitting(true);

          try {
            const parsed = createCaseSchema.parse({
              patient: form.patient,
              case: {
                ...form.case,
                insurer: form.case.insurer || form.patient.insuranceProvider,
              },
            });

            const result = await createCase({
              patient: parsed.patient,
              caseInput: parsed.case,
            });

            for (const upload of uploads) {
              const uploadUrl = await generateUploadUrl({});
              const storageId = await uploadFileToConvexStorage(uploadUrl, upload.file);

              await saveDocument({
                caseId: result.caseId,
                patientId: result.patientId,
                kind: upload.kind,
                storageId: storageId as never,
                fileName: upload.file.name,
                mimeType: upload.file.type || "application/octet-stream",
              });
            }

            toast.success("Case created.");
            router.push(`/cases/${result.caseId}`);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to create case.");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <SummaryCard title="Patient and request" subtitle="All v1 cases are unauthenticated demo records, so keep the data fictional.">
          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="label-copy">First name</span>
              <input
                className="input-field"
                value={form.patient.firstName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    patient: { ...current.patient, firstName: event.target.value },
                  }))
                }
              />
            </label>
            <label>
              <span className="label-copy">Last name</span>
              <input
                className="input-field"
                value={form.patient.lastName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    patient: { ...current.patient, lastName: event.target.value },
                  }))
                }
              />
            </label>
            <label>
              <span className="label-copy">Date of birth</span>
              <input
                className="input-field"
                type="date"
                value={form.patient.dob}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    patient: { ...current.patient, dob: event.target.value },
                  }))
                }
              />
            </label>
            <label>
              <span className="label-copy">MRN</span>
              <input
                className="input-field"
                value={form.patient.mrn}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    patient: { ...current.patient, mrn: event.target.value },
                  }))
                }
              />
            </label>
            <label className="md:col-span-2">
              <span className="label-copy">Insurance provider</span>
              <input
                className="input-field"
                value={form.patient.insuranceProvider}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    patient: { ...current.patient, insuranceProvider: event.target.value },
                    case: { ...current.case, insurer: event.target.value },
                  }))
                }
              />
            </label>
            <label className="md:col-span-2">
              <span className="label-copy">Requested service</span>
              <input
                className="input-field"
                value={form.case.requestedService}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    case: { ...current.case, requestedService: event.target.value },
                  }))
                }
                placeholder="MRI knee without contrast"
              />
            </label>
            <label>
              <span className="label-copy">Procedure type</span>
              <input
                className="input-field"
                value={form.case.procedureType}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    case: { ...current.case, procedureType: event.target.value },
                  }))
                }
                placeholder="Advanced imaging"
              />
            </label>
            <label>
              <span className="label-copy">Ordering provider</span>
              <input
                className="input-field"
                value={form.case.orderingProvider}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    case: { ...current.case, orderingProvider: event.target.value },
                  }))
                }
                placeholder="Dr. Maya Chen"
              />
            </label>
          </div>
        </SummaryCard>

        <div className="space-y-6">
          <SummaryCard title="Supporting documents" subtitle="Upload PDFs or text files. Document kind can be adjusted per file before the case is created.">
            <FileUploadDropzone
              title="Add supporting files"
              description="Use clinical notes, referrals, imaging summaries, labs, or general admin attachments."
              disabled={submitting}
              onFilesSelected={(files) =>
                setUploads((current) => [
                  ...current,
                  ...files.map((file) => ({
                    id: crypto.randomUUID(),
                    file,
                    kind: "clinical_note" as DocumentKind,
                  })),
                ])
              }
            />

            {uploads.length > 0 ? (
              <div className="mt-5 space-y-3">
                {uploads.map((upload) => (
                  <div
                    key={upload.id}
                    className="flex flex-col gap-3 rounded-[22px] border border-[color:var(--line)] bg-white/75 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {upload.file.name}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--muted)]">
                        {(upload.file.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <select
                        className="input-field min-w-[170px] py-2"
                        value={upload.kind}
                        onChange={(event) =>
                          setUploads((current) =>
                            current.map((item) =>
                              item.id === upload.id
                                ? { ...item, kind: event.target.value as DocumentKind }
                                : item,
                            ),
                          )
                        }
                      >
                        {Object.entries(DOCUMENT_KIND_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="ghost-btn"
                        onClick={() =>
                          setUploads((current) => current.filter((item) => item.id !== upload.id))
                        }
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </SummaryCard>

          <SummaryCard title="Create and continue" subtitle="After save, the app takes you straight to the case detail page so AI analysis can run immediately.">
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="primary-btn" disabled={!canSubmit}>
                {submitting ? "Creating case..." : "Create case"}
              </button>
              <Link href="/cases" className="secondary-btn">
                Cancel
              </Link>
            </div>
          </SummaryCard>
        </div>
      </form>
    </div>
  );
}
