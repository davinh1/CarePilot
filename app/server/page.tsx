import Link from "next/link";

export default function LegacyServerPage() {
  return (
    <main className="surface-card p-8">
      <p className="label-copy">Legacy route</p>
      <h1 className="serif-display text-3xl text-[color:var(--foreground)]">
        Starter route retired
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-[color:var(--muted)]">
        The original Convex starter example was replaced by the CarePilot
        workflow app. Use the main dashboard or cases pages for the hackathon
        demo.
      </p>
      <div className="mt-6">
        <Link href="/" className="primary-btn">
          Return to dashboard
        </Link>
      </div>
    </main>
  );
}
