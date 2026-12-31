import { NextResponse } from "next/server";
import { db } from "./db";
import { normalizePlanTier, PLANS, type PlanLimits, type PlanTier } from "./plans";

export type MeteredFeature =
  | "resumesAnalyzed"
  | "jobSearchesRun"
  | "tailoredKitsGenerated"
  | "applicationsTracked"
  | "exportData";

export interface UsageSnapshot {
  periodKey: string;
  resumesAnalyzed: number;
  jobSearchesRun: number;
  tailoredKitsGenerated: number;
  applicationsTracked: number;
}

export interface UserEntitlements {
  planTier: PlanTier;
  planName: string;
  planExpiresAt: Date | null;
  isGuest: boolean;
  isAdmin: boolean;
  limits: PlanLimits;
  usage: UsageSnapshot;
}

export class PlanLimitError extends Error {
  readonly code = "PLAN_LIMIT_REACHED";
  readonly feature: MeteredFeature;
  readonly limit: number;
  readonly used: number;
  readonly upgradeUrl = "/pricing";

  constructor(feature: MeteredFeature, limit: number, used: number, message?: string) {
    super(
      message ??
        `You've reached your plan limit for ${featureLabel(feature)} (${used}/${limit}). Upgrade to continue.`
    );
    this.feature = feature;
    this.limit = limit;
    this.used = used;
  }
}

export function featureLabel(feature: MeteredFeature): string {
  switch (feature) {
    case "resumesAnalyzed":
      return "resume analyses";
    case "jobSearchesRun":
      return "job discovery runs";
    case "tailoredKitsGenerated":
      return "tailored application kits";
    case "applicationsTracked":
      return "tracked applications";
    case "exportData":
      return "CSV/JSON exports";
  }
}

export function getCurrentPeriodKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function planLimitResponse(err: PlanLimitError) {
  return NextResponse.json(
    {
      error: err.message,
      code: err.code,
      feature: err.feature,
      limit: err.limit,
      used: err.used,
      upgradeUrl: err.upgradeUrl,
    },
    { status: 402 }
  );
}

export async function getUserEntitlements(userId: string): Promise<UserEntitlements> {
  const periodKey = getCurrentPeriodKey();
  const [user, counter, totalTracked] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        email: true,
        isGuest: true,
        planTier: true,
        planExpiresAt: true,
      },
    }),
    db.usageCounter.findUnique({
      where: { userId_periodKey: { userId, periodKey } },
    }),
    db.application.count({ where: { userId } }),
  ]);

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const isAdmin =
    user?.role === "ADMIN" ||
    Boolean(adminEmail && user?.email.toLowerCase() === adminEmail);

  let tier = normalizePlanTier(user?.planTier);
  if (
    tier !== "FREE" &&
    user?.planExpiresAt &&
    user.planExpiresAt.getTime() < Date.now()
  ) {
    tier = "FREE";
  }

  const effectiveTier: PlanTier = isAdmin ? "CAREER_MAX" : tier;
  const plan = PLANS[effectiveTier];

  return {
    planTier: tier,
    planName: PLANS[tier].name,
    planExpiresAt: user?.planExpiresAt ?? null,
    isGuest: Boolean(user?.isGuest),
    isAdmin,
    limits: plan.limits,
    usage: {
      periodKey,
      resumesAnalyzed: counter?.resumesAnalyzed ?? 0,
      jobSearchesRun: counter?.jobSearchesRun ?? 0,
      tailoredKitsGenerated: counter?.tailoredKitsGenerated ?? 0,
      applicationsTracked: totalTracked,
    },
  };
}

export async function assertAndIncrementUsage(
  userId: string,
  feature: MeteredFeature,
  incrementBy = 1
): Promise<UserEntitlements> {
  const entitlements = await getUserEntitlements(userId);
  const { limits, usage, isAdmin, isGuest } = entitlements;

  // Admin accounts have unlimited testing quota; Guest demo stays preview-safe
  if (isAdmin || isGuest) {
    if (!isGuest && feature !== "exportData") {
      await incrementUsageCounter(userId, usage.periodKey, feature, incrementBy);
    }
    return entitlements;
  }

  if (feature === "exportData") {
    if (!limits.canExportData) {
      throw new PlanLimitError(
        "exportData",
        0,
        0,
        "CSV & JSON exports are unlocked on Pro and Career Max plans."
      );
    }
    return entitlements;
  }

  const limitMap: Record<Exclude<MeteredFeature, "exportData">, number | null> = {
    resumesAnalyzed: limits.resumesPerMonth,
    jobSearchesRun: limits.jobSearchesPerMonth,
    tailoredKitsGenerated: limits.tailoredKitsPerMonth,
    applicationsTracked: limits.maxApplicationsTracked,
  };

  const usedMap: Record<Exclude<MeteredFeature, "exportData">, number> = {
    resumesAnalyzed: usage.resumesAnalyzed,
    jobSearchesRun: usage.jobSearchesRun,
    tailoredKitsGenerated: usage.tailoredKitsGenerated,
    applicationsTracked: usage.applicationsTracked,
  };

  const limit = limitMap[feature];
  const used = usedMap[feature];

  if (limit !== null && used + incrementBy > limit) {
    throw new PlanLimitError(feature, limit, used);
  }

  if (feature !== "applicationsTracked") {
    await incrementUsageCounter(userId, usage.periodKey, feature, incrementBy);
  }

  return entitlements;
}

async function incrementUsageCounter(
  userId: string,
  periodKey: string,
  feature: "resumesAnalyzed" | "jobSearchesRun" | "tailoredKitsGenerated" | "applicationsTracked",
  incrementBy: number
) {
  await db.usageCounter.upsert({
    where: { userId_periodKey: { userId, periodKey } },
    create: {
      userId,
      periodKey,
      [feature]: incrementBy,
    },
    update: {
      [feature]: { increment: incrementBy },
    },
  });
}
