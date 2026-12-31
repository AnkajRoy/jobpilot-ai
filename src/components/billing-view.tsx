"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Receipt, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatInr, type PlanTier } from "@/lib/plans";
import { formatDate, formatDateTime } from "@/lib/utils";

export interface BillingSubscriptionDto {
  id: string;
  planTier: PlanTier;
  billingCycle: string;
  status: string;
  provider: string;
  amountInr: number;
  couponCode: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

export interface BillingTransactionDto {
  id: string;
  providerOrderId: string;
  providerPaymentId: string;
  amountInr: number;
  currency: string;
  status: string;
  createdAt: string;
}

export function BillingView({
  planTier,
  planName,
  subscription,
  transactions,
}: {
  planTier: PlanTier;
  planName: string;
  subscription: BillingSubscriptionDto | null;
  transactions: BillingTransactionDto[];
}) {
  const router = useRouter();
  const [cancelling, setCancelling] = React.useState(false);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not cancel subscription.");
        return;
      }
      toast.success("Auto-renewal cancelled. You keep access until the period ends.");
      router.refresh();
    } catch {
      toast.error("Network error cancelling subscription.");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Billing & Receipts</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your ScriptWise JobPilot AI subscription and view payment history.
          </p>
        </div>
        <Link href="/pricing">
          <Button className="bg-brand-gradient text-slate-950 font-bold hover:opacity-95 w-full sm:w-auto">
            <Zap className="h-4 w-4" />
            {planTier === "FREE" ? "Upgrade Plan" : "Change Plan"}
          </Button>
        </Link>
      </div>

      {/* Active Subscription Card */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-cyan-400" />
              {planName} Plan
              <Badge variant={planTier === "CAREER_MAX" ? "warning" : planTier === "PRO" ? "info" : "secondary"}>
                {subscription?.cancelAtPeriodEnd ? "Ending Soon" : subscription?.status ?? "ACTIVE"}
              </Badge>
            </CardTitle>
            <CardDescription>
              {subscription
                ? `${subscription.billingCycle} • Provider: ${subscription.provider}${subscription.couponCode ? ` • Promo: ${subscription.couponCode}` : ""}`
                : "You're currently on the Free tier. Upgrade anytime for higher quotas and CSV/JSON exports."}
            </CardDescription>
          </div>
          {subscription && (
            <p className="text-2xl font-extrabold tabular-nums">
              {formatInr(subscription.amountInr)}
            </p>
          )}
        </CardHeader>
        {subscription && (
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border text-sm">
            <p className="text-muted-foreground">
              {subscription.cancelAtPeriodEnd ? "Access ends on " : "Current period ends on "}
              <strong className="text-foreground">{formatDate(subscription.currentPeriodEnd)}</strong>
            </p>
            {!subscription.cancelAtPeriodEnd && (
              <Button variant="outline" size="sm" onClick={() => void handleCancel()} disabled={cancelling}>
                {cancelling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Cancel at Period End
              </Button>
            )}
          </CardContent>
        )}
      </Card>

      {/* Transactions Table */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Receipt className="h-4 w-4 text-primary" />
            Payment History
          </CardTitle>
        </CardHeader>
        {transactions.length === 0 ? (
          <CardContent className="pb-8 text-sm text-muted-foreground">
            No payments recorded yet.
          </CardContent>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary/40 border-y border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-4 py-3">Order ID</th>
                  <th className="text-left px-4 py-3">Amount</th>
                  <th className="text-left px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs sm:text-sm">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{t.providerOrderId}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{formatInr(t.amountInr)}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          t.status === "CAPTURED"
                            ? "success"
                            : t.status === "FAILED"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {t.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
