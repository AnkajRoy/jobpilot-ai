# JobPilot AI — Local Playwright Companion Worker

Human-in-the-loop Playwright helper that opens approved ATS job forms (Greenhouse, Lever, Ashby, and standard company career forms) in a visible Chromium window (`headless: false`), pre-fills known fields from your JobPilot profile, and **pauses for your review and final click** before submitting.

## Safety & Compliance
- **Never** bypasses CAPTCHAs, 2FA, login walls, or anti-bot challenges.
- Automatically flags protected platforms (`LinkedIn`, `Indeed`, `Naukri`, `Glassdoor`) as `MANUAL_REQUIRED` so you apply via the web app's **One-Tap Guided Apply** card.
- Always asks you to confirm each application status before moving to the next job.

## Setup & Run

```bash
cd worker
npm install
npx playwright install chromium

JOBPILOT_APP_URL="http://localhost:3000" \
WORKER_API_TOKEN="your-matching-token" \
RESUME_FILE_PATH="/path/to/your_resume.pdf" \
npm start
```

Optional: pass `JOBPILOT_USER_ID="<your-user-id>"` when targeting a multi-user production instance.
