import crypto from "crypto";
import { db } from "./db";
import { normalizePlanTier } from "./plans";

export type DriveEventType =
  | "SIGNUP"
  | "LOGIN"
  | "LOGOUT"
  | "FORCE_LOGOUT"
  | "RESUME_ANALYZED"
  | "JOB_SEARCH"
  | "APPLIED_JOB"
  | "LIMIT_HIT"
  | "PAYMENT_SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "BLOCKED"
  | "UNBLOCKED"
  | "FEEDBACK";

export interface DriveLoggerConfig {
  configured: boolean;
  sheetId: string;
  serviceAccountEmail: string;
}

const TAB_SUMMARY = "Summary";
const TAB_USERS = "Users";
const TAB_ACTIVITY = "Activity_Log";

const USERS_HEADERS = [
  "User ID",
  "Name",
  "Email",
  "Mobile No",
  "Type (New / Returning)",
  "Source (ig/yt/direct)",
  "Plan",
  "Signup Date",
  "Last Login",
  "Login Count",
  "Resumes Used",
  "Job Searches",
  "Apps Used (of 10)",
  "Status",
];

const ACTIVITY_HEADERS = [
  "Timestamp (IST)",
  "Event",
  "Email",
  "Mobile No",
  "Details",
];

export function getDriveLoggerConfig(): DriveLoggerConfig {
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim() || "";
  const serviceAccountEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || "";
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim() || "";
  return {
    configured: Boolean(sheetId && serviceAccountEmail && rawKey),
    sheetId,
    serviceAccountEmail,
  };
}

let cachedToken: { token: string; expiresAtMs: number; email: string } | null = null;
let sheetInitializedForId: string | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getAccessToken(): Promise<{ token: string; sheetId: string } | null> {
  const cfg = getDriveLoggerConfig();
  if (!cfg.configured) return null;

  if (
    cachedToken &&
    cachedToken.email === cfg.serviceAccountEmail &&
    cachedToken.expiresAtMs > Date.now() + 60_000
  ) {
    return { token: cachedToken.token, sheetId: cfg.sheetId };
  }

  const privateKey = process.env
    .GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY!.trim()
    .replace(/\\n/g, "\n");
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: cfg.serviceAccountEmail,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );
  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${signingInput}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google OAuth token exchange failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    token: data.access_token,
    email: cfg.serviceAccountEmail,
    expiresAtMs: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return { token: data.access_token, sheetId: cfg.sheetId };
}

async function sheetsFetch(
  token: string,
  sheetId: string,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}${path}`,
    {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    }
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Sheets API error (${res.status}): ${txt.slice(0, 220)}`);
  }
  return res;
}

