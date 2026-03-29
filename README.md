# CarePilot

CarePilot is a full-stack TypeScript demo app for hospital prior-authorization workflow support.

It is intentionally scoped as a case-management copilot, not an EHR, payer integration, diagnosis engine, or billing system. Each case tracks the work needed to move a prior authorization from intake through missing-information follow-up, denial explanation, and appeal drafting.

## What the app does

- Creates and manages prior-auth cases around a single patient and requested service
- Uploads supporting documents through Convex file storage
- Runs Gemini-powered analysis for:
  - administrative case summarization
  - missing documentation detection
  - plain-English explanation for staff and providers
  - denial explanation
  - appeal draft generation
- Supports a guided missing-info interview flow that updates the case record
- Includes demo seed data for hackathon walkthroughs

## Tech stack

- Next.js App Router + TypeScript
- Convex for database, file storage, queries, mutations, and actions
- Gemini via `@google/genai`
- Tailwind CSS
- Zod for shared validation

## Required environment variables

Frontend:

- `NEXT_PUBLIC_CONVEX_URL`

Convex backend:

- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `GEMINI_FAST_MODEL`

Demo auth:

- `DEMO_AUTH_EMAIL`
- `DEMO_AUTH_PASSWORD`
- `DEMO_AUTH_NAME`
- `DEMO_AUTH_SECRET`

Recommended model defaults:

```bash
GEMINI_MODEL=gemini-2.5-flash
GEMINI_FAST_MODEL=gemini-2.5-flash-lite
```

If the demo auth variables are omitted, CarePilot falls back to:

```bash
DEMO_AUTH_EMAIL=demo@carepilot.app
DEMO_AUTH_PASSWORD=CarePilotDemo!
DEMO_AUTH_NAME="Demo Coordinator"
DEMO_AUTH_SECRET=carepilot-demo-auth-secret-change-me
```

## Run locally

Install dependencies:

```bash
npm install
```

Start Convex codegen and backend sync:

```bash
npx convex dev
```

In a second terminal, start the web app:

```bash
npm run dev
```

Production build check:

```bash
npm run build
```

## Main routes

- `/` dashboard
- `/cases` case list
- `/cases/new` new case form
- `/cases/[id]` case detail page

## Where Convex lives

- Schema: `convex/schema.ts`
- Shared Convex validators: `convex/validators.ts`
- Case queries and mutations: `convex/cases.ts`
- Dashboard query: `convex/dashboard.ts`
- Gemini helper: `convex/gemini.ts`
- Gemini-backed actions: `convex/ai.ts`
- Demo seed action: `convex/seed.ts`
- Demo seed mutation/query helpers: `convex/seedData.ts`

## Where Gemini is called

Gemini is only called from Convex Node actions:

- `convex/ai.ts`
- shared helper in `convex/gemini.ts`

Secrets stay server-side in Convex via `process.env`. The app uses `ai.models.generateContent` with JSON-only responses and validates outputs with Zod before writing results back to Convex.

## Important implementation notes

- Convex remains the only backend and data store
- The app uses a single `ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!)`
- No auth is included in v1
- Route protection uses a small demo-safe login layer in Next.js with an HTTP-only signed cookie
- Documents use Convex storage upload URLs
- The v1 demo supports PDF and text-friendly documents
- AI prompts are administrative only and avoid diagnosis or treatment guidance
- Common case views rely on Convex indexes instead of ad hoc filtering where practical

## Hackathon assumptions

- All data is fictional and demo-safe
- No payer API, EHR, fax, or email integration
- No OCR dependency for v1
- Uploaded PDFs are expected to be demo-friendly
- The missing-info interview is designed for operational follow-up, not medical triage
- Appeal output is draft content for human review, not direct submission
