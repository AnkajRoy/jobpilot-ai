"use client";

import * as React from "react";
import { Download, Loader2, Plus, RefreshCw, Search, Shield, Tag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatInr, type PlanTier } from "@/lib/plans";
import { formatDate } from "@/lib/utils";

export interface AdminOverviewDto {
  sheetConfigured?: boolean;
  metrics: {
    totalUsers: number;
    proSubscribers: number;
    careerMaxSubscribers: number;
    mrrInr: number;
    totalRevenueInr: number;
    totalResumes: number;
    totalApplications: number;
  };
  users: Array<{
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    isReturningUser?: boolean;
    loginCount?: number;
    signupSource?: string | null;
    role: string;
    planTier: PlanTier;
    planExpiresAt: string | null;
    createdAt: string;
    resumesCount: number;
    applicationsCount: number;
  }>;
  coupons: Array<{
    id: string;
    code: string;
    discountPercent: number;
    maxUses: number;
    usedCount: number;
    isActive: boolean;
  }>;
}

export function AdminDashboard({ initial }: { initial: AdminOverviewDto }) {
  const [data, setData] = React.useState<AdminOverviewDto>(initial);
  const [query, setQuery] = React.useState("");
  const [updatingUser, setUpdatingUser] = React.useState<string | null>(null);
  const [syncingSheet, setSyncingSheet] = React.useState(false);
  const [newCode, setNewCode] = React.useState("");
  const [newPct, setNewPct] = React.useState(20);
  const [newMax, setNewMax] = React.useState(500);
  const [creatingCoupon, setCreatingCoupon] = React.useState(false);

  const reload = async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  };

  const handleSyncSheet = async () => {
    setSyncingSheet(true);
    try {
      const res = await fetch("/api/admin/sync-sheet", { method: "POST" });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error ?? "Google Sheet sync unavailable.");
        return;
      }
      toast.success(`Synced ${d.userCount} user(s) to Google Sheet!`);
    } catch {
      toast.error("Network error syncing Google Sheet.");
    } finally {
      setSyncingSheet(false);
    }
  };

  const setPlan = async (userId: string, planTier: PlanTier) => {
    setUpdatingUser(userId);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, planTier, durationDays: 30 }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error ?? "Update failed");
        return;
      }
      toast.success(`Updated user plan to ${planTier}`);
      await reload();
    } finally {
      setUpdatingUser(null);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCoupon(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode.trim().toUpperCase(),
          discountPercent: Number(newPct),
          maxUses: Number(newMax),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error ?? "Could not create coupon");
        return;
      }
      setNewCode("");
      toast.success(`Created promo code ${d.coupon.code}`);
      await reload();
    } finally {
      setCreatingCoupon(false);
    }
  };

  const toggleCoupon = async (id: string, isActive: boolean) => {
    const res = await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    if (res.ok) {
      toast.success(isActive ? "Coupon activated" : "Coupon paused");
      await reload();
    }
  };

  const filteredUsers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        (u.phone ?? "").toLowerCase().includes(q) ||
        (u.signupSource ?? "").toLowerCase().includes(q)
    );
  }, [data.users, query]);

  const { metrics } = data;
  const kpis = [
    { label: "Total Users", value: metrics.totalUsers, color: "text-foreground" },
    { label: "Pro Subscribers", value: metrics.proSubscribers, color: "text-cyan-400" },
    { label: "Career Max", value: metrics.careerMaxSubscribers, color: "text-amber-400" },
    { label: "MRR (Est.)", value: formatInr(metrics.mrrInr), color: "text-emerald-400" },
    { label: "Total Collected", value: formatInr(metrics.totalRevenueInr), color: "text-emerald-400" },
    { label: "Resumes / Apps", value: `${metrics.totalResumes} / ${metrics.totalApplications}`, color: "text-foreground" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">
            <Shield className="h-3.5 w-3.5" /> ScriptWise Creator Admin
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">SaaS Metrics & Live Tracking</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor MRR, sync live user logs to Google Sheets, grant plans, and manage promo codes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleSyncSheet()}
            disabled={syncingSheet}
            className="border-emerald-500/40 hover:bg-emerald-500/10"
          >
            {syncingSheet ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 text-emerald-400" />
            )}
            Sync All Users to Google Sheet Now
          </Button>
          <a href="/api/admin/export-users">
            <Button variant="outline">
              <Download className="h-4 w-4" /> Users CSV
            </Button>
          </a>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {k.label}
              </p>
              <p className={`text-xl font-extrabold tabular-nums mt-1 ${k.color}`}>{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* User Management */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg">Users ({filteredUsers.length})</CardTitle>
            <CardDescription>
              Tracks mobile number, New vs Returning status, referral source (?ref=ig/yt), logins, and plan.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9 h-10"
              placeholder="Search email, phone, source…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/40 border-y border-border text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">User</th>
                <th className="text-left px-4 py-3">Mobile</th>
                <th className="text-left px-4 py-3">Type / Source</th>
                <th className="text-left px-4 py-3">Plan</th>
                <th className="text-left px-4 py-3">Usage</th>
                <th className="text-left px-4 py-3">Joined</th>
                <th className="text-right px-4 py-3">Quick Grant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs sm:text-sm">
              {filteredUsers.map((u) => {
                const isRet = u.isReturningUser || (u.loginCount ?? 1) > 1;
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-muted-foreground">
                      {u.phone || "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={isRet ? "info" : "success"}>
                          {isRet ? `Returning (${u.loginCount ?? 2})` : "New"}
                        </Badge>
                        <Badge variant="secondary">{u.signupSource || "direct"}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          u.planTier === "CAREER_MAX"
                            ? "warning"
                            : u.planTier === "PRO"
                              ? "info"
                              : "secondary"
                        }
                      >
                        {u.planTier}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {u.resumesCount} res • {u.applicationsCount} apps
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      {updatingUser === u.id ? (
                        <Loader2 className="h-4 w-4 animate-spin inline" />
                      ) : (
                        <>
                          <Button size="sm" variant="outline" onClick={() => void setPlan(u.id, "FREE")}>
                            Free
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => void setPlan(u.id, "PRO")}>
                            Pro
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => void setPlan(u.id, "CAREER_MAX")}>
                            Max
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Promo Code Manager */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Tag className="h-5 w-5 text-cyan-400" />
            Audience Promo Codes
          </CardTitle>
          <CardDescription>Create discount codes for @stackbyankaj YouTube & Instagram drops.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleCreateCoupon} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <Input
              placeholder="CODE (e.g. REEL25)"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              required
              className="uppercase"
            />
            <Input
              type="number"
              min={1}
              max={90}
              value={newPct}
              onChange={(e) => setNewPct(Number(e.target.value))}
              placeholder="Discount %"
              required
            />
            <Input
              type="number"
              min={1}
              max={100000}
              value={newMax}
              onChange={(e) => setNewMax(Number(e.target.value))}
              placeholder="Max Uses"
              required
            />
            <Button type="submit" disabled={creatingCoupon} className="bg-brand-gradient text-slate-950 font-bold">
              {creatingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Create Code
            </Button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.coupons.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-border bg-secondary/40 p-3.5 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-mono font-bold text-sm">{c.code}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.discountPercent}% off • {c.usedCount}/{c.maxUses} used
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={c.isActive ? "outline" : "secondary"}
                  onClick={() => void toggleCoupon(c.id, !c.isActive)}
                >
                  {c.isActive ? "Active" : "Paused"}
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
