"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCheck,
  Compass,
  ExternalLink,
  Filter,
  Loader2,
  MapPin,
  Play,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ScoreRing } from "@/components/score-ring";
import { UpgradeModal, type UpgradeModalInfo } from "@/components/upgrade-modal";
import { truncate } from "@/lib/utils";

export interface JobDto {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  source: string;
  applyUrl: string;
  descriptionSnippet: string;
  matchScore: number;
  matchReason: string;
  matchedSkills: string[];
  missingSkills: string[];
  salaryText: string;
  postedText: string;
  approved: boolean;
  applicationStatus: string | null;
  createdAt: string;
}

interface BoardLink {
  label: string;
  url: string;
}

export function JobsWorkspace({
  initialJobs,
  hasActiveResume,
  defaultRole,
  defaultLocation,
  boardLinks,
  geminiConfigured,
  applicationQuota,
}: {
  initialJobs: JobDto[];
  hasActiveResume: boolean;
  defaultRole: string;
  defaultLocation: string;
  boardLinks: BoardLink[];
  geminiConfigured: boolean;
  applicationQuota?: {
    limit: number | null;
    trackedUsed: number;
    launchActive: boolean;
  };
}) {
  const router = useRouter();
  const [jobs, setJobs] = React.useState<JobDto[]>(initialJobs);
  const [discovering, setDiscovering] = React.useState(false);
  const [startingQueue, setStartingQueue] = React.useState(false);
  const [roleOverride, setRoleOverride] = React.useState(defaultRole);
  const [location, setLocation] = React.useState(defaultLocation);
  const [workMode, setWorkMode] = React.useState<"ANY" | "REMOTE" | "HYBRID" | "ONSITE">("ANY");
  const [minMatch, setMinMatch] = React.useState(40);
  const [lastSources, setLastSources] = React.useState<string[]>([]);
  const [directLinks, setDirectLinks] = React.useState<BoardLink[]>(boardLinks);
  const [upgradeInfo, setUpgradeInfo] = React.useState<UpgradeModalInfo>({ open: false });

  // Local review filters
  const [searchQuery, setSearchQuery] = React.useState("");
  const [filterSource, setFilterSource] = React.useState("ALL");
  const [filterMode, setFilterMode] = React.useState("ALL");
  const [filterMinScore, setFilterMinScore] = React.useState(0);
  const [onlyApproved, setOnlyApproved] = React.useState(false);

  const sources = React.useMemo(
    () => Array.from(new Set(jobs.map((j) => j.source))).sort(),
    [jobs]
  );

  const filteredJobs = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((j) => {
      if (filterSource !== "ALL" && j.source !== filterSource) return false;
      if (filterMode !== "ALL" && j.workMode !== filterMode) return false;
      if (j.matchScore < filterMinScore) return false;
      if (onlyApproved && !j.approved) return false;
      if (
        q &&
        !`${j.title} ${j.company} ${j.location} ${j.matchedSkills.join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, searchQuery, filterSource, filterMode, filterMinScore, onlyApproved]);

  const approvedCount = React.useMemo(() => jobs.filter((j) => j.approved).length, [jobs]);

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasActiveResume) {
      toast.error("Please upload your resume first.");
      router.push("/resume");
      return;
    }
    setDiscovering(true);
    try {
      const res = await fetch("/api/jobs/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleOverride,
          location,
          workMode,
          minMatchScore: minMatch,
          includePublicApis: true,
          includeGeminiSearch: true,
          maxJobs: 24,
        }),
      });
      const data = await res.json();
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({ open: true, feature: data.feature, limit: data.limit, used: data.used, message: data.error });
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Job discovery failed.");
        return;
      }
      setLastSources(data.run.sourcesUsed ?? []);
      if (data.run.directBoardLinks?.length) {
        setDirectLinks(data.run.directBoardLinks);
      }
      // Refresh full job list from API
      const listRes = await fetch("/api/jobs");
      const listData = await listRes.json();
      if (listRes.ok && Array.isArray(listData.jobs)) {
        setJobs(listData.jobs);
      }
      toast.success(
        data.run.totalFound > 0
          ? `Found ${data.run.totalFound} matching jobs with direct apply links!`
          : "No live listings returned for that exact filter. Try widening location or using direct board links below."
      );
    } catch {
      toast.error("Network error during job discovery.");
    } finally {
      setDiscovering(false);
    }
  };

  const toggleApprove = async (job: JobDto) => {
    const next = !job.approved;
    setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, approved: next } : j)));
    const res = await fetch("/api/jobs/approve", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobIds: [job.id], approved: next }),
    });
    if (!res.ok) {
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, approved: !next } : j)));
      const data = await res.json().catch(() => ({}));
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({
          open: true,
          feature: data.feature,
          limit: data.limit,
          used: data.used,
          message: data.error,
        });
        return;
      }
      toast.error(data.error ?? "Could not update approval.");
    }
  };

  const approveHighMatches = async (threshold = 75) => {
    const remainingSlots =
      applicationQuota?.limit !== null && applicationQuota?.limit !== undefined
        ? Math.max(0, applicationQuota.limit - Math.max(approvedCount, applicationQuota.trackedUsed))
        : null;
    if (remainingSlots === 0 && applicationQuota?.limit !== null && applicationQuota?.limit !== undefined) {
      setUpgradeInfo({
        open: true,
        feature: "approvedJobs",
        limit: applicationQuota.limit,
        used: Math.max(approvedCount, applicationQuota.trackedUsed),
        message: applicationQuota.launchActive
          ? `You've reached your ${applicationQuota.limit} free launch applications! Upgrade to Pro to unlock more, or come back after Jan 7, 2027.`
          : `You've reached your ${applicationQuota.limit} application limit. Upgrade to Pro to approve more jobs.`,
      });
      return;
    }

    const candidates = jobs.filter((j) => j.matchScore >= threshold && !j.approved).map((j) => j.id);
    const targets = remainingSlots !== null ? candidates.slice(0, remainingSlots) : candidates;
    if (targets.length === 0) {
      toast.info(`All jobs scoring ≥ ${threshold}% are already approved.`);
      return;
    }
    const res = await fetch("/api/jobs/approve", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobIds: targets, approved: true }),
    });
    if (res.ok) {
      setJobs((prev) =>
        prev.map((j) => (targets.includes(j.id) ? { ...j, approved: true } : j))
      );
      toast.success(`Approved ${targets.length} high-match jobs (≥ ${threshold}%)`);
    } else {
      const data = await res.json().catch(() => ({}));
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({
          open: true,
          feature: data.feature,
          limit: data.limit,
          used: data.used,
          message: data.error,
        });
        return;
      }
      toast.error(data.error ?? "Bulk approval failed.");
    }
  };

  const startSequentialQueue = async () => {
    if (approvedCount === 0) {
      toast.error("Approve at least one job before starting the queue.");
      return;
    }
    setStartingQueue(true);
    try {
      const res = await fetch("/api/apply/queue/start", { method: "POST" });
      const data = await res.json();
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({ open: true, feature: data.feature, limit: data.limit, used: data.used, message: data.error });
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Unable to start apply queue.");
        return;
      }
      toast.success(`Sequential Apply Queue started for ${data.session.totalJobs} job(s)!`);
      router.push("/apply");
      router.refresh();
    } catch {
      toast.error("Network error starting queue.");
    } finally {
      setStartingQueue(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Discover & Approve Jobs</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review matched roles with direct apply links, approve the best fits, and launch the sequential queue.
          </p>
        </div>
        <Button
          onClick={startSequentialQueue}
          disabled={startingQueue || approvedCount === 0}
          className="w-full sm:w-auto min-h-[44px]"
        >
          {startingQueue ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Start Apply Queue ({approvedCount})
        </Button>
      </div>

      {/* Discovery Form */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-primary" />
            Multi-Source Live Search
          </CardTitle>
          <CardDescription>
            Searches Remotive, Arbeitnow{geminiConfigured ? ", and Gemini Google Search Grounding (LinkedIn, Greenhouse, Lever, Ashby, Naukri, Indeed, Wellfound)" : " (add GEMINI_API_KEY to enable live Search Grounding across LinkedIn, Greenhouse, Lever, Ashby, Naukri & Indeed)"}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!hasActiveResume && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span>Upload your resume first so JobPilot AI can score matches against your exact skills.</span>
              <Link href="/resume">
                <Button size="sm" variant="outline">
                  Upload Resume
                </Button>
              </Link>
            </div>
          )}
          <form onSubmit={handleDiscover} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="roleOverride">Target Role</Label>
              <Input
                id="roleOverride"
                placeholder="Senior Full-Stack Engineer"
                value={roleOverride}
                onChange={(e) => setRoleOverride(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="locationInput">Location</Label>
              <Input
                id="locationInput"
                placeholder="Remote / Bengaluru"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="workModeSelect">Work Mode</Label>
              <select
                id="workModeSelect"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as typeof workMode)}
                className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ANY">Any</option>
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">Onsite</option>
              </select>
            </div>
            <Button type="submit" disabled={discovering || !hasActiveResume} className="min-h-[44px]">
              {discovering ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Searching…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Find Jobs
                </>
              )}
            </Button>
          </form>

          {lastSources.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium">Sources fetched:</span>
              {lastSources.map((s) => (
                <Badge key={s} variant="secondary">
                  {s}
                </Badge>
              ))}
            </div>
          )}

          {/* Direct search launchers across major boards */}
          <div className="pt-2 border-t border-border">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Quick direct board searches for &ldquo;{roleOverride || defaultRole || "Engineer"}&rdquo;:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {directLinks.map((board) => (
                <a
                  key={board.label}
                  href={board.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/50 hover:bg-secondary px-3 py-1.5 text-xs font-medium transition-colors"
                >
                  {board.label}
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live Free Launch / Quota Bar */}
      {applicationQuota?.limit !== null && applicationQuota?.limit !== undefined && (() => {
        const used = Math.max(approvedCount, applicationQuota.trackedUsed);
        const limit = applicationQuota.limit;
        const remaining = Math.max(0, limit - used);
        const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
        return (
          <div className="rounded-2xl border border-cyan-500/35 bg-cyan-500/5 p-3.5 sm:p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-semibold">
                Applications:{" "}
                <span className="text-cyan-400 tabular-nums">
                  {used} / {limit}
                </span>{" "}
                {applicationQuota.launchActive ? "free used" : "used"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  remaining === 0
                    ? "bg-amber-400/20 text-amber-400"
                    : "bg-emerald-500/15 text-emerald-400"
                }`}
              >
                {remaining === 0
                  ? "Limit reached — Upgrade to Pro"
                  : `Select up to ${remaining} more`}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  remaining === 0 ? "bg-amber-400" : "bg-brand-gradient"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })()}

      {/* Filter & Bulk Approval Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9 h-10"
              placeholder="Filter role, company, skill…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by source"
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium"
          >
            <option value="ALL">All Sources</option>
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by work mode"
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium"
          >
            <option value="ALL">All Modes</option>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
            <option value="ONSITE">Onsite</option>
          </select>
          <select
            aria-label="Minimum match score"
            value={String(filterMinScore)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setFilterMinScore(v);
              setMinMatch(Math.max(40, v));
            }}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium"
          >
            <option value="0">Any Match %</option>
            <option value="60">≥ 60%</option>
            <option value="75">≥ 75%</option>
            <option value="85">≥ 85%</option>
          </select>
          <button
            type="button"
            onClick={() => setOnlyApproved((v) => !v)}
            className={`h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              onlyApproved
                ? "border-primary bg-primary/10 text-primary"
                : "border-input bg-background text-muted-foreground"
            }`}
          >
            <Filter className="h-3.5 w-3.5" /> Approved ({approvedCount})
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => approveHighMatches(75)}
          className="min-h-[40px]"
        >
          <CheckCheck className="h-4 w-4 text-emerald-500" />
          Approve All ≥ 75%
        </Button>
      </div>

      {/* Job Cards List (Mobile-First, Responsive 2-col on wide desktop) */}
      {filteredJobs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <Compass className="h-10 w-10 text-muted-foreground mx-auto opacity-60" />
            <p className="font-semibold">No jobs match your current view</p>
            <p className="text-sm text-muted-foreground">
              Click &ldquo;Find Jobs&rdquo; above to search live job boards, or loosen your filters.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredJobs.map((job) => (
            <Card
              key={job.id}
              className={`transition-all ${
                job.approved ? "ring-2 ring-primary/40 border-primary/40" : "hover:border-primary/30"
              }`}
            >
              <CardContent className="p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="pt-1">
                      <Checkbox
                        checked={job.approved}
                        onCheckedChange={() => void toggleApprove(job)}
                        aria-label={`Approve ${job.title} at ${job.company}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base leading-snug">{job.title}</h3>
                      <p className="text-sm text-muted-foreground font-medium truncate">
                        {job.company}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {job.location}
                        </span>
                        {job.salaryText && <span>{job.salaryText}</span>}
                        {job.postedText && <span>{job.postedText}</span>}
                      </div>
                    </div>
                  </div>
                  <ScoreRing score={job.matchScore} size={54} />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="info">{job.source}</Badge>
                  <Badge variant="secondary">{job.workMode}</Badge>
                  {job.applicationStatus && (
                    <Badge
                      variant={
                        job.applicationStatus === "APPLIED"
                          ? "success"
                          : job.applicationStatus === "FAILED"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {job.applicationStatus.replace("_", " ")}
                    </Badge>
                  )}
                </div>

                <p className="text-xs text-foreground/85 leading-relaxed">
                  <span className="font-semibold text-primary">Match insight:</span>{" "}
                  {job.matchReason || truncate(job.descriptionSnippet, 150)}
                </p>

                <div className="flex flex-wrap gap-1">
                  {job.matchedSkills.slice(0, 5).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-medium"
                    >
                      ✓ {skill}
                    </span>
                  ))}
                  {job.missingSkills.slice(0, 3).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[11px] font-medium"
                    >
                      △ {skill}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <a
                    href={job.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline min-h-[40px]"
                  >
                    Direct Apply Link
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <Button
                    type="button"
                    size="sm"
                    variant={job.approved ? "default" : "outline"}
                    onClick={() => void toggleApprove(job)}
                    className="min-h-[38px]"
                  >
                    {job.approved ? "Approved ✓" : "Approve"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <UpgradeModal info={upgradeInfo} onClose={() => setUpgradeInfo({ open: false })} />
    </div>
  );
}
