import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getUserEntitlements } from "@/lib/entitlements";
import { AppShell } from "@/components/app-shell";
import { UsageMetersCard } from "@/components/usage-meters";
import { BillingView } from "@/components/billing-view";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [entitlements, activeSub, transactions] = await Promise.all([
    getUserEntitlements(user.id),
    db.subscription.findFirst({
      where: { userId: user.id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    }),
    db.paymentTransaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <BillingView
          planTier={entitlements.planTier}
          planName={entitlements.planName}
          subscription={
            activeSub
              ? {
                  id: activeSub.id,
                  planTier: entitlements.planTier,
                  billingCycle: activeSub.billingCycle,
                  status: activeSub.status,
                  provider: activeSub.provider,
                  amountInr: activeSub.amountInr,
                  couponCode: activeSub.couponCode,
                  currentPeriodStart: activeSub.currentPeriodStart.toISOString(),
                  currentPeriodEnd: activeSub.currentPeriodEnd.toISOString(),
                  cancelAtPeriodEnd: activeSub.cancelAtPeriodEnd,
                }
              : null
          }
          transactions={transactions.map((t) => ({
            id: t.id,
            providerOrderId: t.providerOrderId,
            providerPaymentId: t.providerPaymentId,
            amountInr: t.amountInr,
            currency: t.currency,
            status: t.status,
            createdAt: t.createdAt.toISOString(),
          }))}
        />
        <UsageMetersCard entitlements={entitlements} />
      </div>
    </AppShell>
  );
}
