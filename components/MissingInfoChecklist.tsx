import { AlertCircle, CheckCircle2 } from "lucide-react";
import { type MissingInfoItem } from "@/lib/schemas";

export default function MissingInfoChecklist({ items }: { items: MissingInfoItem[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-[22px] bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
        No blocking documentation gaps are currently open.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div
          key={item.id}
          className="rounded-[22px] border border-[color:var(--line)] bg-white/80 px-4 py-4"
        >
          <div className="flex items-start gap-3">
            {item.resolved ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 text-amber-600" />
            )}
            <div>
              <p className="text-sm font-semibold text-[color:var(--foreground)]">{item.label}</p>
              <p className="mt-1 text-sm leading-6 text-[color:var(--muted)]">
                {item.description}
              </p>
              {item.answer ? (
                <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {item.answer}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
