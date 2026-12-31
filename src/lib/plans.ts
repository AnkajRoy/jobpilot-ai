export type PlanTier = "FREE" | "PRO" | "CAREER_MAX";
export type BillingCycle = "MONTHLY" | "YEARLY";
export type SubscriptionStatus =
  | "ACTIVE"
  | "TRIALING"
  | "PAST_DUE"
  | "CANCELLED"
  | "EXPIRED";

export interface PlanLimits {
  resumesPerMonth: number | null; // null = unlimited
  jobSearchesPerMonth: number | null;
  maxJobsPerRun: number | null;
  tailoredKitsPerMonth: number | null;
  maxApplicationsTracked: number | null;
  canExportData: boolean;
  priorityGemini: boolean;
  playwrightWorkerAccess: boolean;
  prioritySupport: boolean;
}

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  badge?: string;
  highlight?: boolean;
  limits: PlanLimits;
  features: string[];
}

export const PLANS: Record<PlanTier, PlanDefinition> = {
  FREE: {
    tier: "FREE",
    name: "Free",
    tagline: "Explore the full AI job-hunting workflow risk-free.",
    monthlyPriceInr: 0,
    yearlyPriceInr: 0,
    limits: {
      resumesPerMonth: 1,
      jobSearchesPerMonth: 2,
      maxJobsPerRun: 10,
      tailoredKitsPerMonth: 3,
      maxApplicationsTracked: 10,
      canExportData: false,
      priorityGemini: false,
      playwrightWorkerAccess: false,
      prioritySupport: false,
    },
    features: [
      "1 resume analysis / month",
      "2 live job discovery runs / month",
      "Up to 10 matched jobs per run",
      "3 tailored cover letters & Q&A kits / month",
      "Up to 10 tracked applications",
      "One-Tap Guided Apply on mobile & desktop",
    ],
  },
  PRO: {
    tier: "PRO",
    name: "Pro",
    tagline: "For active developers applying weekly and landing interviews faster.",
    monthlyPriceInr: 299,
    yearlyPriceInr: 2499,
    badge: "Most Popular",
    highlight: true,
    limits: {
      resumesPerMonth: 10,
      jobSearchesPerMonth: 25,
      maxJobsPerRun: null,
      tailoredKitsPerMonth: 50,
      maxApplicationsTracked: null,
      canExportData: true,
      priorityGemini: true,
      playwrightWorkerAccess: false,
      prioritySupport: false,
    },
    features: [
      "10 resume analyses / month",
      "25 live job discovery runs / month",
      "Unlimited matched jobs shown per run",
      "50 tailored cover letters & Q&A kits / month",
      "Unlimited tracked applications",
      "CSV & JSON tracker export",
      "Priority Gemini matching & cover letters",
    ],
  },
  CAREER_MAX: {
    tier: "CAREER_MAX",
    name: "Career Max",
    tagline: "Unlimited AI velocity + local Playwright desktop apply worker.",
    monthlyPriceInr: 699,
    yearlyPriceInr: 5999,
    badge: "All Access",
    highlight: false,
    limits: {
      resumesPerMonth: null,
      jobSearchesPerMonth: null,
      maxJobsPerRun: null,
      tailoredKitsPerMonth: null,
      maxApplicationsTracked: null,
      canExportData: true,
      priorityGemini: true,
      playwrightWorkerAccess: true,
      prioritySupport: true,
    },
    features: [
      "Unlimited resume analyses / month",
      "Unlimited live job discovery runs",
      "Unlimited tailored cover letters & Q&A kits",
      "Unlimited tracked applications",
      "CSV & JSON tracker export",
      "Playwright local apply-worker access token",
      "Priority ScriptWise creator support",
    ],
  },
};

export const PLAN_ORDER: PlanTier[] = ["FREE", "PRO", "CAREER_MAX"];

export function getPlanPriceInr(tier: PlanTier, cycle: BillingCycle): number {
  const plan = PLANS[tier];
  return cycle === "YEARLY" ? plan.yearlyPriceInr : plan.monthlyPriceInr;
}

export function getYearlySavingsPercent(tier: PlanTier): number {
  const plan = PLANS[tier];
  if (plan.monthlyPriceInr === 0) return 0;
  const fullYear = plan.monthlyPriceInr * 12;
  return Math.round(((fullYear - plan.yearlyPriceInr) / fullYear) * 100);
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function normalizePlanTier(raw: string | null | undefined): PlanTier {
  if (raw === "PRO" || raw === "CAREER_MAX") return raw;
  return "FREE";
}

export function isLimitExceeded(used: number, limit: number | null): boolean {
  if (limit === null) return false;
  return used >= limit;
}
