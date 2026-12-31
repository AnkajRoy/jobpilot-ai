import Link from "next/link";
import { Zap } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { UserEntitlements } from "@/lib/entitlements";

export function UsageMetersCard({ entitlements }: { entitlements: UserEntitlements }) {
  const { planName, planTier, limits, usage } = entitlements;

  const rows = [
    {
      label: "Resume Analyses",
      used: usage.resumesAnalyzed,
      limit: limits.resumesPerMonth,
    },
    {
      label: "Live Job Searches",
      used: usage.jobSearchesRun,
      limit: limits.jobSearchesPerMonth,
    },
    {
      label: "Tailored Kits & Cover Letters",
      used: usage.tailoredKitsGenerated,
      limit: limits.tailoredKitsPerMonth,
    },
    {
      label: "Tracked Applications",
      used: usage.applicationsTracked,
      limit: limits.maxApplicationsTracked,
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            Plan Usage ({usage.periodKey})
            <Badge variant={planTier === "CAREER_MAX" ? "warning" : planTier === "PRO" ? "info" : "secondary"}>
              {planName}
            </Badge>
          </CardTitle>
          <CardDescription>Monthly quotas reset automatically on the 1st of each month (UTC).</CardDescription>
        </div>
        {planTier !== "CAREER_MAX" && (
          <Link href="/pricing">
            <Button size="sm" className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold">
              <Zap className="h-3.5 w-3.5 fill-current" /> Upgrade
            </Button>
          </Link>
        )}
      </CardHeader>
      <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {rows.map((row) => {
          const pct = row.limit === null ? 15 : Math.min(100, Math.round((row.used / Math.max(1, row.limit)) * 100));
          const isNearLimit = row.limit !== null && row.used >= row.limit;
          return (
            <div key={row.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{row.label}</span>
                <span className={`tabular-nums font-semibold ${isNearLimit ? "text-amber-400" : "text-muted-foreground"}`}>
                  {row.used} / {row.limit === null ? "Unlimited" : row.limit}
                </span>
              </div>
              <Progress
                value={pct}
                indicatorClassName={
                  isNearLimit
                    ? "bg-amber-400"
                    : "bg-brand-gradient"
                }
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
