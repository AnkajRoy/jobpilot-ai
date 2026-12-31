# JobPilot AI by ScriptWise (`@stackbyankaj`)

Commercial, subscription-ready **AI Job Hunting & Sequential Application SaaS** built with Next.js 15, TypeScript, Tailwind CSS, Prisma ORM (SQLite dev / PostgreSQL prod), Google Gemini API (`@google/genai`), Razorpay Billing (UPI/Cards/Netbanking), and an optional human-in-the-loop Playwright desktop apply worker.

- **Live App (Google Cloud Run):** https://jobpilot-ai-27247012938.asia-east1.run.app
- **GitHub Repository:** https://github.com/AnkajRoy/jobpilot-ai
- **Creator Channels:** [YouTube @stackbyankaj](https://www.youtube.com/@stackbyankaj) • [Instagram @stackbyankaj](https://www.instagram.com/stackbyankaj) • [GitHub @AnkajRoy](https://github.com/AnkajRoy)

---

## SaaS Plans & Entitlements (`src/lib/plans.ts`)

| Plan | Monthly | Yearly | Resumes / mo | Discovery Runs / mo | Tailored Kits / mo | Tracked Apps | CSV/JSON Export | Playwright Worker |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Free** | ₹0 | ₹0 | 1 | 2 (10 jobs/run) | 3 | 10 | — | — |
| **Pro** | ₹299 | ₹2,499 | 10 | 25 (Unlimited jobs) | 50 | Unlimited | ✓ | — |
| **Career Max** | ₹699 | ₹5,999 | Unlimited | Unlimited | Unlimited | Unlimited | ✓ | ✓ |

Starter promo codes seeded via `prisma/seed.mjs`: **`SCRIPTWISE20`** (20% off) & **`FIRST50`** (50% off).

---

## Architecture

```mermaid
flowchart LR
  User["Desktop / Mobile Browser (PWA)"] --> Next["Next.js App Router (UI + API)"]
  Next --> Auth["Session Auth (HMAC Cookie + bcrypt + Role)"]
  Next --> Gate["Entitlements & Usage Metering (HTTP 402)"]
  Next --> Rzp["Razorpay Checkout + HMAC Webhooks (or Mock Sandbox)"]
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
npx prisma db push
npx prisma generate
npm run db:seed
npm run dev
```

Demo account: `demo@jobpilot.ai` / `DemoPilot123!` (or click **Try Instant Guest Demo** on `/login`).

---

## Razorpay Go-Live Checklist

1. Create a Razorpay account and enable **UPI / Cards / Netbanking** in the Dashboard.
2. Add your live legal URLs from this app to Razorpay's website verification form:
   - `/privacy`, `/terms`, `/refund-policy`, `/contact`
3. Configure a Webhook pointing to `https://<your-domain>/api/billing/webhook` subscribed to:
   - `payment.captured`, `payment.failed`, `refund.processed`
4. Set these environment variables in production (Cloud Run / Vercel):
   - `BILLING_MODE=razorpay`
   - `RAZORPAY_KEY_ID=rzp_live_...`
   - `RAZORPAY_KEY_SECRET=...`
   - `RAZORPAY_WEBHOOK_SECRET=...`
   - `ADMIN_EMAIL=your-creator-email@example.com`
   - `NEXT_PUBLIC_SUPPORT_EMAIL=support@yourdomain.com`
   - `GEMINI_API_KEY=...`
   - `DATABASE_URL=postgresql://...` (run `npm run db:use-postgres && npx prisma migrate deploy` for permanent multi-user storage)

---

## Optional Local Playwright Worker

See [worker/README.md](worker/README.md). Human-in-the-loop only — never bypasses CAPTCHAs, 2FA, login walls, or platform Terms of Service.
