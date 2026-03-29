export default function SectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-6">
      {eyebrow ? (
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="serif-display text-4xl leading-none text-[color:var(--foreground)]">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[color:var(--muted)]">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}
