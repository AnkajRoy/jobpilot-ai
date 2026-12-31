import { DEMO_JOBS, DEMO_SAMPLE_ANALYSIS, DEMO_SAMPLE_RESUME_TEXT } from "./demo-data";
import { getLaunchConfig } from "./launch";
import { PLANS } from "./plans";
import type { UserEntitlements } from "./entitlements";

export const DEMO_STATIC_JOBS = DEMO_JOBS.map((j, idx) => ({
  id: `demo-job-${idx + 1}`,
  runId: "demo-run-1",
  userId: "demo-static",
  title: j.title,
  company: j.company,
  location: j.location,
  workMode: j.workMode,
  source: j.source,
  applyUrl: j.applyUrl,
  descriptionSnippet: j.descriptionSnippet,
  matchScore: j.matchScore,
  matchReason: j.matchReason,
  matchedSkills: j.matchedSkills,
  missingSkills: j.missingSkills,
  salaryText: j.salaryText,
  postedText: j.postedText,
  approved: j.approved,
  applicationStatus: idx === 0 ? "APPLIED" : null,
  createdAt: new Date("2026-12-30T08:00:00Z").toISOString(),
}));

export const DEMO_STATIC_RESUME = {
  id: "demo-resume-1",
  fileName: "Aarav_Sharma_Demo_Resume.pdf",
  atsScore: DEMO_SAMPLE_ANALYSIS.atsScore,
  rawText: DEMO_SAMPLE_RESUME_TEXT,
  createdAt: new Date("2026-12-30T08:00:00Z").toISOString(),
  analysis: DEMO_SAMPLE_ANALYSIS,
};

export const DEMO_STATIC_PROFILE = {
  fullName: DEMO_SAMPLE_ANALYSIS.fullName,
  phone: DEMO_SAMPLE_ANALYSIS.phone,
  email: DEMO_SAMPLE_ANALYSIS.email,
  linkedinUrl: DEMO_SAMPLE_ANALYSIS.linkedinUrl,
  githubUrl: DEMO_SAMPLE_ANALYSIS.githubUrl,
  portfolioUrl: DEMO_SAMPLE_ANALYSIS.portfolioUrl,
  currentLocation: DEMO_SAMPLE_ANALYSIS.location,
  preferredLocations: DEMO_SAMPLE_ANALYSIS.preferredLocations,
  remotePreference: DEMO_SAMPLE_ANALYSIS.remoteCue,
  expectedSalary: DEMO_SAMPLE_ANALYSIS.salaryCue,
  noticePeriod: "30 days",
  targetRoles: DEMO_SAMPLE_ANALYSIS.targetTitles,
};

export const DEMO_STATIC_APPLICATIONS = [
  {
    id: "demo-app-1",
    status: "APPLIED",
    method: "GUIDED_MANUAL",
    notes: "Static Guest Demo preview — sign up free to save your real applications.",
    tailoredCoverLetter:
      "Hi Vercel Hiring Team,\n\nI'm excited to apply for the Senior Full-Stack Engineer (Next.js + AI) role. Over the past 4.5 years, I have architected Next.js App Router and TypeScript platforms serving 120K+ MAU, cutting P95 latency by 48%.\n\nBest regards,\nAarav Sharma",
    recruiterNote:
      "Hi! Just applied for Senior Full-Stack Engineer (Next.js + AI). Happy to share a quick demo of my recent Next.js + Gemini AI builds!",
    appliedAt: new Date("2026-12-30T06:00:00Z").toISOString(),
    updatedAt: new Date("2026-12-30T06:00:00Z").toISOString(),
    job: {
      id: DEMO_STATIC_JOBS[0].id,
      title: DEMO_STATIC_JOBS[0].title,
      company: DEMO_STATIC_JOBS[0].company,
      location: DEMO_STATIC_JOBS[0].location,
      workMode: DEMO_STATIC_JOBS[0].workMode,
      source: DEMO_STATIC_JOBS[0].source,
      applyUrl: DEMO_STATIC_JOBS[0].applyUrl,
      matchScore: DEMO_STATIC_JOBS[0].matchScore,
    },
  },
];

export function buildGuestEntitlements(): UserEntitlements {
  const launch = getLaunchConfig();
  return {
    planTier: "FREE",
    planName: "Guest Preview",
    planExpiresAt: null,
    isGuest: true,
    isAdmin: false,
    launchActive: launch.active,
    launch,
    limits: {
      ...PLANS.FREE.limits,
      resumesPerMonth: launch.active ? launch.limits.maxResumes : PLANS.FREE.limits.resumesPerMonth,
      jobSearchesPerMonth: launch.active ? launch.limits.maxJobSearches : PLANS.FREE.limits.jobSearchesPerMonth,
      tailoredKitsPerMonth: launch.active ? launch.limits.maxTailoredKits : PLANS.FREE.limits.tailoredKitsPerMonth,
      maxApplicationsTracked: launch.active ? launch.limits.maxApplications : PLANS.FREE.limits.maxApplicationsTracked,
    },
    usage: {
      periodKey: "demo",
      resumesAnalyzed: 1,
      jobSearchesRun: 1,
      tailoredKitsGenerated: 1,
      applicationsTracked: 1,
      approvedJobs: 3,
    },
  };
}
