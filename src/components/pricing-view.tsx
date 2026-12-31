"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2, ShieldCheck, Tag, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/BrandLogo";
import {
  formatInr,
  getPlanPriceInr,
  getYearlySavingsPercent,
  PLAN_ORDER,
  PLANS,
  type BillingCycle,
  type PlanTier,
} from "@/lib/plans";

interface PricingViewProps {
  currentPlan: PlanTier | null;
  isSignedIn: boolean;
  billingMode: "razorpay" | "mock";
  launchOffer?: string | null;
}

interface MockCheckoutState {
  open: boolean;
  orderId: string;
  mockToken: string;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  amountInr: number;
  baseAmountInr: number;
  discountAmountInr: number;
  appliedCoupon: string;
}

const FAQS = [
  {
    q: "Which payment methods are supported?",
    a: "All Indian UPI apps (Google Pay, PhonePe, Paytm), Debit/Credit cards (Visa, Mastercard, RuPay), and Netbanking via Razorpay.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. You can cancel from your Billing page in one click. You retain full Pro or Career Max access until the end of your current paid period.",
  },
  {
    q: "Does JobPilot AI auto-spam LinkedIn or break site rules?",
    a: "Never. JobPilot AI is strictly human-in-the-loop — it prepares direct links, match scores, tailored cover letters, and optional local Playwright pre-fill while pausing before submission.",
  },
  {
    q: "Do promo codes from @stackbyankaj YouTube/Instagram work?",
    a: "Yes! Enter any active creator promo code (like SCRIPTWISE20) above before checking out. Discounts are verified server-side.",
  },
];

