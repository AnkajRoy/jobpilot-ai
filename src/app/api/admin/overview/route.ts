import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLANS, normalizePlanTier } from "@/lib/plans";
import { getCurrentPeriodKey } from "@/lib/entitlements";

export async function GET(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const periodKey = getCurrentPeriodKey();

  const [users, revenueAgg, totalResumes, totalApplications, coupons] = await Promise.all([
    db.user.findMany({
      where: { isGuest: false },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isReturningUser: true,
        loginCount: true,
        signupSource: true,
        role: true,
        planTier: true,
        planExpiresAt: true,
        createdAt: true,
        usageCounters: {
          where: { periodKey },
          take: 1,
        },
        _count: { select: { resumes: true, applications: true } },
      },
    }),
    db.paymentTransaction.aggregate({
      where: { status: "CAPTURED" },
      _sum: { amountInr: true },
    }),
    db.resume.count(),
    db.application.count(),
    db.couponCode.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  let proCount = 0;
  let careerMaxCount = 0;
  for (const u of users) {
    const expired = u.planExpiresAt && u.planExpiresAt.getTime() < Date.now();
    const tier = expired ? "FREE" : normalizePlanTier(u.planTier);
    if (tier === "PRO") proCount += 1;
    if (tier === "CAREER_MAX") careerMaxCount += 1;
  }

  const mrrInr =
    proCount * PLANS.PRO.monthlyPriceInr +
    careerMaxCount * PLANS.CAREER_MAX.monthlyPriceInr;

  const filteredUsers = q
    ? users.filter(
        (u) => u.email.toLowerCase().includes(q) || u.name.toLowerCase().includes(q)
      )
    : users;

  return NextResponse.json({
    metrics: {
      totalUsers: users.length,
      proSubscribers: proCount,
      careerMaxSubscribers: careerMaxCount,
      mrrInr,
      totalRevenueInr: revenueAgg._sum.amountInr ?? 0,
      totalResumes,
      totalApplications,
    },
    users: filteredUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      isReturningUser: u.isReturningUser,
      loginCount: u.loginCount,
      signupSource: u.signupSource,
      role: u.role,
      planTier: normalizePlanTier(u.planTier),
      planExpiresAt: u.planExpiresAt?.toISOString() ?? null,
      createdAt: u.createdAt.toISOString(),
      resumesCount: u._count.resumes,
      applicationsCount: u._count.applications,
      monthlyUsage: u.usageCounters[0] ?? {
        resumesAnalyzed: 0,
        jobSearchesRun: 0,
        tailoredKitsGenerated: 0,
      },
    })),
    coupons: coupons.map((c) => ({
      ...c,
      expiresAt: c.expiresAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
    })),
  });
}
