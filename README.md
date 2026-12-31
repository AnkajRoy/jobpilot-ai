# JobPilot AI

**AI Job Hunting & Sequential Application Web App** built with Next.js (App Router, TypeScript), Tailwind CSS, Prisma ORM (PostgreSQL / SQLite), Google Gemini API (`@google/genai`), and an optional human-in-the-loop Playwright companion worker.

- **Live App (Google Cloud Run):** https://jobpilot-ai-27247012938.asia-east1.run.app
- **GitHub Repository:** https://github.com/AnkajRoy/jobpilot-ai

---

## Core Flow

1. **Resume Upload & Deep Analysis (`/resume`)**: Upload PDF/DOCX (up to 5 MB) or paste text. Uses `pdf-parse` / `mammoth` + Gemini 2.5 Flash structured JSON (with multimodal fallback for scanned PDFs) to extract skills, seniority, target roles, ATS score, strengths, and skill gaps. Auto-fills candidate profile preferences.
2. **Multi-Source Live Job Discovery (`/jobs`)**: Queries **Gemini Google Search Grounding** (LinkedIn, Greenhouse, Lever, Ashby, Naukri, Indeed, Wellfound, company career pages) plus free public adapters (**Remotive**, **Arbeitnow**, optional **Adzuna**). Deduplicates, strips tracking params, scores every role (0–100%), and surfaces clickable **Direct Apply Links**.
3. **Review & Approve First (`/jobs`)**: Filter by source, match %, work mode, and keyword. Select individual jobs or click **Approve All ≥ 75%** before anything runs.
4. **One-by-One Sequential Apply (`/apply`)**:
   - Generates tailored cover letter, short recruiter DM, and 3 ATS screening Q&A answers per job.
   - **Mobile / Protected Platforms**: Fast **One-Tap Guided Apply** card with direct link, 1-tap copy-all / per-field buttons, and single-tap status actions (`Applied`, `Manual`, `Skip`, `Failed`).
   - **Desktop ATS Forms (Optional)**: Local `/worker` Playwright runner opens visible Chromium (`headless: false`), pre-fills standard Greenhouse/Lever/Ashby inputs, uploads resume, and **pauses for user confirmation**.
5. **Applied Tracker & Export (`/dashboard`, `/applications`)**: Exact KPI counts, searchable/filterable company-by-company history, cover letter snapshot modal, and one-click **CSV / JSON export**.

---

## Architecture

```mermaid
flowchart LR
  User["Desktop / Mobile Browser (PWA)"] --> Next["Next.js App Router (UI + API)"]
  Next --> Auth["Session Auth (HMAC Cookie + bcrypt)"]
  Next --> Parser["Resume Parser (pdf-parse / mammoth)"]
  Next --> Gemini["Gemini 2.5 Flash (@google/genai + Search Grounding)"]
  Next --> Boards["Public Job APIs (Remotive / Arbeitnow / Adzuna)"]
  Next --> DB["Prisma ORM (SQLite dev / PostgreSQL prod)"]
  Worker["Optional Local Playwright Worker (/worker)"] <--> Next
```

---

## Local Setup

```bash
git clone https://github.com/AnkajRoy/jobpilot-ai.git
cd jobpilot-ai
npm install
cp .env.example .env
# Edit .env and add GEMINI_API_KEY + a strong AUTH_SECRET
npx prisma db push
npx prisma generate
npm run db:seed   # optional demo account: demo@jobpilot.ai / DemoPilot123!
npm run dev
```

Open `http://localhost:3000`. You can also click **Try Instant Guest Demo** on `/login` to explore with clearly labeled sample data immediately.

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Recommended | Google Gemini API key (`@google/genai`). Without it, local heuristic fallback is used transparently. |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash`. |
| `DATABASE_URL` | Yes | SQLite (`file:./dev.db`) for zero-config local dev, or PostgreSQL URL for production. |
| `AUTH_SECRET` | Yes | Random 32-byte hex secret (`openssl rand -hex 32`) for signed HTTP-only session cookies. |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL (e.g., `http://localhost:3000` or your Cloud Run/Vercel HTTPS URL). |
| `SERPAPI_KEY` | Optional | Reserved for optional SerpAPI job search extensions. |
| `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` | Optional | Enables Adzuna API adapter in addition to Remotive & Arbeitnow. |
| `WORKER_API_TOKEN` | Optional | Bearer token to authenticate the local `/worker` Playwright companion runner. |

---

## Switching to PostgreSQL (Production)

```bash
npm run db:use-postgres
export DATABASE_URL="postgresql://user:pass@host:5432/jobpilot?sslmode=require"
npx prisma migrate deploy
npx prisma generate
```

---

## Optional Local Playwright Apply Worker

```bash
cd worker
npm install
npx playwright install chromium

JOBPILOT_APP_URL="http://localhost:3000" \
WORKER_API_TOKEN="your-matching-token" \
RESUME_FILE_PATH="/path/to/resume.pdf" \
npm start
```

See [worker/README.md](worker/README.md) for details.

---

## Deployment

### Google Cloud Run (Docker Standalone)
```bash
gcloud run deploy jobpilot-ai \
  --source . \
  --region us-east1 \
  --allow-unauthenticated \
  --set-env-vars "GEMINI_MODEL=gemini-2.5-flash,DATABASE_URL=...,AUTH_SECRET=...,GEMINI_API_KEY=..."
```

### Vercel + Managed PostgreSQL
1. Import `AnkajRoy/jobpilot-ai` into Vercel (uses included `vercel.json`).
2. Add `DATABASE_URL` (Postgres), `AUTH_SECRET`, `GEMINI_API_KEY`, and `NEXT_PUBLIC_APP_URL`.
3. Run `npx prisma db push` or `prisma migrate deploy` against your production DB.

---

## Responsible Usage & ToS Note

JobPilot AI is strictly **human-in-the-loop**:
- It **never** bypasses CAPTCHAs, 2FA, login walls, or anti-bot protections.
- Protected platforms (`LinkedIn`, `Indeed`, `Naukri`, `Glassdoor`) are automatically routed to **One-Tap Guided Manual Apply** so you stay compliant with platform Terms of Service.
- Every Playwright-assisted form pauses before submission for your explicit review and confirmation.
