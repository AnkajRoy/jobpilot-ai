"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ScoreRing } from "@/components/score-ring";
import { UpgradeModal, type UpgradeModalInfo } from "@/components/upgrade-modal";

export interface QueueItemDto {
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
  application: {
    id: string;
    status: string;
    tailoredCoverLetter: string;
    recruiterNote: string;
    customAnswers: Array<{ question: string; answer: string }>;
    method: string;
    notes: string;
    appliedAt: string | null;
  } | null;
}

export interface QueueSessionDto {
  id: string;
  totalJobs: number;
  currentIndex: number;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface CopyProfileDto {
  fullName: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  currentLocation: string;
  noticePeriod: string;
  expectedSalary: string;
}

function isProtectedPlatform(url: string, source: string): boolean {
  const s = `${url} ${source}`.toLowerCase();
  return s.includes("linkedin.com") || s.includes("indeed.") || s.includes("naukri.com");
}

export function ApplyStudio({
  initialSession,
  initialItems,
  initialProfile,
  approvedUnstartedCount,
  quota,
}: {
  initialSession: QueueSessionDto | null;
  initialItems: QueueItemDto[];
  initialProfile: CopyProfileDto | null;
  approvedUnstartedCount: number;
  quota?: {
    launchActive: boolean;
    applicationsUsed: number;
    applicationsLimit: number | null;
    kitsUsed: number;
    kitsLimit: number | null;
  };
}) {
  const [session, setSession] = React.useState<QueueSessionDto | null>(initialSession);
  const [items, setItems] = React.useState<QueueItemDto[]>(initialItems);
  const [profile] = React.useState<CopyProfileDto | null>(initialProfile);
  const [coverLetter, setCoverLetter] = React.useState("");
  const [recruiterNote, setRecruiterNote] = React.useState("");
  const [customAnswers, setCustomAnswers] = React.useState<
    Array<{ question: string; answer: string }>
  >([]);
  const [notes, setNotes] = React.useState("");
  const [generating, setGenerating] = React.useState(false);
  const [acting, setActing] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [upgradeInfo, setUpgradeInfo] = React.useState<UpgradeModalInfo>({ open: false });

  const activeItem =
    session && items.length > 0
      ? items[Math.min(session.currentIndex, items.length - 1)]
      : null;

  const refreshStatus = React.useCallback(async () => {
    const res = await fetch("/api/apply/queue/status", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setSession(data.session);
    setItems(data.items ?? []);
  }, []);

  // Load current job's cover letter/answers into editable fields when active job changes
  React.useEffect(() => {
    if (!activeItem) return;
    setCoverLetter(activeItem.application?.tailoredCoverLetter ?? "");
    setRecruiterNote(activeItem.application?.recruiterNote ?? "");
    setCustomAnswers(activeItem.application?.customAnswers ?? []);
    setNotes(activeItem.application?.notes ?? "");
  }, [activeItem?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const copyText = async (key: string, value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      toast.error("Clipboard blocked — please select and copy manually.");
    }
  };

  const handleStartQueue = async () => {
    setStarting(true);
    try {
      const res = await fetch("/api/apply/queue/start", { method: "POST" });
      const data = await res.json();
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({ open: true, feature: data.feature, limit: data.limit, used: data.used, message: data.error });
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Unable to start queue.");
        return;
      }
      await refreshStatus();
      toast.success("Sequential apply queue ready!");
    } catch {
      toast.error("Network error starting queue.");
    } finally {
      setStarting(false);
    }
  };

  const handleGenerateKit = async (regenerate = false) => {
    if (!activeItem) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/apply/generate-kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: activeItem.id, regenerate }),
      });
      const data = await res.json();
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({ open: true, feature: data.feature, limit: data.limit, used: data.used, message: data.error });
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Could not generate tailored kit.");
        return;
      }
      setCoverLetter(data.kit.coverLetter);
      setRecruiterNote(data.kit.recruiterNote);
      setCustomAnswers(data.kit.customAnswers ?? []);
      toast.success(
        data.cached
          ? "Loaded saved application kit."
          : data.source === "gemini"
            ? "Tailored kit generated with Gemini AI!"
            : "Tailored template kit generated (add GEMINI_API_KEY for AI rewriting)."
      );
    } catch {
      toast.error("Network error generating kit.");
    } finally {
      setGenerating(false);
    }
  };

  const handleAction = async (
    action: "PAUSE" | "RESUME" | "STOP" | "MARK_APPLIED" | "SKIP" | "MANUAL_REQUIRED" | "FAILED" | "PREV"
  ) => {
    if (!session) return;
    setActing(true);
    try {
      const res = await fetch("/api/apply/queue/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          jobId: activeItem?.id,
          action,
          notes,
          method: "GUIDED_MANUAL",
          tailoredCoverLetter: coverLetter,
          recruiterNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Action failed.");
        return;
      }
      await refreshStatus();
      if (action === "MARK_APPLIED") {
        toast.success(data.finished ? "All queued jobs completed! Check your Applied Tracker." : "Marked Applied ✓ — moving to next job");
      } else if (action === "SKIP") {
        toast.info("Skipped job — moving to next");
      } else if (action === "MANUAL_REQUIRED") {
        toast.warning("Flagged as Needs Manual Action");
      } else if (action === "FAILED") {
        toast.error("Marked Failed");
      }
    } catch {
      toast.error("Network error updating queue.");
    } finally {
      setActing(false);
    }
  };

  const completedCount = items.filter((i) =>
    ["APPLIED", "SKIPPED", "MANUAL_REQUIRED", "FAILED"].includes(i.application?.status ?? "")
  ).length;
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;
  const remaining = Math.max(0, items.length - completedCount);

  if (!session || items.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Sequential Apply Studio</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Process approved jobs one by one with tailored cover letters, 1-tap copy fields, and full human control.
          </p>
        </div>
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Play className="h-7 w-7" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-lg font-semibold">No active apply queue yet</h2>
              <p className="text-sm text-muted-foreground">
                {approvedUnstartedCount > 0
                  ? `You have ${approvedUnstartedCount} approved job(s) ready to launch.`
                  : "Approve jobs on the Discover page first, then come back to apply one by one."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {approvedUnstartedCount > 0 ? (
                <Button onClick={handleStartQueue} disabled={starting} size="lg">
                  {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  Launch Queue ({approvedUnstartedCount} Jobs)
                </Button>
              ) : (
                <Link href="/jobs">
                  <Button size="lg">Review & Approve Jobs</Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
        <UpgradeModal info={upgradeInfo} onClose={() => setUpgradeInfo({ open: false })} />
      </div>
    );
  }

  const profileFields = profile
    ? [
        { key: "name", label: "Full Name", value: profile.fullName },
        { key: "email", label: "Email", value: profile.email },
        { key: "phone", label: "Phone", value: profile.phone },
        { key: "linkedin", label: "LinkedIn", value: profile.linkedinUrl },
        { key: "github", label: "GitHub", value: profile.githubUrl },
        { key: "portfolio", label: "Portfolio", value: profile.portfolioUrl },
        { key: "location", label: "Location", value: profile.currentLocation },
        { key: "notice", label: "Notice Period", value: profile.noticePeriod },
        { key: "salary", label: "Expected Salary", value: profile.expectedSalary },
      ].filter((f) => f.value)
    : [];

  const copyAllProfile = () => {
    const text = profileFields.map((f) => `${f.label}: ${f.value}`).join("\n");
    void copyText("all", text, "All profile fields");
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Sequential Apply Studio</h1>
            <Badge
              variant={
                session.status === "COMPLETED"
                  ? "success"
                  : session.status === "PAUSED"
                    ? "warning"
                    : "default"
              }
            >
              {session.status}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Job {Math.min(session.currentIndex + 1, items.length)} of {items.length} •{" "}
            {completedCount} processed • ~{remaining * 2} min remaining
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session.status === "RUNNING" && (
            <Button variant="outline" size="sm" onClick={() => void handleAction("PAUSE")} disabled={acting}>
              <Pause className="h-4 w-4" /> Pause
            </Button>
          )}
          {session.status === "PAUSED" && (
            <Button variant="outline" size="sm" onClick={() => void handleAction("RESUME")} disabled={acting}>
              <Play className="h-4 w-4" /> Resume
            </Button>
          )}
          {session.status !== "COMPLETED" ? (
            <Button variant="outline" size="sm" onClick={() => void handleAction("STOP")} disabled={acting}>
              <Square className="h-3.5 w-3.5" /> End Queue
            </Button>
          ) : (
            <Link href="/applications">
              <Button size="sm">View Applied Tracker</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Live Launch Quota Bar */}
      {quota?.applicationsLimit !== null && quota?.applicationsLimit !== undefined && (
        <div className="rounded-2xl border border-cyan-500/35 bg-cyan-500/5 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="font-semibold">
            Applications:{" "}
            <span className="text-cyan-400 tabular-nums">
              {quota.applicationsUsed} / {quota.applicationsLimit}
            </span>{" "}
            {quota.launchActive ? "free used" : "used"}
          </span>
          {quota.kitsLimit !== null && (
            <span className="text-muted-foreground tabular-nums">
              Tailored AI Kits:{" "}
              <strong className="text-foreground">
                {quota.kitsUsed} / {quota.kitsLimit}
              </strong>
            </span>
          )}
        </div>
      )}

      {/* Progress Bar */}
      <Card>
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Queue Progress</span>
            <span className="tabular-nums text-primary">{progressPct}%</span>
          </div>
          <Progress value={progressPct} />
        </CardContent>
      </Card>

      {session.status === "COMPLETED" && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">Sequential queue finished!</p>
              <p className="text-xs text-muted-foreground">
                Review every applied company, status note, and CSV export inside your Applied Tracker.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            {approvedUnstartedCount > 0 && (
              <Button variant="outline" size="sm" onClick={handleStartQueue} disabled={starting}>
                Start New Batch ({approvedUnstartedCount})
              </Button>
            )}
            <Link href="/applications">
              <Button size="sm">Open Applied Tracker</Button>
            </Link>
          </div>
        </div>
      )}

      {activeItem && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Active Guided Apply Card */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="border-primary/30 shadow-md">
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="info">{activeItem.source}</Badge>
                    <Badge variant="secondary">{activeItem.workMode}</Badge>
                    {isProtectedPlatform(activeItem.applyUrl, activeItem.source) ? (
                      <Badge variant="warning">One-Tap Guided Manual</Badge>
                    ) : (
                      <Badge variant="success">Playwright-Assisted Compatible</Badge>
                    )}
                  </div>
                  <CardTitle className="text-xl">{activeItem.title}</CardTitle>
                  <CardDescription className="text-sm font-medium">
                    {activeItem.company} • {activeItem.location}
                  </CardDescription>
                </div>
                <ScoreRing score={activeItem.matchScore} size={62} />
              </CardHeader>

              <CardContent className="space-y-5">
                {isProtectedPlatform(activeItem.applyUrl, activeItem.source) && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Protected platform detected — use fast <strong>One-Tap Guided Apply</strong> below so you stay compliant with site Terms of Service and CAPTCHAs/2FA.
                    </span>
                  </div>
                )}

                <p className="text-sm text-muted-foreground">{activeItem.matchReason}</p>

                <div className="flex flex-wrap gap-2.5">
                  <a
                    href={activeItem.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[200px]"
                  >
                    <Button className="w-full min-h-[46px]" size="lg">
                      Open Direct Apply Form
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="min-h-[46px]"
                    onClick={() => void handleGenerateKit(Boolean(coverLetter))}
                    disabled={generating}
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : coverLetter ? (
                      <RefreshCw className="h-4 w-4" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-primary" />
                    )}
                    {coverLetter ? "Regenerate Kit" : "Generate Tailored Kit"}
                  </Button>
                </div>

                {/* Tailored Cover Letter */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="coverLetterBox">Tailored Cover Letter</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!coverLetter}
                      onClick={() => void copyText("cover", coverLetter, "Cover letter")}
                    >
                      {copiedKey === "cover" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <ClipboardCopy className="h-3.5 w-3.5" />
                      )}
                      Copy Letter
                    </Button>
                  </div>
                  <Textarea
                    id="coverLetterBox"
                    rows={7}
                    placeholder='Click "Generate Tailored Kit" to draft a crisp cover letter tailored to this role…'
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                  />
                </div>

                {/* Recruiter Note */}
                {recruiterNote && (
                  <div className="space-y-1.5 rounded-xl border border-border bg-secondary/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Short Recruiter DM / Intro
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void copyText("dm", recruiterNote, "Recruiter note")}
                      >
                        {copiedKey === "dm" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <ClipboardCopy className="h-3.5 w-3.5" />
                        )}
                        Copy
                      </Button>
                    </div>
                    <p className="text-sm">{recruiterNote}</p>
                  </div>
                )}

                {/* Tailored Q&A */}
                {customAnswers.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Tailored ATS Screening Answers
                    </p>
                    <div className="space-y-2">
                      {customAnswers.map((qa, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-border bg-background p-3 space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold">{qa.question}</p>
                            <button
                              type="button"
                              onClick={() => void copyText(`qa-${idx}`, qa.answer, "Answer")}
                              className="text-xs text-primary font-medium shrink-0 inline-flex items-center gap-1 hover:underline"
                            >
                              {copiedKey === `qa-${idx}` ? "Copied" : "Copy"}
                            </button>
                          </div>
                          <p className="text-xs text-muted-foreground">{qa.answer}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Notes & Status Transitions */}
                <div className="space-y-2 pt-3 border-t border-border">
                  <Label htmlFor="applyNotes">Notes (optional)</Label>
                  <Textarea
                    id="applyNotes"
                    rows={2}
                    placeholder="Referral name, confirmation ID, or follow-up reminder…"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <Button
                    type="button"
                    variant="success"
                    className="min-h-[46px]"
                    disabled={acting}
                    onClick={() => void handleAction("MARK_APPLIED")}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Applied
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[46px]"
                    disabled={acting}
                    onClick={() => void handleAction("MANUAL_REQUIRED")}
                  >
                    <AlertCircle className="h-4 w-4 text-amber-500" /> Manual
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[46px]"
                    disabled={acting}
                    onClick={() => void handleAction("SKIP")}
                  >
                    <SkipForward className="h-4 w-4" /> Skip
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[46px]"
                    disabled={acting}
                    onClick={() => void handleAction("FAILED")}
                  >
                    <XCircle className="h-4 w-4 text-destructive" /> Failed
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: One-Tap Copy Profile + Queue Order */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base">1-Tap Copy Fields</CardTitle>
                {profileFields.length > 0 && (
                  <Button type="button" variant="ghost" size="sm" onClick={copyAllProfile}>
                    Copy All
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                {profileFields.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Complete your <Link href="/resume" className="text-primary underline">Resume Profile</Link> for instant copy buttons.
                  </p>
                ) : (
                  profileFields.map((field) => (
                    <button
                      key={field.key}
                      type="button"
                      onClick={() => void copyText(field.key, field.value, field.label)}
                      className="w-full text-left flex items-center justify-between gap-2 rounded-xl border border-border hover:border-primary/50 hover:bg-accent/50 px-3 py-2 transition-colors min-h-[42px]"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {field.label}
                        </p>
                        <p className="text-xs font-medium truncate">{field.value}</p>
                      </div>
                      {copiedKey === field.key ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <ClipboardCopy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      )}
                    </button>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Up Next ({items.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 max-h-[340px] overflow-y-auto">
                {items.map((item, idx) => {
                  const status = item.application?.status ?? "QUEUED";
                  const isCurrent = idx === session.currentIndex && session.status !== "COMPLETED";
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                        isCurrent
                          ? "bg-primary/10 border border-primary/40"
                          : "bg-secondary/40 border border-transparent"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {idx + 1}. {item.company}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">{item.title}</p>
                      </div>
                      <Badge
                        variant={
                          status === "APPLIED"
                            ? "success"
                            : status === "IN_PROGRESS"
                              ? "default"
                              : status === "MANUAL_REQUIRED"
                                ? "warning"
                                : status === "FAILED"
                                  ? "destructive"
                                  : "secondary"
                        }
                        className="text-[10px] px-2 py-0"
                      >
                        {status.replace("_", " ")}
                      </Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
      <UpgradeModal info={upgradeInfo} onClose={() => setUpgradeInfo({ open: false })} />
    </div>
  );
}
