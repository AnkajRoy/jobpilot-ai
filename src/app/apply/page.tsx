import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getUserEntitlements } from "@/lib/entitlements";
import { DEMO_STATIC_JOBS, DEMO_STATIC_PROFILE } from "@/lib/guest-preview";
import { safeJsonParse } from "@/lib/utils";
import { AppShell } from "@/components/app-shell";
import {
  ApplyStudio,
  type CopyProfileDto,
  type QueueItemDto,
  type QueueSessionDto,
} from "@/components/apply-studio";

export const dynamic = "force-dynamic";

export default async function ApplyPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const entitlements = await getUserEntitlements(user.id);

  if (user.isGuest) {
    return (
      <AppShell user={user}>
        <ApplyStudio
          initialSession={{
            id: "demo-queue-1",
            totalJobs: 2,
            currentIndex: 0,
            status: "RUNNING",
            startedAt: new Date().toISOString(),
            completedAt: null,
          }}
          initialItems={DEMO_STATIC_JOBS.slice(1, 3).map((j) => ({
            ...j,
            application: {
              id: `demo-app-${j.id}`,
              status: "IN_PROGRESS",
              tailoredCoverLetter: "",
              recruiterNote: "",
              customAnswers: [],
              method: "GUIDED_MANUAL",
              notes: "",
              appliedAt: null,
            },
          }))}
          initialProfile={DEMO_STATIC_PROFILE}
          approvedUnstartedCount={2}
        />
      </AppShell>
    );
  }

  const [session, profile, approvedJobs] = await Promise.all([
    db.applyQueueSession.findFirst({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
    }),
    db.candidateProfile.findUnique({ where: { userId: user.id } }),
    db.jobListing.findMany({
      where: { userId: user.id, approved: true },
      include: { application: { select: { status: true } } },
    }),
  ]);

  const approvedUnstartedCount = approvedJobs.filter(
    (j) => !j.application || j.application.status !== "APPLIED"
  ).length;

  let initialSession: QueueSessionDto | null = null;
  let initialItems: QueueItemDto[] = [];

  if (session) {
    initialSession = {
      id: session.id,
      totalJobs: session.totalJobs,
      currentIndex: session.currentIndex,
      status: session.status,
      startedAt: session.startedAt?.toISOString() ?? null,
      completedAt: session.completedAt?.toISOString() ?? null,
    };
    const jobIds = safeJsonParse<string[]>(session.jobIdsJson, []);
    const jobs = await db.jobListing.findMany({
      where: { userId: user.id, id: { in: jobIds } },
      include: { application: true },
    });
    const byId = new Map(jobs.map((j) => [j.id, j]));
    initialItems = jobIds
      .map((id) => byId.get(id))
      .filter((j): j is NonNullable<typeof j> => Boolean(j))
      .map((j) => ({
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
        application: j.application
          ? {
              id: j.application.id,
              status: j.application.status,
              tailoredCoverLetter: j.application.tailoredCoverLetter,
              recruiterNote: j.application.recruiterNote,
              customAnswers: safeJsonParse<Array<{ question: string; answer: string }>>(
                j.application.customAnswersJson,
                []
              ),
              method: j.application.method,
              notes: j.application.notes,
              appliedAt: j.application.appliedAt?.toISOString() ?? null,
            }
          : null,
      }));
  }

  const initialProfile: CopyProfileDto | null = profile
    ? {
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        linkedinUrl: profile.linkedinUrl,
        githubUrl: profile.githubUrl,
        portfolioUrl: profile.portfolioUrl,
        currentLocation: profile.currentLocation,
        noticePeriod: profile.noticePeriod,
        expectedSalary: profile.expectedSalary,
      }
    : null;

  return (
    <AppShell user={user}>
      <ApplyStudio
        initialSession={initialSession}
        initialItems={initialItems}
        initialProfile={initialProfile}
        approvedUnstartedCount={approvedUnstartedCount}
        quota={{
          launchActive: entitlements.launchActive,
          applicationsUsed: entitlements.usage.applicationsTracked,
          applicationsLimit:
            entitlements.isAdmin || entitlements.isGuest ? null : entitlements.limits.maxApplicationsTracked,
          kitsUsed: entitlements.usage.tailoredKitsGenerated,
          kitsLimit:
            entitlements.isAdmin || entitlements.isGuest ? null : entitlements.limits.tailoredKitsPerMonth,
        }}
      />
    </AppShell>
  );
}
