import Link from "next/link";

export default function AppealDraftViewer({
  draft,
  printHref,
}: {
  draft: {
    draftText: string;
    supportingEvidenceBullets: string[];
    attachmentChecklist: string[];
  };
  printHref?: string;
}) {
  return (
    <div className="space-y-5">
      {printHref ? (
        <div className="flex justify-end">
          <Link href={printHref} className="secondary-btn">
            Printable view
          </Link>
        </div>
      ) : null}
      <div className="rounded-[24px] bg-slate-950 px-5 py-5 text-sm leading-7 text-slate-100">
        <pre className="whitespace-pre-wrap font-sans">{draft.draftText}</pre>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="muted-card px-4 py-4">
          <p className="text-sm font-semibold text-[color:var(--foreground)]">Evidence bullets</p>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
            {draft.supportingEvidenceBullets.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </div>
        <div className="muted-card px-4 py-4">
          <p className="text-sm font-semibold text-[color:var(--foreground)]">
            Attachment checklist
          </p>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
            {draft.attachmentChecklist.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
