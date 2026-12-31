import { redirect } from "next/navigation";
import Link from "next/link";
import { Terminal } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getUserEntitlements } from "@/lib/entitlements";
import { AppShell } from "@/components/app-shell";
import { UsageMetersCard } from "@/components/usage-meters";
import { DeleteAccountCard } from "@/components/delete-account-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const entitlements = await getUserEntitlements(user.id);

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings & Usage</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review your monthly plan quotas, Playwright worker access, and privacy controls.
          </p>
        </div>

        <UsageMetersCard entitlements={entitlements} />

        {/* Playwright Worker Access */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Terminal className="h-4 w-4 text-cyan-400" />
              Playwright Local Apply Worker
              <Badge variant={entitlements.limits.playwrightWorkerAccess ? "success" : "secondary"}>
                {entitlements.limits.playwrightWorkerAccess ? "Unlocked" : "Career Max"}
              </Badge>
            </CardTitle>
            <CardDescription>
              Run the visible local Chromium helper to pre-fill Greenhouse, Lever, and Ashby forms while pausing for your confirmation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {entitlements.limits.playwrightWorkerAccess ? (
              <div className="rounded-xl border border-border bg-secondary/40 p-3.5 text-xs space-y-1.5">
                <p>Use your account ID when connecting the local worker:</p>
                <code className="block font-mono text-cyan-400 break-all">
                  JOBPILOT_USER_ID={user.id}
                </code>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-muted-foreground text-xs">
                  Upgrade to <strong>Career Max</strong> to unlock desktop Playwright worker access tokens.
                </p>
                <Link href="/pricing?plan=CAREER_MAX">
                  <Button size="sm" variant="outline">View Career Max</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <DeleteAccountCard email={user.email} />
      </div>
    </AppShell>
  );
}
