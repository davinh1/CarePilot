"use client";

import { useMemo, useState } from "react";
import { type MissingInfoItem } from "@/lib/schemas";

export default function InterviewForm({
  items,
  onSubmit,
  loading,
}: {
  items: MissingInfoItem[];
  onSubmit: (answers: Array<{ itemId: string; answer: string }>) => Promise<void>;
  loading?: boolean;
}) {
  const openItems = useMemo(() => items.filter((item) => !item.resolved), [items]);
  const [answers, setAnswers] = useState<Record<string, string>>(
    Object.fromEntries(items.map((item) => [item.id, item.answer ?? ""])),
  );
  const [formError, setFormError] = useState<string | null>(null);

  if (openItems.length === 0) {
    return (
      <div className="rounded-[22px] bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
        Nothing is blocking the case right now. You can mark it ready for review.
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const nextAnswers = openItems
          .map((item) => ({
            itemId: item.id,
            answer: answers[item.id]?.trim() ?? "",
          }))
          .filter((item) => item.answer.length > 0);

        if (nextAnswers.length === 0) {
          setFormError("Add at least one answer before saving the interview.");
          return;
        }

        setFormError(null);
        await onSubmit(nextAnswers);
      }}
    >
      {openItems.map((item) => (
        <label key={item.id} className="block">
          <span className="label-copy">{item.label}</span>
          <p className="mb-2 text-sm leading-6 text-[color:var(--muted)]">{item.description}</p>
          <textarea
            className="textarea-field"
            value={answers[item.id] ?? ""}
            onChange={(event) =>
              setAnswers((current) => ({ ...current, [item.id]: event.target.value }))
            }
            placeholder="Enter the follow-up answer or missing detail"
          />
        </label>
      ))}

      {formError ? (
        <div className="rounded-[22px] border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
          {formError}
        </div>
      ) : null}

      <button type="submit" className="primary-btn" disabled={loading}>
        {loading ? "Saving answers..." : "Save interview answers"}
      </button>
    </form>
  );
}
