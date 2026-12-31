import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";

async function loadQueueSnapshot(userId: string) {
  const [session, profile] = await Promise.all([
    db.applyQueueSession.findFirst({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    }),
    db.candidateProfile.findUnique({ where: { userId } }),
  ]);

  if (!session) {
    return { session: null, items: [], profile };
  }

  const jobIds = safeJsonParse<string[]>(session.jobIdsJson, []);
  const jobs = await db.jobListing.findMany({
    where: { userId, id: { in: jobIds } },
    include: { application: true },
  });

  const jobById = new Map(jobs.map((j) => [j.id, j]));
  const items = jobIds
    .map((id) => jobById.get(id))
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

  return {
    session: {
      id: session.id,
      totalJobs: session.totalJobs,
      currentIndex: session.currentIndex,
      status: session.status,
      startedAt: session.startedAt?.toISOString() ?? null,
      completedAt: session.completedAt?.toISOString() ?? null,
    },
    items,
    profile: profile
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
      : null,
  };
}

export async function GET(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const snapshot = await loadQueueSnapshot(user.id);
  return NextResponse.json(snapshot);
}
