"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  FileText,
  Loader2,
  Save,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScoreRing } from "@/components/score-ring";
import { UpgradeModal, type UpgradeModalInfo } from "@/components/upgrade-modal";
import type { ResumeAnalysis } from "@/lib/validators";

export interface ProfileDto {
  fullName: string;
  phone: string;
  email: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  currentLocation: string;
  preferredLocations: string[];
  remotePreference: "REMOTE" | "HYBRID" | "ONSITE" | "ANY";
  expectedSalary: string;
  noticePeriod: string;
  targetRoles: string[];
}

export interface ResumeDto {
  id: string;
  fileName: string;
  atsScore: number;
  createdAt: string;
  analysis: ResumeAnalysis | null;
}

export function ResumeWorkspace({
  initialResume,
  initialProfile,
  geminiConfigured,
}: {
  initialResume: ResumeDto | null;
  initialProfile: ProfileDto;
  geminiConfigured: boolean;
}) {
  const [mode, setMode] = React.useState<"upload" | "paste">("upload");
  const [dragging, setDragging] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [pastedText, setPastedText] = React.useState("");
  const [resume, setResume] = React.useState<ResumeDto | null>(initialResume);
  const [analysisSource, setAnalysisSource] = React.useState<"gemini" | "heuristic" | null>(null);
  const [profile, setProfile] = React.useState<ProfileDto>(initialProfile);
  const [locationsText, setLocationsText] = React.useState(
    initialProfile.preferredLocations.join(", ")
  );
  const [rolesText, setRolesText] = React.useState(initialProfile.targetRoles.join(", "));
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [upgradeInfo, setUpgradeInfo] = React.useState<UpgradeModalInfo>({ open: false });
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/resumes/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({ open: true, feature: data.feature, limit: data.limit, used: data.used, message: data.error });
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Resume upload failed.");
        return;
      }
      applyUploadedResult(data);
    } catch {
      toast.error("Network error while uploading resume.");
    } finally {
      setUploading(false);
    }
  };

  const handlePasteAnalyze = async () => {
    if (pastedText.trim().length < 40) {
      toast.error("Please paste at least 40 characters of your resume.");
      return;
    }
    setUploading(true);
    try {
      const res = await fetch("/api/resumes/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: pastedText, fileName: "Pasted_Resume.txt" }),
      });
      const data = await res.json();
      if (res.status === 402 && data.code === "PLAN_LIMIT_REACHED") {
        setUpgradeInfo({ open: true, feature: data.feature, limit: data.limit, used: data.used, message: data.error });
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Analysis failed.");
        return;
      }
      applyUploadedResult(data);
      setPastedText("");
    } catch {
      toast.error("Network error while analyzing resume.");
    } finally {
      setUploading(false);
    }
  };

  const applyUploadedResult = (data: {
    resume: ResumeDto;
    profile: ProfileDto;
    analysisSource: "gemini" | "heuristic";
  }) => {
    setResume(data.resume);
    setAnalysisSource(data.analysisSource);
    setProfile(data.profile);
    setLocationsText(data.profile.preferredLocations.join(", "));
    setRolesText(data.profile.targetRoles.join(", "));
    toast.success(
      data.analysisSource === "gemini"
        ? "Resume analyzed deeply with Gemini AI!"
        : "Resume analyzed with local parser (add GEMINI_API_KEY for deep AI insights)."
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload = {
        ...profile,
        preferredLocations: locationsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        targetRoles: rolesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not save profile.");
        return;
      }
      setProfile(data.profile);
      toast.success("Candidate profile & job preferences saved!");
    } catch {
      toast.error("Network error saving profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const analysis = resume?.analysis ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Resume & Profile</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload your PDF/DOCX resume for structured skill extraction, ATS scoring, and job matching.
          </p>
        </div>
        {analysis && (
          <Link href="/jobs">
            <Button className="w-full sm:w-auto min-h-[44px]">
              Discover Matching Jobs
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        )}
      </div>

      {!geminiConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Local Parser Mode Active</p>
            <p className="text-xs opacity-90 mt-0.5">
              Set <code className="font-mono bg-black/10 dark:bg-white/10 px-1 rounded">GEMINI_API_KEY</code> in your environment to unlock deep Gemini 2.5 Flash extraction, scanned PDF OCR, and live Google Search Grounding.
            </p>
          </div>
        </div>
      )}

      {/* Upload / Paste Card */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Upload Resume</CardTitle>
              <CardDescription>Supports PDF, DOCX, TXT, or Markdown up to 5 MB</CardDescription>
            </div>
            <div className="inline-flex rounded-xl bg-secondary p-1">
              <button
                type="button"
                onClick={() => setMode("upload")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                  mode === "upload" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setMode("paste")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                  mode === "paste" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"
                }`}
              >
                Paste Text
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {mode === "upload" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleFile(file);
              }}
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
                dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = "";
                }}
              />
              {uploading ? (
                <div className="space-y-3 py-4">
                  <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
                  <p className="font-semibold text-sm">Analyzing your resume…</p>
                  <p className="text-xs text-muted-foreground">
                    Extracting skills, seniority, target titles, and ATS feedback
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                    <Upload className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Drag & drop your resume here</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Or tap below to browse from your phone or computer
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px]"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileText className="h-4 w-4" />
                    Choose PDF / DOCX File
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <Textarea
                rows={7}
                placeholder="Paste your full resume text here (experience, skills, education, links)…"
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
              />
              <Button
                type="button"
                onClick={handlePasteAnalyze}
                disabled={uploading}
                className="w-full sm:w-auto min-h-[44px]"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Analyze Resume Text
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Structured Analysis Overview */}
      {analysis && resume && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="truncate">{analysis.primaryTitle}</CardTitle>
                  <Badge variant="default">{analysis.seniority}</Badge>
                  {analysisSource === "gemini" && (
                    <Badge variant="success">
                      <Sparkles className="h-3 w-3" /> Gemini Analyzed
                    </Badge>
                  )}
                </div>
                <CardDescription className="mt-1">
                  {resume.fileName} • {analysis.yearsOfExperience} yrs exp
                </CardDescription>
              </div>
              <ScoreRing score={resume.atsScore} size={76} label="ATS Score" />
            </CardHeader>
            <CardContent className="space-y-5">
              {analysis.summary && (
                <p className="text-sm text-muted-foreground leading-relaxed">{analysis.summary}</p>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Skills & Tech Stack
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(
                    new Set([...analysis.coreSkills, ...analysis.frameworks, ...analysis.tools])
                  ).map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>

              {analysis.targetTitles.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Recommended Target Roles
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.targetTitles.map((title) => (
                      <Badge key={title} variant="info">
                        {title}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {analysis.highlights.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Key Achievements
                  </h4>
                  <ul className="space-y-1.5 text-sm">
                    {analysis.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                ATS Feedback
              </CardTitle>
              <CardDescription>Strengths and quick wins to improve callbacks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Strengths
                </p>
                <ul className="space-y-1.5 text-xs text-foreground/90">
                  {analysis.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Skill & Resume Gaps
                </p>
                <ul className="space-y-1.5 text-xs text-foreground/90">
                  {analysis.skillGaps.map((g, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {analysis.education.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-border">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Education
                  </p>
                  {analysis.education.map((edu, i) => (
                    <p key={i} className="text-xs">
                      <span className="font-medium">{edu.degree}</span>
                      {edu.institution ? ` — ${edu.institution}` : ""}
                      {edu.year ? ` (${edu.year})` : ""}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Editable Candidate Profile Form */}
      <Card>
        <CardHeader>
          <CardTitle>Application Profile & Preferences</CardTitle>
          <CardDescription>
            Auto-filled from your resume and reused in every one-tap apply kit and Playwright autofill.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profileEmail">Application Email</Label>
                <Input
                  id="profileEmail"
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="linkedinUrl">LinkedIn URL</Label>
                <Input
                  id="linkedinUrl"
                  placeholder="https://linkedin.com/in/..."
                  value={profile.linkedinUrl}
                  onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="githubUrl">GitHub URL</Label>
                <Input
                  id="githubUrl"
                  placeholder="https://github.com/..."
                  value={profile.githubUrl}
                  onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="portfolioUrl">Portfolio URL</Label>
                <Input
                  id="portfolioUrl"
                  placeholder="https://yourdomain.com"
                  value={profile.portfolioUrl}
                  onChange={(e) => setProfile({ ...profile, portfolioUrl: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="currentLocation">Current Location</Label>
                <Input
                  id="currentLocation"
                  placeholder="Bengaluru, India"
                  value={profile.currentLocation}
                  onChange={(e) => setProfile({ ...profile, currentLocation: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="remotePreference">Work Mode Preference</Label>
                <select
                  id="remotePreference"
                  value={profile.remotePreference}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      remotePreference: e.target.value as ProfileDto["remotePreference"],
                    })
                  }
                  className="flex h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="ANY">Any (Remote / Hybrid / Onsite)</option>
                  <option value="REMOTE">Remote Preferred</option>
                  <option value="HYBRID">Hybrid Preferred</option>
                  <option value="ONSITE">Onsite Preferred</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="noticePeriod">Notice Period</Label>
                <Input
                  id="noticePeriod"
                  placeholder="Immediate / 30 days"
                  value={profile.noticePeriod}
                  onChange={(e) => setProfile({ ...profile, noticePeriod: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="preferredLocations">Preferred Locations (comma separated)</Label>
                <Input
                  id="preferredLocations"
                  placeholder="Bengaluru, Remote - India, Remote - Global"
                  value={locationsText}
                  onChange={(e) => setLocationsText(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="expectedSalary">Expected Salary</Label>
                <Input
                  id="expectedSalary"
                  placeholder="₹25L – ₹40L"
                  value={profile.expectedSalary}
                  onChange={(e) => setProfile({ ...profile, expectedSalary: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="targetRoles">Target Job Titles (comma separated)</Label>
                <Input
                  id="targetRoles"
                  placeholder="Senior Full-Stack Engineer, AI Engineer"
                  value={rolesText}
                  onChange={(e) => setRolesText(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={savingProfile} className="w-full sm:w-auto min-h-[44px]">
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Profile Preferences
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <UpgradeModal info={upgradeInfo} onClose={() => setUpgradeInfo({ open: false })} />
    </div>
  );
}
