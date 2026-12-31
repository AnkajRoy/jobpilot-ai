"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2, LogOut, ShieldAlert, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/BrandLogo";
import { BRAND } from "@/lib/brand";

export function PendingApprovalScreen({
  email,
  status,
  existingRef,
}: {
  email: string;
  status: string;
  existingRef: string | null;
}) {
  const router = useRouter();
  const [paymentRef, setPaymentRef] = React.useState(existingRef ?? "");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/billing/submit-payment-ref", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentRef }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not submit payment reference.");
        return;
      }
      toast.success("Payment reference submitted! The owner will review and approve shortly.");
      router.refresh();
    } catch {
      toast.error("Network error submitting reference.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen gradient-mesh flex flex-col items-center justify-center p-4">
      <Card className="w-full max-w-lg border-amber-500/40 shadow-2xl">
        <CardHeader className="text-center items-center space-y-2">
          <BrandLogo variant="icon" size={52} />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 text-amber-400 px-3 py-1 text-xs font-bold">
            {status === "REJECTED" ? (
              <>
                <ShieldAlert className="h-3.5 w-3.5" /> Approval Declined
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" /> Waiting for Owner Approval
              </>
            )}
          </div>
          <CardTitle className="text-2xl">
            {status === "REJECTED"
              ? "Please re-submit payment details"
              : "You're almost in!"}
          </CardTitle>
          <CardDescription>
            Signed in as <strong>{email}</strong>. The 7-day free launch period has ended — submit your UPI UTR or Razorpay Payment ID below so the ScriptWise owner can approve your access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="paymentRef">UPI UTR / Razorpay Payment ID</Label>
              <Input
                id="paymentRef"
                required
                minLength={6}
                placeholder="e.g. pay_Q12abc345 or 436512345678"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] bg-brand-gradient text-slate-950 font-bold"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4 fill-slate-950" />
              )}
              Submit Payment Reference for Approval
            </Button>
          </form>

          {existingRef && (
            <p className="text-xs text-center text-emerald-400">
              Current submitted reference: <span className="font-mono font-bold">{existingRef}</span>
            </p>
          )}

          <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span>Need help? {BRAND.supportEmail}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 hover:text-foreground font-medium"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
