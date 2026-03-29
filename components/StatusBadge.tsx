import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  FileWarning,
  Send,
  ShieldCheck,
} from "lucide-react";
import { CASE_STATUS_LABELS, type CaseStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<CaseStatus, { badge: string; dot: string; icon: typeof Clock3 }> = {
  draft: {
    badge: "border-slate-200 bg-slate-50 text-slate-700",
    dot: "bg-slate-400",
    icon: Clock3,
  },
  needs_info: {
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
    icon: AlertCircle,
  },
  ready_for_review: {
    badge: "border-cyan-200 bg-cyan-50 text-cyan-800",
    dot: "bg-cyan-500",
    icon: ClipboardCheck,
  },
  submitted: {
    badge: "border-blue-200 bg-blue-50 text-blue-800",
    dot: "bg-blue-500",
    icon: Send,
  },
  denied: {
    badge: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
    icon: FileWarning,
  },
  appeal_drafted: {
    badge: "border-violet-200 bg-violet-50 text-violet-800",
    dot: "bg-violet-500",
    icon: FileCheck2,
  },
  appealed: {
    badge: "border-indigo-200 bg-indigo-50 text-indigo-800",
    dot: "bg-indigo-500",
    icon: ShieldCheck,
  },
  resolved: {
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
    icon: CheckCircle2,
  },
};

export default function StatusBadge({ status }: { status: CaseStatus }) {
  const Icon = STATUS_STYLES[status].icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]",
        STATUS_STYLES[status].badge,
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", STATUS_STYLES[status].dot)} />
      <Icon className="h-3.5 w-3.5" />
      {CASE_STATUS_LABELS[status]}
    </span>
  );
}
