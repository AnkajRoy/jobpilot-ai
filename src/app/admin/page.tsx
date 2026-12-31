import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizePlanTier, PLANS } from "@/lib/plans";
import { AppShell } from "@/components/app-shell";
import { AdminDashboard, type AdminOverviewDto } from "@/components/admin-dashboard";
import { Card, CardContent } from "@/components/ui/card";
import { Shield } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  if (user.role !== "ADMIN") {
    return (
      <AppShell user={user}>
        <Card className="max-w-lg mx-auto my-12 text-center">
          <CardContent className="p-8 space-y-3">
            <Shield className="h-10 w-10 text-amber-400 mx-auto" />
            <h1 className="text-xl font-bold">Creator Admin Only</h1>
            <p className="text-sm text-muted-foreground">
              This panel is restricted to authorized ScriptWise administrators configured via <code className="font-mono">ADMIN_EMAIL</code>.
            </p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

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

  let proSubscribers = 0;
  let careerMaxSubscribers = 0;
  for (const u of users) {
    const expired = u.planExpiresAt && u.planExpiresAt.getTime() < Date.now();
    const tier = expired ? "FREE" : normalizePlanTier(u.planTier);
    if (tier === "PRO") proSubscribers += 1;
    if (tier === "CAREER_MAX") careerMaxSubscribers += 1;
  }

  const initial: AdminOverviewDto = {
    metrics: {
      totalUsers: users.length,
      proSubscribers,
      careerMaxSubscribers,
      mrrInr:
        proSubscribers * PLANS.PRO.monthlyPriceInr +
        careerMaxSubscribers * PLANS.CAREER_MAX.monthlyPriceInr,
      totalRevenueInr: revenueAgg._sum.amountInr ?? 0,
      totalResumes,
      totalApplications,
    },
    users: users.map((u) => ({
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
    })),
    coupons: coupons.map((c) => ({
      id: c.id,
      code: c.code,
      discountPercent: c.discountPercent,
      maxUses: c.maxUses,
      usedCount: c.usedCount,
      isActive: c.isActive,
    })),
  };

  return (
    <AppShell user={user}>
      <AdminDashboard initial={initial} />
    </AppShell>
  );
}
