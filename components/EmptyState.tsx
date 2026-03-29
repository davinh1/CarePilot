import type { ReactNode } from "react";

export default function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="muted-card px-6 py-10 text-center">
      <h3 className="text-xl font-semibold text-[color:var(--foreground)]">{title}</h3>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[color:var(--muted)]">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