function formatIST(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function formatISTDateOnly(date: Date | null | undefined): string {
  if (!date) return "";
  return date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

async function ensureTabsAndHeaders(token: string, sheetId: string) {
  if (sheetInitializedForId === sheetId) return;

  const metaRes = await sheetsFetch(token, sheetId, "?fields=sheets.properties.title");
  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const existingTitles = new Set(
    (meta.sheets ?? []).map((s) => s.properties?.title ?? "")
  );

  const requests: Array<Record<string, unknown>> = [];
  for (const title of [TAB_SUMMARY, TAB_USERS, TAB_ACTIVITY]) {
    if (!existingTitles.has(title)) {
      requests.push({ addSheet: { properties: { title } } });
    }
  }
  if (requests.length > 0) {
    await sheetsFetch(token, sheetId, ":batchUpdate", {
      method: "POST",
      body: JSON.stringify({ requests }),
    });
  }

  await sheetsFetch(token, sheetId, "/values:batchUpdate", {
    method: "POST",
    body: JSON.stringify({
      valueInputOption: "USER_ENTERED",
      data: [
        { range: `${TAB_USERS}!A1:N1`, values: [USERS_HEADERS] },
        { range: `${TAB_ACTIVITY}!A1:E1`, values: [ACTIVITY_HEADERS] },
        {
          range: `${TAB_SUMMARY}!A1:B9`,
          values: [
            ["JobPilot AI by ScriptWise (@stackbyankaj) — Live KPIs", "Value"],
            ["Total Users", `=COUNTA(${TAB_USERS}!A2:A)`],
            ["New Users Today", `=COUNTIF(${TAB_USERS}!H2:H, TEXT(TODAY(), "dd/mm/yyyy"))`],
            ["Returning Users", `=COUNTIF(${TAB_USERS}!E2:E, "Returning")`],
            ["Total Resumes Analyzed", `=SUM(${TAB_USERS}!K2:K)`],
            ["Total Job Searches", `=SUM(${TAB_USERS}!L2:L)`],
            ["Total Applications Used", `=SUM(${TAB_USERS}!M2:M)`],
            ["Paid Subscribers (Pro / Career Max)", `=COUNTIF(${TAB_USERS}!G2:G, "PRO")+COUNTIF(${TAB_USERS}!G2:G, "CAREER_MAX")`],
            ["Last Synced (IST)", formatIST(new Date())],
          ],
        },
      ],
    }),
  });

  sheetInitializedForId = sheetId;
}

async function buildUserSheetRow(userId: string): Promise<Array<string | number> | null> {
  const [user, resumesCount, searchesCount, appsCount, counterAgg] = await Promise.all([
    db.user.findUnique({ where: { id: userId } }),
    db.resume.count({ where: { userId } }),
    db.jobSearchRun.count({ where: { userId } }),
    db.application.count({ where: { userId } }),
    db.usageCounter.aggregate({
      where: { userId },
      _sum: { resumesAnalyzed: true, jobSearchesRun: true },
    }),
  ]);
  if (!user || user.isGuest) return null;

  const resumesUsed = Math.max(resumesCount, counterAgg._sum.resumesAnalyzed ?? 0);
  const searchesUsed = Math.max(searchesCount, counterAgg._sum.jobSearchesRun ?? 0);
  const tier = normalizePlanTier(user.planTier);
  const status =
    tier === "FREE" && appsCount >= 10
      ? "Launch Limit Hit"
      : user.planExpiresAt && user.planExpiresAt.getTime() < Date.now()
        ? "Expired"
        : "Active";

  return [
    user.id,
    user.name,
    user.email,
    user.phone ?? "",
    user.isReturningUser || user.loginCount > 1 ? "Returning" : "New",
    user.signupSource || "direct",
    tier,
    formatISTDateOnly(user.createdAt),
    formatIST(user.lastLoginAt ?? user.createdAt),
    user.loginCount,
    resumesUsed,
    searchesUsed,
    appsCount,
    status,
  ];
}

export async function upsertUserRowInSheet(userId: string): Promise<boolean> {
  const conn = await getAccessToken();
  if (!conn) {
    console.warn("[drive-logger] Google Sheets env vars missing; skipping user upsert.");
    return false;
  }

  const row = await buildUserSheetRow(userId);
  if (!row) return false;

  await ensureTabsAndHeaders(conn.token, conn.sheetId);

  const colRes = await sheetsFetch(
    conn.token,
    conn.sheetId,
    `/values/${encodeURIComponent(`${TAB_USERS}!A2:C`)}`
  );
  const colData = (await colRes.json()) as { values?: string[][] };
  const rows = colData.values ?? [];
  const matchIdx = rows.findIndex(
    (r) =>
      String(r[0] ?? "") === String(row[0]) ||
      String(r[2] ?? "").toLowerCase() === String(row[2]).toLowerCase()
  );

  if (matchIdx >= 0) {
    const rowNumber = matchIdx + 2;
    await sheetsFetch(
      conn.token,
      conn.sheetId,
      `/values/${encodeURIComponent(`${TAB_USERS}!A${rowNumber}:N${rowNumber}`)}?valueInputOption=USER_ENTERED`,
      { method: "PUT", body: JSON.stringify({ values: [row] }) }
    );
  } else {
    await sheetsFetch(
      conn.token,
      conn.sheetId,
      `/values/${encodeURIComponent(`${TAB_USERS}!A:N`)}:append?valueInputOption=USER_ENTERED`,
      { method: "POST", body: JSON.stringify({ values: [row] }) }
    );
  }

  return true;
}

export async function appendActivityLog(params: {
  event: DriveEventType;
  email: string;
  phone?: string | null;
  details: string;
}): Promise<boolean> {
  const conn = await getAccessToken();
  if (!conn) {
    console.warn(`[drive-logger] Google Sheets env vars missing; skipping event ${params.event}.`);
    return false;
  }

  await ensureTabsAndHeaders(conn.token, conn.sheetId);
  await sheetsFetch(
    conn.token,
    conn.sheetId,
    `/values/${encodeURIComponent(`${TAB_ACTIVITY}!A:E`)}:append?valueInputOption=USER_ENTERED`,
    {
      method: "POST",
      body: JSON.stringify({
        values: [
          [
            formatIST(new Date()),
            params.event,
            params.email,
            params.phone ?? "",
            params.details.slice(0, 400),
          ],
        ],
      }),
    }
  );
  return true;
}

export function logUserEventAsync(params: {
  userId?: string | null;
  event: DriveEventType;
  email: string;
  phone?: string | null;
  details: string;
}) {
  void (async () => {
    try {
      await db.userActivityLog.create({
        data: {
          userId: params.userId ?? null,
          email: params.email,
          event: params.event,
          details: params.details.slice(0, 500),
        },
      });
    } catch (err) {
      console.warn(
        "[activity-log] DB log error:",
        err instanceof Error ? err.message : err
      );
    }

    if (!getDriveLoggerConfig().configured || !params.userId) return;
    try {
      await Promise.all([
        upsertUserRowInSheet(params.userId),
        appendActivityLog({
          event: params.event,
          email: params.email,
          phone: params.phone,
          details: params.details,
        }),
      ]);
    } catch (err) {
      console.warn(
        "[drive-logger] Non-blocking Sheets sync error:",
        err instanceof Error ? err.message : err
      );
    }
  })();
}

export async function syncAllUsersToSheet(): Promise<{
  synced: boolean;
  userCount: number;
  reason?: string;
}> {
  const conn = await getAccessToken();
  if (!conn) {
    return {
      synced: false,
      userCount: 0,
      reason:
        "Google Sheets env vars (GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) are not configured yet.",
    };
  }

  await ensureTabsAndHeaders(conn.token, conn.sheetId);

  const users = await db.user.findMany({
    where: { isGuest: false },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  const allRows: Array<Array<string | number>> = [];
  for (const u of users) {
    const row = await buildUserSheetRow(u.id);
    if (row) allRows.push(row);
  }

  await sheetsFetch(
    conn.token,
    conn.sheetId,
    `/values/${encodeURIComponent(`${TAB_USERS}!A2:N`)}:clear`,
    { method: "POST" }
  );

  if (allRows.length > 0) {
    await sheetsFetch(
      conn.token,
      conn.sheetId,
      `/values/${encodeURIComponent(`${TAB_USERS}!A2:N${allRows.length + 1}`)}?valueInputOption=USER_ENTERED`,
      { method: "PUT", body: JSON.stringify({ values: allRows }) }
    );
  }

  await sheetsFetch(
    conn.token,
    conn.sheetId,
    `/values/${encodeURIComponent(`${TAB_SUMMARY}!B9`)}?valueInputOption=USER_ENTERED`,
    { method: "PUT", body: JSON.stringify({ values: [[formatIST(new Date())]] }) }
  );

  return { synced: true, userCount: allRows.length };
}
