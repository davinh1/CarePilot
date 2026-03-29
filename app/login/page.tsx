import { getDemoAuthConfig, normalizeRedirectTarget } from "@/lib/demoAuth";

function getMessage(error?: string, loggedOut?: string) {
  if (error === "invalid_credentials") {
    return "The email or password did not match the demo account.";
  }

  if (loggedOut === "1") {
    return "You have been signed out.";
  }

  return null;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const config = getDemoAuthConfig();
  const message = getMessage(
    typeof params.error === "string" ? params.error : undefined,
    typeof params.logged_out === "string" ? params.logged_out : undefined,
  );
  const next = normalizeRedirectTarget(
    typeof params.next === "string" ? params.next : "/",
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-4 py-10 lg:px-6">
      <div className="grid w-full gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="surface-card overflow-hidden p-8 lg:p-10">
          <p className="label-copy">CarePilot access</p>
          <h1 className="serif-display text-5xl leading-none text-[color:var(--foreground)]">
            Demo login
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-[color:var(--muted)]">
            Sign in to the prior-auth workspace, review seeded fictional cases,
            and run the Gemini-backed admin workflows without exposing any
            client-side secrets.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="muted-card px-5 py-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Demo email
              </p>
              <p className="mt-3 text-base font-semibold text-[color:var(--foreground)]">
                {config.email}
              </p>
            </div>
            <div className="muted-card px-5 py-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Demo password
              </p>
              <p className="mt-3 text-base font-semibold text-[color:var(--foreground)]">
                {config.password}
              </p>
            </div>
          </div>
        </section>

        <section className="surface-card p-8 lg:p-10">
          <p className="label-copy">Sign in</p>
          <h2 className="text-2xl font-semibold text-[color:var(--foreground)]">
            Open the case workspace
          </h2>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            This is a small demo-safe login layer for hackathon walkthroughs.
            Sessions persist in an HTTP-only cookie until you log out or the
            session expires.
          </p>

          {message ? (
            <div className="mt-6 rounded-[22px] border border-[color:var(--line)] bg-white/80 px-4 py-4 text-sm text-[color:var(--foreground)]">
              {message}
            </div>
          ) : null}

          <form action="/api/auth/login" method="post" className="mt-6 space-y-4">
            <input type="hidden" name="next" value={next} />
            <label className="block">
              <span className="label-copy">Email</span>
              <input
                className="input-field"
                type="email"
                name="email"
                defaultValue={config.email}
                autoComplete="username"
                required
              />
            </label>
            <label className="block">
              <span className="label-copy">Password</span>
              <input
                className="input-field"
                type="password"
                name="password"
                defaultValue={config.password}
                autoComplete="current-password"
                required
              />
            </label>

            <button type="submit" className="primary-btn w-full">
              Sign in
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
