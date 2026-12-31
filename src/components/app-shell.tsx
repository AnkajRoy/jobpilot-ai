"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckCircle2,
  Compass,
  CreditCard,
  Crown,
  FileText,
  Home,
  LogOut,
  Menu,
  Play,
  Settings,
  Shield,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLogo } from "@/components/BrandLogo";
import { PendingApprovalScreen } from "@/components/pending-approval";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Home", icon: Home },
  { href: "/resume", label: "Resume & Profile", shortLabel: "Resume", icon: FileText },
  { href: "/jobs", label: "Discover Jobs", shortLabel: "Jobs", icon: Compass },
  { href: "/apply", label: "Sequential Apply", shortLabel: "Apply", icon: Play },
  { href: "/applications", label: "Applied Tracker", shortLabel: "Applied", icon: CheckCircle2 },
];

const SECONDARY_NAV: NavItem[] = [
  { href: "/pricing", label: "Plans & Pricing", shortLabel: "Pricing", icon: Crown },
  { href: "/billing", label: "Billing & Receipts", shortLabel: "Billing", icon: CreditCard },
  { href: "/settings", label: "Settings & Usage", shortLabel: "Settings", icon: Settings },
];

interface AppShellProps {
  children: React.ReactNode;
  user: {
    name: string;
    email: string;
    isGuest?: boolean;
    role?: string;
    planTier?: string;
    approvalStatus?: string;
    paymentRef?: string | null;
  } | null;
}

export function AppShell({ children, user }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const planTier = user?.planTier ?? "FREE";
  const isAdmin = user?.role === "ADMIN";
  const approvalBlocked =
    Boolean(user) &&
    !user?.isGuest &&
    !isAdmin &&
    pathname !== "/pricing" &&
    pathname !== "/billing" &&
    (user?.approvalStatus === "PENDING_APPROVAL" || user?.approvalStatus === "REJECTED");

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  };

  if (approvalBlocked && user) {
    return (
      <PendingApprovalScreen
        email={user.email}
        status={user.approvalStatus ?? "PENDING_APPROVAL"}
        existingRef={user.paymentRef ?? null}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-border bg-card/70 backdrop-blur">
        <div className="flex items-center px-5 h-16 border-b border-border">
          <Link href="/dashboard" className="min-w-0">
            <BrandLogo variant="full" size={34} />
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {PRIMARY_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all min-h-[42px]",
                  active
                    ? "bg-brand-gradient text-slate-950 font-semibold shadow-sm shadow-cyan-500/20"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-border space-y-1">
            <p className="px-3.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Account
            </p>
            {SECONDARY_NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors min-h-[40px]",
                    active
                      ? "bg-secondary text-foreground font-semibold"
                      : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                href="/admin"
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors min-h-[40px]",
                  pathname === "/admin"
                    ? "bg-amber-500/15 text-amber-400 font-semibold"
                    : "text-amber-500/90 hover:bg-amber-500/10"
                )}
              >
                <Shield className="h-4 w-4 shrink-0" />
                <span>Creator Admin</span>
              </Link>
            )}
          </div>
        </nav>

        <div className="p-3 border-t border-border space-y-2.5">
          {/* Compact Plan Card */}
          <div className="rounded-xl border border-border bg-secondary/50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Current Plan
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                  planTier === "CAREER_MAX"
                    ? "bg-amber-500/20 text-amber-400"
                    : planTier === "PRO"
                      ? "bg-cyan-500/20 text-cyan-400"
                      : "bg-slate-500/20 text-muted-foreground"
                )}
              >
                {planTier !== "FREE" && <Zap className="h-2.5 w-2.5" />}
                {planTier.replace("_", " ")}
              </span>
            </div>
            {planTier === "FREE" ? (
              <Link href="/pricing" className="block">
                <button
                  type="button"
                  className="w-full rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs py-1.5 transition-colors inline-flex items-center justify-center gap-1"
                >
                  <Zap className="h-3 w-3 fill-current" /> Upgrade to Pro
                </button>
              </Link>
            ) : (
              <Link
                href="/billing"
                className="text-[11px] text-cyan-500 hover:underline font-medium block"
              >
                Manage subscription →
              </Link>
            )}
          </div>

          {user && (
            <div className="px-2.5 py-1.5 rounded-xl">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold truncate">{user.name}</p>
                {user.isGuest && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                    Demo
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
            </div>
          )}

          <div className="flex items-center justify-between px-1">
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-muted-foreground">
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 border-b border-border bg-background/90 backdrop-blur">
        <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
          <BrandLogo variant="compact" size={28} />
          {user?.isGuest && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 shrink-0">
              Demo
            </span>
          )}
        </Link>
        <div className="flex items-center gap-1">
          {planTier === "FREE" && (
            <Link href="/pricing">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 text-slate-950 px-2.5 py-1 text-[10px] font-bold">
                <Zap className="h-2.5 w-2.5 fill-current" /> Pro
              </span>
            </Link>
          )}
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setSidebarOpen(false)}>
          <div
            className="absolute right-0 top-0 bottom-0 w-72 bg-card border-l border-border p-4 flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <BrandLogo variant="compact" size={28} />
                <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              {user && (
                <div className="p-3 rounded-xl bg-secondary/70 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold truncate">{user.name}</p>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400">
                      {planTier.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
              )}
              <nav className="space-y-1">
                {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium min-h-[44px]",
                        active
                          ? "bg-brand-gradient text-slate-950 font-semibold"
                          : "text-foreground hover:bg-secondary"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setSidebarOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium min-h-[44px] text-amber-400 hover:bg-amber-500/10"
                  >
                    <Shield className="h-4 w-4" />
                    Creator Admin
                  </Link>
                )}
              </nav>
            </div>
            <Button variant="outline" onClick={handleLogout} className="w-full min-h-[44px] mt-4">
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-card/95 backdrop-blur safe-area-bottom"
      >
        <div className="grid grid-cols-5 h-16">
          {PRIMARY_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] transition-colors",
                  active ? "text-cyan-500 dark:text-cyan-400" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "stroke-[2.5]")} />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
