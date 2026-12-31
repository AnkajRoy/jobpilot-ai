import { NextResponse } from "next/server";
import { db } from "./db";
import { DEMO_GUEST_ID } from "./auth";
import { buildGuestEntitlements } from "./guest-preview";
import { getLaunchConfig, type LaunchConfig } from "./launch";
import { normalizePlanTier, PLANS, type PlanLimits, type PlanTier } from "./plans";

export type MeteredFeature =
  | "resumesAnalyzed"
  | "jobSearchesRun"
  | "tailoredKitsGenerated"
  | "applicationsTracked"
  | "approvedJobs"
  | "exportData";

export interface UsageSnapshot {
  periodKey: string;
  resumesAnalyzed: number;
  jobSearchesRun: number;
  tailoredKitsGenerated: number;
  applicationsTracked: number;
  approvedJobs: number;
}

export interface UserEntitlements {
  planTier: PlanTier;
  planName: string;
  planExpiresAt: Date | null;
  isGuest: boolean;
  isAdmin: boolean;
  launchActive: boolean;
  launch: LaunchConfig;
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
    case "approvedJobs":
      return "applications";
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
  if (userId === DEMO_GUEST_ID) {
    return buildGuestEntitlements();
  }
  const periodKey = getCurrentPeriodKey();
  const launch = getLaunchConfig();

  const [
    user,
    counter,
    totalTracked,
    totalApproved,
    totalResumesCount,
    totalSearchesCount,
    totalKitsCount,
    counterSums,
  ] = await Promise.all([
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
    db.jobListing.count({ where: { userId, approved: true } }),
    db.resume.count({ where: { userId } }),
    db.jobSearchRun.count({ where: { userId } }),
    db.application.count({
      where: { userId, NOT: { tailoredCoverLetter: "" } },
    }),
    db.usageCounter.aggregate({
      where: { userId },
      _sum: {
        resumesAnalyzed: true,
        jobSearchesRun: true,
        tailoredKitsGenerated: true,
      },
    }),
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

  const isFreeUser = tier === "FREE" && !isAdmin;
  const launchActive = launch.active && isFreeUser;

  const basePlan = PLANS[isAdmin ? "CAREER_MAX" : tier];
  const limits: PlanLimits = launchActive
    ? {
        ...basePlan.limits,
        resumesPerMonth: launch.limits.maxResumes,
        jobSearchesPerMonth: launch.limits.maxJobSearches,
        maxJobsPerRun: Math.max(10, launch.limits.maxApplications),
        tailoredKitsPerMonth: launch.limits.maxTailoredKits,
        maxApplicationsTracked: launch.limits.maxApplications,
        priorityGemini: true,
      }
    : basePlan.limits;

  // During launch week enforce TOTAL per-user counts (atomic DB truth >= counter sum)
  const resumesUsed = launchActive
    ? Math.max(totalResumesCount, counterSums._sum.resumesAnalyzed ?? 0)
    : counter?.resumesAnalyzed ?? 0;
  const searchesUsed = launchActive
    ? Math.max(totalSearchesCount, counterSums._sum.jobSearchesRun ?? 0)
    : counter?.jobSearchesRun ?? 0;
  const kitsUsed = launchActive
    ? Math.max(totalKitsCount, counterSums._sum.tailoredKitsGenerated ?? 0)
    : counter?.tailoredKitsGenerated ?? 0;

  return {
    planTier: tier,
    planName: launchActive ? "Free Launch" : PLANS[tier].name,
    planExpiresAt: user?.planExpiresAt ?? null,
    isGuest: Boolean(user?.isGuest),
    isAdmin,
    launchActive,
    launch,
    limits,
    usage: {
      periodKey,
      resumesAnalyzed: resumesUsed,
      jobSearchesRun: searchesUsed,
      tailoredKitsGenerated: kitsUsed,
      applicationsTracked: totalTracked,
      approvedJobs: totalApproved,
    },
  };
}

export async function assertAndIncrementUsage(
  userId: string,
  feature: MeteredFeature,
  incrementBy = 1
): Promise<UserEntitlements> {
  const entitlements = await getUserEntitlements(userId);
  const { limits, usage, isAdmin, isGuest, launch, launchActive } = entitlements;

  // Admin accounts have unlimited testing quota
  if (isAdmin) {
    if (
      feature !== "exportData" &&
      feature !== "approvedJobs" &&
      feature !== "applicationsTracked"
    ) {
      await incrementUsageCounter(userId, usage.periodKey, feature, incrementBy);
    }
    return entitlements;
  }

  // Guest demo uses static/local data only (zero Gemini quota burn), still enforce demo safety caps for export
  if (isGuest) {
    if (feature === "exportData" && !limits.canExportData) {
      throw new PlanLimitError(
        "exportData",
        0,
        0,
        "Sign up or upgrade to Pro to export CSV & JSON reports."
      );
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
    approvedJobs: launchActive ? launch.limits.maxApplications : limits.maxApplicationsTracked,
  };

  const usedMap: Record<Exclude<MeteredFeature, "exportData">, number> = {
    resumesAnalyzed: usage.resumesAnalyzed,
    jobSearchesRun: usage.jobSearchesRun,
    tailoredKitsGenerated: usage.tailoredKitsGenerated,
    applicationsTracked: usage.applicationsTracked,
    approvedJobs: Math.max(usage.approvedJobs, usage.applicationsTracked),
  };

  const limit = limitMap[feature];
  const used = usedMap[feature];

  if (limit !== null && used + incrementBy > limit) {
    const customMsg =
      launchActive && (feature === "applicationsTracked" || feature === "approvedJobs")
        ? launch.applicationLimitMessage
        : launchActive && feature === "tailoredKitsGenerated"
          ? `You've reached your ${limit} free launch AI cover letter kits! Upgrade to Pro to unlock more, or come back after ${launch.endsAtLabel}.`
          : launchActive && feature === "resumesAnalyzed"
            ? `You've reached your ${limit} free launch resume analyses! Upgrade to Pro to unlock more, or come back after ${launch.endsAtLabel}.`
            : launchActive && feature === "jobSearchesRun"
              ? `You've reached your ${limit} free launch job discovery runs! Upgrade to Pro to unlock more, or come back after ${launch.endsAtLabel}.`
              : undefined;
    throw new PlanLimitError(feature, limit, used, customMsg);
  }

  if (feature !== "applicationsTracked" && feature !== "approvedJobs") {
    await incrementUsageCounter(userId, usage.periodKey, feature, incrementBy);
  }

  return entitlements;
}

async function incrementUsageCounter(
  userId: string,
  periodKey: string,
  feature: "resumesAnalyzed" | "jobSearchesRun" | "tailoredKitsGenerated",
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
