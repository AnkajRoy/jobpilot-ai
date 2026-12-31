export interface LaunchConfig {
  active: boolean;
  configured: boolean;
  endsAtIso: string;
  endsAtLabel: string;
  limits: {
    maxApplications: number;
    maxResumes: number;
    maxJobSearches: number;
    maxTailoredKits: number;
  };
  bannerText: string;
  pricingHighlight: string;
  applicationLimitMessage: string;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.floor(n);
}

export function getLaunchConfig(nowMs = Date.now()): LaunchConfig {
  const configured = process.env.LAUNCH_FREE_MODE?.trim().toLowerCase() === "true";
  const endsAtIso =
    process.env.LAUNCH_FREE_ENDS_AT?.trim() || "2027-01-07T23:59:59+05:30";
  const endsAtMs = Date.parse(endsAtIso);
  const notExpired = Number.isNaN(endsAtMs) ? true : nowMs < endsAtMs;
  const active = configured && notExpired;

  const maxApplications = parsePositiveInt(
    process.env.LAUNCH_MAX_APPLICATIONS_PER_USER,
    10
  );
  const maxResumes = parsePositiveInt(
    process.env.LAUNCH_MAX_RESUMES_PER_USER,
    2
  );
  const maxJobSearches = parsePositiveInt(
    process.env.LAUNCH_MAX_JOB_SEARCHES_PER_USER,
    3
  );
  const maxTailoredKits = parsePositiveInt(
    process.env.LAUNCH_MAX_TAILORED_KITS_PER_USER,
    10
  );

  const endsAtLabel = Number.isNaN(endsAtMs)
    ? "Jan 7, 2027"
    : new Date(endsAtMs).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      });

  return {
    active,
    configured,
    endsAtIso,
    endsAtLabel,
    limits: {
      maxApplications,
      maxResumes,
      maxJobSearches,
      maxTailoredKits,
    },
    bannerText: `7-Day Free Launch: Try JobPilot AI by ScriptWise (@stackbyankaj) — up to ${maxApplications} free AI-assisted applications until ${endsAtLabel}`,
    pricingHighlight: `Free Launch: ${maxApplications} AI Applications Included — Ends ${endsAtLabel}`,
    applicationLimitMessage: `You've reached your ${maxApplications} free launch applications! Upgrade to Pro to unlock more, or come back after ${endsAtLabel}.`,
  };
}
