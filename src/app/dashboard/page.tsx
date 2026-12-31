import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  Play,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getUserEntitlements } from "@/lib/entitlements";
import {
  DEMO_STATIC_APPLICATIONS,
  DEMO_STATIC_JOBS,
  DEMO_STATIC_RESUME,
} from "@/lib/guest-preview";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScoreRing } from "@/components/score-ring";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const entitlements = await getUserEntitlements(user.id);
  const [activeResume, totalMatched, totalApproved, applications, topJobs, appliedCount, manualCount] =
    user.isGuest
      ? [
          { fileName: DEMO_STATIC_RESUME.fileName, atsScore: DEMO_STATIC_RESUME.atsScore },
          DEMO_STATIC_JOBS.length,
          DEMO_STATIC_JOBS.filter((j) => j.approved).length,
          DEMO_STATIC_APPLICATIONS.map((a) => ({
            id: a.id,
            status: a.status,
            appliedAt: new Date(a.appliedAt),
            updatedAt: new Date(a.updatedAt),
            job: a.job,
          })),
          DEMO_STATIC_JOBS.slice(0, 4),
          1,
          0,
        ]
      : await Promise.all([
          db.resume.findFirst({
            where: { userId: user.id, isActive: true },
            orderBy: { createdAt: "desc" },
          }),
          db.jobListing.count({ where: { userId: user.id } }),
          db.jobListing.count({ where: { userId: user.id, approved: true } }),
          db.application.findMany({
            where: { userId: user.id },
            include: {
              job: { select: { company: true, title: true, source: true, applyUrl: true } },
            },
            orderBy: { updatedAt: "desc" },
            take: 5,
          }),
          db.jobListing.findMany({
            where: { userId: user.id },
            orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
            take: 4,
          }),
          db.application.count({ where: { userId: user.id, status: "APPLIED" } }),
          db.application.count({ where: { userId: user.id, status: "MANUAL_REQUIRED" } }),
        ]);

  const steps = [
    {
      title: "1. Upload & Analyze Resume",
      desc: activeResume
        ? `${activeResume.fileName} (ATS ${activeResume.atsScore}%)`
        : "Extract skills, ATS score & target roles",
      done: Boolean(activeResume),
      href: "/resume",
      icon: FileText,
    },
    {
      title: "2. Discover & Match Jobs",
      desc: totalMatched > 0 ? `${totalMatched} roles discovered` : "Search live boards with direct links",
      done: totalMatched > 0,
      href: "/jobs",
      icon: Compass,
    },
    {
      title: "3. Approve Best Matches",
      desc: totalApproved > 0 ? `${totalApproved} roles approved` : "Pick roles before anything runs",
      done: totalApproved > 0,
      href: "/jobs",
      icon: CheckCircle2,
    },
    {
      title: "4. Run Sequential Apply",
      desc:
        appliedCount > 0
          ? `${appliedCount} ${appliedCount === 1 ? "company" : "companies"} applied`
          : "One-by-one guided or assisted apply",
      done: appliedCount > 0,
      href: "/apply",
      icon: Play,
    },
  ];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Your AI-powered sequential job hunting command center.
            </p>
          </div>
          <Link href={activeResume ? "/jobs" : "/resume"}>
            <Button className="w-full sm:w-auto min-h-[44px]">
              {activeResume ? "Find Matching Jobs" : "Upload Resume"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {/* Live Free Launch / Plan Counter */}
        {entitlements.limits.maxApplicationsTracked !== null && (
          <Card className="border-cyan-500/35 bg-cyan-500/5">
            <CardContent className="p-4 sm:p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-semibold">
                  Applications:{" "}
                  <span className="text-cyan-400 tabular-nums">
                    {Math.max(entitlements.usage.applicationsTracked, entitlements.usage.approvedJobs)} /{" "}
                    {entitlements.limits.maxApplicationsTracked}
                  </span>{" "}
                  {entitlements.launchActive ? "free used" : "used"}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant={entitlements.launchActive ? "info" : "secondary"}>
                    {entitlements.launchActive
                      ? `Free Launch ends ${entitlements.launch.endsAtLabel}`
                      : entitlements.planName}
                  </Badge>
                  <Link href="/pricing" className="text-xs font-semibold text-amber-400 hover:underline">
                    Upgrade →
                  </Link>
                </div>
              </div>
              <Progress
                value={Math.min(
                  100,
                  Math.round(
                    (Math.max(entitlements.usage.applicationsTracked, entitlements.usage.approvedJobs) /
                      Math.max(1, entitlements.limits.maxApplicationsTracked)) *
                      100
                  )
                )}
                indicatorClassName={
                  Math.max(entitlements.usage.applicationsTracked, entitlements.usage.approvedJobs) >=
                  entitlements.limits.maxApplicationsTracked
                    ? "bg-amber-400"
                    : "bg-brand-gradient"
                }
              />
            </CardContent>
          </Card>
        )}

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Card>
            <CardContent className="p-4 sm:p-5">
              <p className="text-xs font-medium text-muted-foreground">Active ATS Score</p>
              <p className="text-2xl sm:text-3xl font-bold mt-1 tabular-nums">
                {activeResume ? `${activeResume.atsScore}%` : "—"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 sm:p-5">
              <p className="text-xs font-medium text-muted-foreground">Jobs Matched</p>
              <p className="text-2xl sm:text-3xl font-bold text-primary mt-1 tabular-nums">
                {totalMatched}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 sm:p-5">
              <p className="text-xs font-medium text-muted-foreground">Companies Applied</p>
              <p className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {appliedCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 sm:p-5">
              <p className="text-xs font-medium text-muted-foreground">Needs Manual Action</p>
              <p className="text-2xl sm:text-3xl font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                {manualCount}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* 4-Step End-to-End Flow */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Your Job Hunt Flow</CardTitle>
            <CardDescription>Complete each step sequentially for high-conversion applications.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <Link
                  key={step.title}
                  href={step.href}
                  className={`rounded-2xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                    step.done
                      ? "border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10"
                      : "border-border hover:border-primary/40 hover:bg-secondary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                        step.done
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    {step.done && <Badge variant="success">Done</Badge>}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{step.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{step.desc}</p>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Top Matches */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Top Matched Jobs</CardTitle>
              <Link href="/jobs" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {topJobs.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  No jobs discovered yet. Upload a resume and search live roles.
                </p>
              ) : (
                topJobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{job.title}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {job.company} • {job.source}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <ScoreRing score={job.matchScore} size={42} />
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 w-9 rounded-lg border border-border flex items-center justify-center hover:bg-secondary"
                        aria-label={`Apply to ${job.company}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recent Tracker Activity */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Recent Applications</CardTitle>
              <Link href="/applications" className="text-xs font-medium text-primary hover:underline">
                Open tracker
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {applications.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  Start your sequential apply queue to track submissions here.
                </p>
              ) : (
                applications.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{app.job.company}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {app.job.title} • {formatDate(app.appliedAt ?? app.updatedAt)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        app.status === "APPLIED"
                          ? "success"
                          : app.status === "MANUAL_REQUIRED"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {app.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
