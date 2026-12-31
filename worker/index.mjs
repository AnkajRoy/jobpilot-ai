import readline from "readline";
import path from "path";
import fs from "fs";
import { chromium } from "playwright";

const APP_URL = (process.env.JOBPILOT_APP_URL || "http://localhost:3000").replace(/\/$/, "");
const WORKER_TOKEN = process.env.WORKER_API_TOKEN || "";
const USER_ID = process.env.JOBPILOT_USER_ID || "";
const RESUME_PATH = process.env.RESUME_FILE_PATH || "";

const PROTECTED_DOMAINS = ["linkedin.com", "indeed.", "naukri.com", "glassdoor."];

function headers() {
  const h = { "Content-Type": "application/json" };
  if (WORKER_TOKEN) h.Authorization = `Bearer ${WORKER_TOKEN}`;
  if (USER_ID) h["x-jobpilot-user-id"] = USER_ID;
  return h;
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans.trim().toLowerCase());
    })
  );
}

async function detectAuthOrCaptcha(page) {
  const text = (await page.locator("body").innerText().catch(() => "")).toLowerCase();
  return /captcha|verify you are human|two-factor|2fa|one-time password|sign in to continue|cloudflare/.test(
    text
  );
}

async function prefillStandardFields(page, profile, coverLetter) {
  const fillFirst = async (selectors, value) => {
    if (!value) return;
    for (const sel of selectors) {
      const loc = page.locator(sel).first();
      if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
        await loc.fill(value).catch(() => {});
        return;
      }
    }
  };

  const [firstName, ...rest] = (profile.fullName || "").split(" ");
  const lastName = rest.join(" ");

  await fillFirst(['input[name*="first_name" i]', 'input[id*="first_name" i]', 'input[autocomplete="given-name"]'], firstName);
  await fillFirst(['input[name*="last_name" i]', 'input[id*="last_name" i]', 'input[autocomplete="family-name"]'], lastName);
  await fillFirst(['input[name="name" i]', 'input[aria-label*="full name" i]'], profile.fullName);
  await fillFirst(['input[type="email"]', 'input[name*="email" i]'], profile.email);
  await fillFirst(['input[type="tel"]', 'input[name*="phone" i]'], profile.phone);
  await fillFirst(['input[name*="linkedin" i]', 'input[aria-label*="linkedin" i]'], profile.linkedinUrl);
  await fillFirst(['input[name*="github" i]', 'input[aria-label*="github" i]'], profile.githubUrl);
  await fillFirst(['input[name*="portfolio" i]', 'input[name*="website" i]'], profile.portfolioUrl);
  await fillFirst(['textarea[name*="cover" i]', 'textarea[id*="cover" i]'], coverLetter);

  if (RESUME_PATH && fs.existsSync(RESUME_PATH)) {
    const fileInput = page.locator('input[type="file"]').first();
    if ((await fileInput.count()) > 0) {
      await fileInput.setInputFiles(path.resolve(RESUME_PATH)).catch(() => {});
      console.log("  Attached resume file:", path.basename(RESUME_PATH));
    }
  }
}

async function run() {
  if (!WORKER_TOKEN) {
    console.error("Set WORKER_API_TOKEN matching your JobPilot AI server environment.");
    process.exit(1);
  }

  const res = await fetch(`${APP_URL}/api/apply/queue/status`, { headers: headers() });
  if (!res.ok) {
    console.error("Failed to fetch queue:", res.status, await res.text());
    process.exit(1);
  }

  const { session, items, profile } = await res.json();
  if (!session || !items?.length) {
    console.log("No active queue items found. Start a queue from the web app first.");
    return;
  }

  const pending = items.filter((item) =>
    ["QUEUED", "IN_PROGRESS"].includes(item.application?.status ?? "QUEUED")
  );
  console.log(`Found ${pending.length} pending job(s) in queue ${session.id}.`);

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  for (let i = 0; i < pending.length; i++) {
    const job = pending[i];
    console.log(`\n[${i + 1}/${pending.length}] ${job.company} — ${job.title}`);
    console.log(`  URL: ${job.applyUrl}`);

    const isProtected = PROTECTED_DOMAINS.some((d) => job.applyUrl.toLowerCase().includes(d));
    if (isProtected) {
      console.log("  Protected platform detected — skipping automated prefill to respect ToS.");
      await fetch(`${APP_URL}/api/apply/queue/action`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          sessionId: session.id,
          jobId: job.id,
          action: "MANUAL_REQUIRED",
          method: "GUIDED_MANUAL",
          notes: "Protected platform — complete via One-Tap Guided Apply in web app.",
        }),
      });
      continue;
    }

    // Ensure tailored kit exists
    let coverLetter = job.application?.tailoredCoverLetter || "";
    if (!coverLetter) {
      const kitRes = await fetch(`${APP_URL}/api/apply/generate-kit`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ jobId: job.id }),
      });
      if (kitRes.ok) {
        const kitData = await kitRes.json();
        coverLetter = kitData.kit?.coverLetter || "";
      }
    }

    await page.goto(job.applyUrl, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});

    if (await detectAuthOrCaptcha(page)) {
      console.log("  Login / 2FA / CAPTCHA detected — pausing for you to handle it manually.");
      await ask("  Press Enter once you finish signing in/verification (or Ctrl+C to stop)... ");
    } else if (profile) {
      await prefillStandardFields(page, profile, coverLetter);
      console.log("  Standard ATS fields pre-filled. Review the form carefully before submitting!");
    }

    const choice = await ask(
      "  Status after your review? [a=Applied, m=Manual Required, s=Skip, f=Failed, q=Quit]: "
    );

    if (choice === "q") break;

    const action =
      choice === "a"
        ? "MARK_APPLIED"
        : choice === "m"
          ? "MANUAL_REQUIRED"
          : choice === "f"
            ? "FAILED"
            : "SKIP";

    await fetch(`${APP_URL}/api/apply/queue/action`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        sessionId: session.id,
        jobId: job.id,
        action,
        method: "PLAYWRIGHT_ASSISTED",
        tailoredCoverLetter: coverLetter,
      }),
    });
    console.log(`  Saved status: ${action}`);
  }

  await browser.close();
  console.log("\nWorker session finished.");
}

run().catch((err) => {
  console.error("Worker error:", err);
  process.exit(1);
});
