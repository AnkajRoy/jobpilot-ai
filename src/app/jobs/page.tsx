import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getUserEntitlements } from "@/lib/entitlements";
import { hasGeminiKey } from "@/lib/gemini";
import { buildDirectBoardLinks } from "@/lib/job-discovery";
import { safeJsonParse } from "@/lib/utils";
import type { ResumeAnalysis } from "@/lib/validators";
import { AppShell } from "@/components/app-shell";
import { JobsWorkspace, type JobDto } from "@/components/jobs-workspace";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [entitlements, activeResume, profile, jobs] = await Promise.all([
    getUserEntitlements(user.id),
    db.resume.findFirst({
      where: { userId: user.id, isActive: true },
      orderBy: { createdAt: "desc" },
    }),
    db.candidateProfile.findUnique({ where: { userId: user.id } }),
    db.jobListing.findMany({
      where: { userId: user.id },
      include: { application: { select: { status: true } } },
      orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
  ]);

  const analysis = activeResume
    ? safeJsonParse<ResumeAnalysis | null>(activeResume.parsedJson, null)
    : null;
  const targetRoles = safeJsonParse<string[]>(profile?.targetRoles, []);
  const defaultRole = targetRoles[0] || analysis?.primaryTitle || "Full-Stack Software Engineer";
  const defaultLocation = profile?.currentLocation || analysis?.location || "Remote";

  const initialJobs: JobDto[] = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    location: j.location,
    workMode: j.workMode,
    source: j.source,
    applyUrl: j.applyUrl,
    descriptionSnippet: j.descriptionSnippet,
    matchScore: j.matchScore,
    matchReason: j.matchReason,
    matchedSkills: safeJsonParse<string[]>(j.matchedSkills, []),
    missingSkills: safeJsonParse<string[]>(j.missingSkills, []),
    salaryText: j.salaryText,
    postedText: j.postedText,
    approved: j.approved,
    applicationStatus: j.application?.status ?? null,
    createdAt: j.createdAt.toISOString(),
  }));

  return (
    <AppShell user={user}>
      <JobsWorkspace
        initialJobs={initialJobs}
        hasActiveResume={Boolean(activeResume)}
        defaultRole={defaultRole}
        defaultLocation={defaultLocation}
        boardLinks={buildDirectBoardLinks(defaultRole, defaultLocation)}
        geminiConfigured={hasGeminiKey()}
        applicationQuota={{
          limit: entitlements.isAdmin || entitlements.isGuest ? null : entitlements.limits.maxApplicationsTracked,
          trackedUsed: entitlements.usage.applicationsTracked,
          launchActive: entitlements.launchActive,
        }}
      />
    </AppShell>
  );
}
