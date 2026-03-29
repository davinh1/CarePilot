"use client";

import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function InlineBanner({
  tone = "error",
  title,
  message,
  actionLabel,
  onAction,
  onDismiss,
}: {
  tone?: "error" | "success";
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}) {
  const toneClasses =
    tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : "border-rose-200 bg-rose-50 text-rose-900";

  const Icon = tone === "success" ? CheckCircle2 : AlertTriangle;

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 rounded-[24px] border px-4 py-4",
        toneClasses,
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-sm leading-6 opacity-90">{message}</p>
          {actionLabel && onAction ? (
            <button
              type="button"
              className="mt-3 rounded-2xl border border-current/20 px-3 py-2 text-sm font-semibold transition hover:bg-white/50"
              onClick={onAction}
            >
              {actionLabel}
            </button>
          ) : null}
        </div>
      </div>
      {onDismiss ? (
        <button type="button" className="ghost-btn !px-1 !py-1" onClick={onDismiss}>
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}
