import { db } from "./db";
import { getApprovalGateState } from "./approval-gate";
import { getDriveLoggerConfig } from "./drive-logger";
import { normalizePlanTier } from "./plans";

export async function buildOwnerOverviewData() {
  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  const fifteenMinAgo = new Date(now - 15 * 60 * 1000);
  const sevenDaysAgo = new Date(now - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setUTCHours(0, 0, 0, 0);

  const [
    totalVisits,
    visitsToday,
    recentVisits,
    users,
    totalApplicationsUsed,
    flaggedCount,
    activityLogs,
  ] = await Promise.all([
    db.siteVisit.count(),
    db.siteVisit.findMany({
      where: { createdAt: { gte: startOfToday } },
      select: { visitorId: true },
    }),
    db.siteVisit.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true, device: true, source: true },
    }),
    db.user.findMany({
      where: { isGuest: false },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        planTier: true,
        loginCount: true,
        isReturningUser: true,
        signupSource: true,
        isBlocked: true,
        blockReason: true,
        approvalStatus: true,
        paymentRef: true,
        approvedAt: true,
        rejectedAt: true,
        lastSeenAt: true,
        lastLoginAt: true,
        lastIp: true,
        sessionVersion: true,
        createdAt: true,
        _count: { select: { resumes: true, searchRuns: true, applications: true } },
      },
    }),
    db.application.count(),
    db.userActivityLog.count({
      where: { event: { in: ["LIMIT_HIT", "FORCE_LOGOUT", "BLOCKED"] } },
    }),
    db.userActivityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
  ]);

  const uniqueVisitorsToday = new Set(visitsToday.map((v) => v.visitorId)).size;
  const activeOnlineNow = users.filter(
    (u) => !u.isBlocked && (u.lastSeenAt ?? u.lastLoginAt) && (u.lastSeenAt ?? u.lastLoginAt)!.getTime() >= fifteenMinAgo.getTime()
  ).length;
  const returningUsers = users.filter((u) => u.isReturningUser || u.loginCount > 1).length;
  const newUsers = users.length - returningUsers;
  const pendingApprovals = users.filter((u) => u.approvalStatus === "PENDING_APPROVAL").length;

  // 7-day visit trend buckets
  const dayMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, 0);
  }
  const deviceCounts: Record<string, number> = { mobile: 0, desktop: 0 };
  const sourceCounts: Record<string, number> = {};

  for (const v of recentVisits) {
    const key = v.createdAt.toISOString().slice(0, 10);
    if (dayMap.has(key)) dayMap.set(key, (dayMap.get(key) ?? 0) + 1);
    if (v.device === "mobile") deviceCounts.mobile += 1;
    else deviceCounts.desktop += 1;
    const src = v.source || "direct";
    sourceCounts[src] = (sourceCounts[src] ?? 0) + 1;
  }

  // Flag emails with >= 2 LIMIT_HIT events
  const limitHitsByEmail = new Map<string, number>();
  for (const log of activityLogs) {
    if (log.event === "LIMIT_HIT") {
      limitHitsByEmail.set(log.email, (limitHitsByEmail.get(log.email) ?? 0) + 1);
    }
  }
  const repeatedLimitEmails = Array.from(limitHitsByEmail.entries())
    .filter(([, count]) => count >= 2)
    .map(([email]) => email);

  return {
    gate: getApprovalGateState(now),
    sheetConfigured: getDriveLoggerConfig().configured,
    kpis: {
      totalVisits,
      uniqueVisitorsToday,
      totalUsers: users.length,
      newUsers,
      returningUsers,
      activeOnlineNow,
      pendingApprovals,
      totalApplicationsUsed,
      flaggedEvents: flaggedCount,
    },
    charts: {
      dailyVisits: Array.from(dayMap.entries()).map(([date, count]) => ({
        date: date.slice(5), // MM-DD
        count,
      })),
      devices: deviceCounts,
      sources: Object.entries(sourceCounts)
        .map(([source, count]) => ({ source, count }))
        .sort((a, b) => b.count - a.count),
    },
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      planTier: normalizePlanTier(u.planTier),
      loginCount: u.loginCount,
      isReturningUser: u.isReturningUser || u.loginCount > 1,
      signupSource: u.signupSource || "direct",
      isBlocked: u.isBlocked,
      blockReason: u.blockReason,
      approvalStatus: u.approvalStatus,
      paymentRef: u.paymentRef,
      approvedAt: u.approvedAt?.toISOString() ?? null,
      rejectedAt: u.rejectedAt?.toISOString() ?? null,
      lastSeenAt: (u.lastSeenAt ?? u.lastLoginAt ?? u.createdAt).toISOString(),
      lastIp: u.lastIp,
      sessionVersion: u.sessionVersion,
      createdAt: u.createdAt.toISOString(),
      resumesUsed: u._count.resumes,
      searchesUsed: u._count.searchRuns,
      appsUsed: u._count.applications,
    })),
    activityLogs: activityLogs.map((l) => ({
      id: l.id,
      email: l.email,
      event: l.event,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
      repeatedLimitHit: repeatedLimitEmails.includes(l.email) && l.event === "LIMIT_HIT",
    })),
  };
}

export type OwnerOverviewData = Awaited<ReturnType<typeof buildOwnerOverviewData>>;
