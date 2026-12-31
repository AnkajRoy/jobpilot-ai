"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/theme-toggle";
import type { OwnerOverviewData } from "@/lib/owner-data";
import { formatDateTime } from "@/lib/utils";

type OwnerTab = "overview" | "users" | "approvals" | "logs";

export function OwnerPortalClient({
  initial,
  ownerEmail,
}: {
  initial: OwnerOverviewData;
  ownerEmail: string;
}) {
  const router = useRouter();
  const [data, setData] = React.useState<OwnerOverviewData>(initial);
  const [tab, setTab] = React.useState<OwnerTab>("overview");
  const [userSearch, setUserSearch] = React.useState("");
  const [userFilter, setUserFilter] = React.useState<"ALL" | "ACTIVE" | "BLOCKED" | "PENDING">("ALL");
  const [logFilter, setLogFilter] = React.useState("ALL");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/owner/overview", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/owner/login");
        return;
      }
      if (res.ok) setData(await res.json());
    } finally {
      setRefreshing(false);
    }
  };

  const handleOwnerLogout = async () => {
    await fetch("/api/owner/logout", { method: "POST" });
    toast.success("Signed out of Owner Portal");
    router.push("/owner/login");
    router.refresh();
  };

  const handleSyncSheet = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/owner/sync-sheet", { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error ?? "Google Sheet sync skipped.");
        return;
      }
      toast.success(`Synced ${d.userCount} user(s) to Google Sheet!`);
    } catch {
      toast.error("Network error syncing Google Sheet.");
    } finally {
      setSyncing(false);
    }
  };

  const runUserAction = async (
    userId: string,
    action: "FORCE_LOGOUT" | "BLOCK" | "UNBLOCK" | "APPROVE" | "REJECT",
    reason?: string
  ) => {
    setBusyId(`${userId}:${action}`);
    try {
      const res = await fetch("/api/owner/users/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action, reason }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error ?? "Action failed.");
        return;
      }
      toast.success(
        action === "FORCE_LOGOUT"
          ? "User session revoked immediately!"
          : action === "BLOCK"
            ? "User blocked & signed out"
            : action === "UNBLOCK"
              ? "User unblocked"
              : action === "APPROVE"
                ? "User approved & unlocked!"
                : "User marked rejected"
      );
      await refresh();
    } catch {
      toast.error("Network error executing action.");
    } finally {
      setBusyId(null);
    }
  };

  const { kpis, gate, charts } = data;
  const maxDaily = Math.max(1, ...charts.dailyVisits.map((d) => d.count));
  const totalDevices = Math.max(1, charts.devices.mobile + charts.devices.desktop);
  const mobilePct = Math.round((charts.devices.mobile / totalDevices) * 100);
  const desktopPct = 100 - mobilePct;

  const filteredUsers = React.useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return data.users.filter((u) => {
      if (userFilter === "ACTIVE" && u.isBlocked) return false;
      if (userFilter === "BLOCKED" && !u.isBlocked) return false;
      if (userFilter === "PENDING" && u.approvalStatus !== "PENDING_APPROVAL") return false;
      if (
        q &&
        !`${u.name} ${u.email} ${u.phone ?? ""} ${u.signupSource}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.users, userSearch, userFilter]);

  const pendingUsers = React.useMemo(
    () => data.users.filter((u) => u.approvalStatus === "PENDING_APPROVAL" || u.approvalStatus === "REJECTED"),
    [data.users]
  );

  const filteredLogs = React.useMemo(() => {
    if (logFilter === "ALL") return data.activityLogs;
    if (logFilter === "FLAGGED") {
      return data.activityLogs.filter((l) =>
        ["LIMIT_HIT", "FORCE_LOGOUT", "BLOCKED", "REJECTED"].includes(l.event)
      );
    }
    return data.activityLogs.filter((l) => l.event === logFilter);
  }, [data.activityLogs, logFilter]);

  const kpiCards = [
    { label: "Total Site Visits", value: kpis.totalVisits, color: "text-cyan-400" },
    { label: "Unique Today", value: kpis.uniqueVisitorsToday, color: "text-emerald-400" },
    { label: "Total Users", value: kpis.totalUsers, color: "text-foreground" },
    { label: "New / Returning", value: `${kpis.newUsers} / ${kpis.returningUsers}`, color: "text-cyan-400" },
    { label: "Online Now (15m)", value: kpis.activeOnlineNow, color: "text-emerald-400" },
    { label: "Pending Approvals", value: kpis.pendingApprovals, color: "text-amber-400" },
    { label: "Apps Used", value: kpis.totalApplicationsUsed, color: "text-foreground" },
    { label: "Flagged / Limit Hits", value: kpis.flaggedEvents, color: "text-rose-400" },
  ];

  const tabs: Array<{ id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview & Visitors", icon: Activity },
    { id: "users", label: "Users & Security", icon: Users },
    { id: "approvals", label: `Pending Approvals (${kpis.pendingApprovals})`, icon: UserCheck },
    { id: "logs", label: "Activity & Abuse Log", icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/">
              <BrandLogo variant="compact" size={30} />
            </Link>
            <Badge variant="warning" className="hidden sm:inline-flex">
              Owner Portal
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-xs text-muted-foreground">{ownerEmail}</span>
            <Button variant="ghost" size="icon" onClick={() => void refresh()} disabled={refreshing} aria-label="Refresh">
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={handleOwnerLogout}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Top Action Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              ScriptWise Owner Command Center
            </h1>
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-400">
              <Clock className="h-3.5 w-3.5" />
              {gate.badgeText}
              {!gate.active && gate.daysRemaining > 0 && (
                <span className="text-amber-400">• {gate.daysRemaining}d left</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleSyncSheet()}
              disabled={syncing}
              className="border-emerald-500/40 hover:bg-emerald-500/10"
            >
              {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4 text-emerald-400" />}
              Sync to Google Sheet
            </Button>
            <a href="/api/owner/export-csv">
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            </a>
          </div>
        </div>

        {/* 8 Live KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {kpiCards.map((k) => (
            <Card key={k.label}>
              <CardContent className="p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {k.label}
                </p>
                <p className={`text-2xl font-extrabold tabular-nums mt-1 ${k.color}`}>{k.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tab Bar */}
        <div className="flex overflow-x-auto gap-1.5 border-b border-border pb-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors min-h-[40px] ${
                  active
                    ? "bg-brand-gradient text-slate-950 font-bold"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Overview & Visitors */}
        {tab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">7-Day Visit Trend</CardTitle>
                <CardDescription>Live site visits tracked from Day 1 (hashed anonymous visitor IDs).</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-52 flex items-end justify-between gap-2 pt-4">
                  {charts.dailyVisits.map((day) => {
                    const heightPct = Math.max(4, Math.round((day.count / maxDaily) * 100));
                    return (
                      <div key={day.date} className="flex-1 flex flex-col items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-cyan-400">
                          {day.count}
                        </span>
                        <div className="w-full h-36 flex items-end">
                          <div
                            className="w-full rounded-t-xl bg-brand-gradient transition-all duration-500"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-muted-foreground">{day.date}</span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Mobile vs Desktop</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-cyan-400" /> Mobile
                    </span>
                    <span className="font-bold tabular-nums">{mobilePct}% ({charts.devices.mobile})</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2">
                      <Monitor className="h-4 w-4 text-emerald-400" /> Desktop
                    </span>
                    <span className="font-bold tabular-nums">{desktopPct}% ({charts.devices.desktop})</span>
                  </div>
                  <div className="h-3 w-full rounded-full overflow-hidden flex bg-secondary">
                    <div className="bg-cyan-400 h-full" style={{ width: `${mobilePct}%` }} />
                    <div className="bg-emerald-400 h-full" style={{ width: `${desktopPct}%` }} />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Traffic Sources</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs sm:text-sm">
                  {charts.sources.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No visits recorded yet.</p>
                  ) : (
                    charts.sources.map((s) => (
                      <div key={s.source} className="flex items-center justify-between">
                        <Badge variant="secondary">{s.source}</Badge>
                        <span className="font-bold tabular-nums">{s.count} visits</span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Tab 2: Users & Security */}
        {tab === "users" && (
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-lg">Users & Security ({filteredUsers.length})</CardTitle>
                <CardDescription>
                  Force Logout invalidates cookies instantaneously on the user&apos;s next request.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    className="pl-9 h-10 w-56"
                    placeholder="Search user, email, phone…"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>
                <select
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value as typeof userFilter)}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="ALL">All</option>
                  <option value="ACTIVE">Active Only</option>
                  <option value="BLOCKED">Blocked Only</option>
                  <option value="PENDING">Pending Approval</option>
                </select>
              </div>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-secondary/40 border-y border-border text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="text-left px-4 py-3">User</th>
                    <th className="text-left px-4 py-3">Mobile / Source</th>
                    <th className="text-left px-4 py-3">Type / Plan</th>
                    <th className="text-left px-4 py-3">Apps / Last Seen</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-4 py-3">Security Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{u.name}</p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-xs">{u.phone || "—"}</p>
                        <Badge variant="secondary" className="text-[10px] mt-0.5">{u.signupSource}</Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant={u.isReturningUser ? "info" : "success"} className="text-[10px]">
                            {u.isReturningUser ? `Returning (${u.loginCount})` : "New"}
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">{u.planTier}</Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        <p className="font-semibold text-foreground">{u.appsUsed} / 10</p>
                        <p>{formatDateTime(u.lastSeenAt)}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {u.isBlocked ? (
                          <Badge variant="destructive">Blocked</Badge>
                        ) : (
                          <Badge
                            variant={
                              u.approvalStatus === "PENDING_APPROVAL"
                                ? "warning"
                                : u.approvalStatus === "REJECTED"
                                  ? "destructive"
                                  : "success"
                            }
                          >
                            {u.approvalStatus.replace(/_/g, " ")}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === `${u.id}:FORCE_LOGOUT`}
                          onClick={() => void runUserAction(u.id, "FORCE_LOGOUT")}
                        >
                          <LogOut className="h-3.5 w-3.5 text-amber-400" /> Force Logout
                        </Button>
                        {u.isBlocked ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === `${u.id}:UNBLOCK`}
                            onClick={() => void runUserAction(u.id, "UNBLOCK")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Unblock
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyId === `${u.id}:BLOCK`}
                            onClick={() => void runUserAction(u.id, "BLOCK", "Suspended by owner")}
                          >
                            <Ban className="h-3.5 w-3.5" /> Block
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 3: Pending Approvals */}
        {tab === "approvals" && (
          <div className="space-y-4">
            <Card className="border-cyan-500/30 bg-cyan-500/5">
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-cyan-400">{gate.badgeText}</span>
                <span className="text-muted-foreground">
                  Mode: <code className="font-mono text-foreground">{gate.mode}</code> • Starts: {gate.startsAtLabel}
                </span>
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="text-lg">Payment Approval Queue ({pendingUsers.length})</CardTitle>
                <CardDescription>
                  Review submitted UPI UTR / Razorpay Payment IDs and Approve or Reject access.
                </CardDescription>
              </CardHeader>
              {pendingUsers.length === 0 ? (
                <CardContent className="pb-10 text-sm text-muted-foreground">
                  No users are currently waiting for manual approval.
                </CardContent>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-secondary/40 border-y border-border text-[11px] uppercase text-muted-foreground">
                      <tr>
                        <th className="text-left px-4 py-3">User</th>
                        <th className="text-left px-4 py-3">Mobile</th>
                        <th className="text-left px-4 py-3">Payment Ref / UTR</th>
                        <th className="text-left px-4 py-3">Status</th>
                        <th className="text-left px-4 py-3">Signed Up</th>
                        <th className="text-right px-4 py-3">Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pendingUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold">{u.name}</p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </td>
                          <td className="px-4 py-3 text-xs">{u.phone || "—"}</td>
                          <td className="px-4 py-3 font-mono text-xs text-cyan-400">
                            {u.paymentRef || "Not submitted yet"}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={u.approvalStatus === "REJECTED" ? "destructive" : "warning"}>
                              {u.approvalStatus.replace(/_/g, " ")}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {formatDateTime(u.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                            <Button
                              size="sm"
                              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                              disabled={busyId === `${u.id}:APPROVE`}
                              onClick={() => void runUserAction(u.id, "APPROVE")}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={busyId === `${u.id}:REJECT`}
                              onClick={() => void runUserAction(u.id, "REJECT", "Payment ref not verified")}
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Tab 4: Activity & Abuse Log */}
        {tab === "logs" && (
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-lg">Activity & Abuse Log ({filteredLogs.length})</CardTitle>
                <CardDescription>
                  Highlights repeated LIMIT_HIT events, FORCE_LOGOUT, BLOCKED, and payment submissions.
                </CardDescription>
              </div>
              <select
                value={logFilter}
                onChange={(e) => setLogFilter(e.target.value)}
                className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium"
              >
                <option value="ALL">All Events</option>
                <option value="FLAGGED">Flagged / Abuse Only</option>
                <option value="SIGNUP">SIGNUP</option>
                <option value="LOGIN">LOGIN</option>
                <option value="FORCE_LOGOUT">FORCE_LOGOUT</option>
                <option value="LIMIT_HIT">LIMIT_HIT</option>
                <option value="PAYMENT_SUBMITTED">PAYMENT_SUBMITTED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="APPLIED_JOB">APPLIED_JOB</option>
              </select>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-secondary/40 border-y border-border text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="text-left px-4 py-3">Timestamp</th>
                    <th className="text-left px-4 py-3">Event</th>
                    <th className="text-left px-4 py-3">User Email</th>
                    <th className="text-left px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredLogs.map((l) => (
                    <tr
                      key={l.id}
                      className={l.repeatedLimitHit ? "bg-rose-500/10" : ""}
                    >
                      <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(l.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Badge
                          variant={
                            ["LIMIT_HIT", "BLOCKED", "REJECTED"].includes(l.event)
                              ? "destructive"
                              : ["FORCE_LOGOUT", "PAYMENT_SUBMITTED"].includes(l.event)
                                ? "warning"
                                : ["APPROVED", "SIGNUP", "APPLIED_JOB"].includes(l.event)
                                  ? "success"
                                  : "secondary"
                          }
                        >
                          {l.event}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-medium">{l.email}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {l.details}
                        {l.repeatedLimitHit && (
                          <span className="ml-2 text-rose-400 font-bold">(Repeated Limit Hit)</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