export function PricingView({ currentPlan, isSignedIn, billingMode, launchOffer }: PricingViewProps) {
  const router = useRouter();
  const [cycle, setCycle] = React.useState<BillingCycle>("MONTHLY");
  const [couponInput, setCouponInput] = React.useState("");
  const [appliedDiscount, setAppliedDiscount] = React.useState<{
    code: string;
    percent: number;
  } | null>(null);
  const [checkingCoupon, setCheckingCoupon] = React.useState(false);
  const [loadingTier, setLoadingTier] = React.useState<PlanTier | null>(null);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [mockCheckout, setMockCheckout] = React.useState<MockCheckoutState | null>(null);
  const [verifyingMock, setVerifyingMock] = React.useState(false);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    if (!isSignedIn) {
      toast.info("Sign in first to validate and apply a promo code.");
      router.push("/login");
      return;
    }
    setCheckingCoupon(true);
    try {
      const res = await fetch("/api/billing/validate-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier: "PRO", billingCycle: cycle, couponCode: code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedDiscount(null);
        toast.error(data.error ?? "Invalid promo code.");
        return;
      }
      setAppliedDiscount({
        code: data.pricing.appliedCoupon,
        percent: data.pricing.discountPercent,
      });
      toast.success(`Applied ${data.pricing.appliedCoupon}: ${data.pricing.discountPercent}% off!`);
    } catch {
      toast.error("Could not validate promo code.");
    } finally {
      setCheckingCoupon(false);
    }
  };

  const loadRazorpayScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleCheckout = async (tier: PlanTier) => {
    if (tier === "FREE") {
      router.push(isSignedIn ? "/dashboard" : "/signup");
      return;
    }
    if (!isSignedIn) {
      router.push("/login");
      return;
    }
    setLoadingTier(tier);
    try {
      const res = await fetch("/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTier: tier,
          billingCycle: cycle,
          couponCode: appliedDiscount?.code || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not start checkout.");
        return;
      }

      if (data.mode === "mock") {
        setMockCheckout({
          open: true,
          orderId: data.orderId,
          mockToken: data.mockToken,
          planTier: tier,
          billingCycle: cycle,
          amountInr: data.pricing.finalAmountInr,
          baseAmountInr: data.pricing.baseAmountInr,
          discountAmountInr: data.pricing.discountAmountInr,
          appliedCoupon: data.pricing.appliedCoupon,
        });
        return;
      }

      const ok = await loadRazorpayScript();
      if (!ok) {
        toast.error("Could not load Razorpay Checkout SDK.");
        return;
      }

      const RazorpayCtor = (window as unknown as {
        Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
      }).Razorpay;

      const rzp = new RazorpayCtor({
        key: data.razorpayKeyId,
        amount: data.amountPaise,
        currency: data.currency,
        name: "JobPilot AI by ScriptWise",
        description: `${PLANS[tier].name} Plan (${cycle})`,
        order_id: data.orderId,
        prefill: data.prefill,
        theme: { color: "#06B6D4" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/billing/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            }),
          });
          if (verifyRes.ok) {
            toast.success(`Welcome to ${PLANS[tier].name}! Your plan is active.`);
            router.push("/billing");
            router.refresh();
          } else {
            toast.error("Payment verification failed. Contact support.");
          }
        },
      });
      rzp.open();
    } catch {
      toast.error("Network error starting checkout.");
    } finally {
      setLoadingTier(null);
    }
  };

  const confirmMockPayment = async () => {
    if (!mockCheckout) return;
    setVerifyingMock(true);
    try {
      const res = await fetch("/api/billing/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: mockCheckout.orderId,
          mockToken: mockCheckout.mockToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Sandbox payment failed.");
        return;
      }
      toast.success(`Sandbox upgrade complete! ${PLANS[mockCheckout.planTier].name} is now active.`);
      setMockCheckout(null);
      router.push("/billing");
      router.refresh();
    } catch {
      toast.error("Network error verifying sandbox payment.");
    } finally {
      setVerifyingMock(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Title & Billing Toggle */}
      <div className="text-center max-w-2xl mx-auto space-y-4">
        <Badge variant="info" className="px-3 py-1">
          <Zap className="h-3 w-3 text-amber-400 fill-amber-400" />
          ScriptWise (@stackbyankaj) Plans
        </Badge>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
          Invest once. <span className="text-brand-gradient">Interview faster.</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          UPI, GPay, PhonePe & Cards supported. Upgrade or cancel anytime with zero hidden fees.
        </p>

        {launchOffer && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs sm:text-sm text-emerald-400 font-bold shadow-lg shadow-emerald-500/10">
            <Zap className="h-4 w-4 text-amber-400 fill-amber-400 shrink-0" />
            <span>{launchOffer}</span>
          </div>
        )}

        {billingMode === "mock" && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-400 font-medium">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Sandbox Checkout Mode Active — no real money will be charged during testing.
          </div>
        )}

        {/* Monthly / Yearly Toggle */}
        <div className="flex items-center justify-center pt-2">
          <div className="inline-flex items-center rounded-2xl border border-border bg-card p-1.5 gap-1">
            <button
              type="button"
              onClick={() => setCycle("MONTHLY")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all min-h-[38px] ${
                cycle === "MONTHLY"
                  ? "bg-secondary text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle("YEARLY")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 min-h-[38px] ${
                cycle === "YEARLY"
                  ? "bg-brand-gradient text-slate-950 font-bold shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Yearly
              <span className="rounded-full bg-amber-400 text-slate-950 px-2 py-0.5 text-[10px] font-extrabold">
                Save {getYearlySavingsPercent("PRO")}%
              </span>
            </button>
          </div>
        </div>

        {/* Promo Code Input */}
        <div className="max-w-sm mx-auto flex gap-2 pt-1">
          <div className="relative flex-1">
            <Tag className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9 uppercase text-xs sm:text-sm"
              placeholder="Code: SCRIPTWISE20"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleApplyCoupon()}
            disabled={checkingCoupon}
          >
            {checkingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
          </Button>
        </div>
        {appliedDiscount && (
          <p className="text-xs font-semibold text-emerald-400">
            ✓ Coupon {appliedDiscount.code} active — {appliedDiscount.percent}% discount applied at checkout!
          </p>
        )}
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {PLAN_ORDER.map((tier) => {
          const plan = PLANS[tier];
          const basePrice = getPlanPriceInr(tier, cycle);
          const finalPrice =
            appliedDiscount && basePrice > 0
              ? Math.max(1, basePrice - Math.round((basePrice * appliedDiscount.percent) / 100))
              : basePrice;
          const isCurrent = currentPlan === tier;

          return (
            <Card
              key={tier}
              className={`flex flex-col overflow-hidden ${
                plan.highlight
                  ? "border-cyan-500/60 shadow-2xl shadow-cyan-500/10 ring-1 ring-cyan-500/35"
                  : tier === "CAREER_MAX"
                    ? "border-amber-500/40"
                    : ""
              }`}
            >
              {plan.badge && (
                <div
                  className={`text-[10px] font-extrabold uppercase tracking-wider text-center py-1.5 ${
                    plan.highlight
                      ? "bg-brand-gradient text-slate-950"
                      : "bg-amber-400/15 text-amber-400 border-b border-amber-500/20"
                  }`}
                >
                  {plan.badge}
                </div>
              )}
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  {isCurrent && <Badge variant="success">Current Plan</Badge>}
                </div>
                <CardDescription>{plan.tagline}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-extrabold tabular-nums">
                        {formatInr(finalPrice)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        /{cycle === "YEARLY" ? "year" : "month"}
                      </span>
                    </div>
                    {appliedDiscount && basePrice > 0 && (
                      <p className="text-xs text-muted-foreground line-through mt-0.5">
                        Regular {formatInr(basePrice)}
                      </p>
                    )}
                    {cycle === "YEARLY" && basePrice > 0 && (
                      <p className="text-xs text-emerald-400 font-medium mt-1">
                        ≈ {formatInr(Math.round(finalPrice / 12))}/mo billed annually
                      </p>
                    )}
                  </div>

                  <ul className="space-y-2.5 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="text-foreground/90">{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  type="button"
                  size="lg"
                  disabled={loadingTier === tier || isCurrent}
                  onClick={() => void handleCheckout(tier)}
                  className={`w-full min-h-[46px] ${
                    plan.highlight
                      ? "bg-brand-gradient text-slate-950 font-bold hover:opacity-95"
                      : tier === "CAREER_MAX"
                        ? "bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold"
                        : ""
                  }`}
                  variant={tier === "FREE" ? "outline" : "default"}
                >
                  {loadingTier === tier && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isCurrent
                    ? "Active Plan"
                    : tier === "FREE"
                      ? isSignedIn
                        ? "Go to Dashboard"
                        : "Start Free"
                      : `Choose ${plan.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Comparison Table */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="text-lg">Full Feature Comparison</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-border bg-secondary/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-5 py-3">Feature</th>
                <th className="text-center px-4 py-3">Free</th>
                <th className="text-center px-4 py-3 text-cyan-400">Pro</th>
                <th className="text-center px-4 py-3 text-amber-400">Career Max</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs sm:text-sm">
              {[
                ["Resume Analyses / mo", "1", "10", "Unlimited"],
                ["Job Discovery Runs / mo", "2", "25", "Unlimited"],
                ["Matched Jobs / run", "10", "Unlimited", "Unlimited"],
                ["Tailored Cover Letters / mo", "3", "50", "Unlimited"],
                ["Tracked Applications", "10", "Unlimited", "Unlimited"],
                ["CSV & JSON Export", "—", "✓", "✓"],
                ["Playwright Apply Worker Token", "—", "—", "✓"],
                ["Support", "Community", "Standard", "Priority"],
              ].map(([label, free, pro, max]) => (
                <tr key={label}>
                  <td className="px-5 py-3 font-medium">{label}</td>
                  <td className="px-4 py-3 text-center text-muted-foreground">{free}</td>
                  <td className="px-4 py-3 text-center font-semibold text-cyan-500">{pro}</td>
                  <td className="px-4 py-3 text-center font-semibold text-amber-400">{max}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* FAQ */}
      <div className="max-w-3xl mx-auto space-y-3">
        <h2 className="text-2xl font-bold text-center mb-4">Frequently Asked Questions</h2>
        {FAQS.map((item, idx) => (
          <Card key={item.q} className="overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left font-semibold text-sm hover:bg-secondary/40 transition-colors"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  openFaq === idx ? "rotate-180 text-cyan-400" : "text-muted-foreground"
                }`}
              />
            </button>
            {openFaq === idx && (
              <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed">
                {item.a}
              </div>
            )}
          </Card>
        ))}
        <p className="text-center text-xs text-muted-foreground pt-4">
          Questions? Visit{" "}
          <Link href="/contact" className="text-cyan-400 hover:underline">
            Contact & Support
          </Link>{" "}
          or review our{" "}
          <Link href="/refund-policy" className="text-cyan-400 hover:underline">
            Refund Policy
          </Link>
          .
        </p>
      </div>

      {/* Sandbox Mock Checkout Modal */}
      {mockCheckout?.open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setMockCheckout(null)}
        >
          <Card
            className="w-full max-w-md border-cyan-500/40 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo variant="icon" size={38} />
                <div>
                  <CardTitle className="text-lg">Sandbox Checkout</CardTitle>
                  <CardDescription className="text-xs">
                    Mock Razorpay Test Mode — ₹0 charged
                  </CardDescription>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMockCheckout(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Plan</span>
                  <span className="font-semibold">
                    {PLANS[mockCheckout.planTier].name} ({mockCheckout.billingCycle})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Base Price</span>
                  <span>{formatInr(mockCheckout.baseAmountInr)}</span>
                </div>
                {mockCheckout.discountAmountInr > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Promo ({mockCheckout.appliedCoupon})</span>
                    <span>−{formatInr(mockCheckout.discountAmountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-border font-bold text-base">
                  <span>Order Total</span>
                  <span className="text-cyan-400">{formatInr(mockCheckout.amountInr)}</span>
                </div>
              </div>
              <Button
                onClick={() => void confirmMockPayment()}
                disabled={verifyingMock}
                className="w-full min-h-[46px] bg-brand-gradient text-slate-950 font-bold hover:opacity-95"
              >
                {verifyingMock && <Loader2 className="h-4 w-4 animate-spin" />}
                Simulate Successful UPI / Card Payment
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
