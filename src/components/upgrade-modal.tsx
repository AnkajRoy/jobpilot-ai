"use client";

import Link from "next/link";
import { Check, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandLogo } from "@/components/BrandLogo";
import { formatInr, PLANS } from "@/lib/plans";

export interface UpgradeModalInfo {
  open: boolean;
  feature?: string;
  limit?: number;
  used?: number;
  message?: string;
}

const FEATURE_NAMES: Record<string, string> = {
  resumesAnalyzed: "Resume Analyses",
  jobSearchesRun: "Live Job Discovery Runs",
  tailoredKitsGenerated: "Tailored Cover Letters & Kits",
  applicationsTracked: "Tracked Applications",
  exportData: "CSV / JSON Export",
};

export function UpgradeModal({
  info,
  onClose,
}: {
  info: UpgradeModalInfo;
  onClose: () => void;
}) {
  if (!info.open) return null;

  const featureLabel = info.feature ? FEATURE_NAMES[info.feature] ?? info.feature : "this feature";
  const pro = PLANS.PRO;
  const max = PLANS.CAREER_MAX;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-cyan-500/40 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <BrandLogo variant="icon" size={28} />
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400 inline-flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 fill-amber-400" /> Plan Limit Reached
              </span>
            </div>
            <CardTitle className="text-xl sm:text-2xl">
              Unlock more {featureLabel}
            </CardTitle>
            <CardDescription>
              {info.message ||
                (info.limit !== undefined
                  ? `You've used ${info.used ?? info.limit} of ${info.limit} on your current plan this month.`
                  : "Upgrade your ScriptWise JobPilot AI plan to continue without limits.")}
            </CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close upgrade modal">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-cyan-500/50 bg-cyan-500/5 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">{pro.name}</h3>
                <span className="rounded-full bg-brand-gradient text-slate-950 px-2.5 py-0.5 text-[10px] font-bold">
                  Popular
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold">{formatInr(pro.monthlyPriceInr)}</span>
                <span className="text-xs text-muted-foreground">/mo</span>
              </div>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {pro.features.slice(0, 5).map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link href="/pricing?plan=PRO" className="block pt-1">
                <Button className="w-full bg-brand-gradient text-slate-950 font-bold hover:opacity-95">
                  Upgrade to Pro
                </Button>
              </Link>
            </div>

            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">{max.name}</h3>
                <span className="rounded-full bg-amber-400/20 text-amber-400 px-2.5 py-0.5 text-[10px] font-bold">
                  Unlimited
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold">{formatInr(max.monthlyPriceInr)}</span>
                <span className="text-xs text-muted-foreground">/mo</span>
              </div>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {max.features.slice(0, 5).map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link href="/pricing?plan=CAREER_MAX" className="block pt-1">
                <Button variant="outline" className="w-full border-amber-500/50 hover:bg-amber-500/10">
                  Go Career Max
                </Button>
              </Link>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            UPI, GPay, PhonePe, Cards & Netbanking supported • Apply promo code <span className="font-mono text-cyan-400">SCRIPTWISE20</span> on checkout
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
