import { NextRequest, NextResponse } from "next/server";
import { approvalBlockedResponse, checkApiAuthWithReason } from "@/lib/auth";
import { db } from "@/lib/db";
import { runJobDiscovery } from "@/lib/job-discovery";
import { logUserEventAsync } from "@/lib/drive-logger";
import { DEMO_STATIC_JOBS } from "@/lib/guest-preview";
import { safeJsonParse } from "@/lib/utils";
import { discoverJobsSchema, type ResumeAnalysis } from "@/lib/validators";
import {
  assertAndIncrementUsage,
  PlanLimitError,
  planLimitResponse,
} from "@/lib/entitlements";

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await checkApiAuthWithReason(req);
  if (errorResponse) return errorResponse;
  const blocked = approvalBlockedResponse(user);
  if (blocked) return blocked;

  if (user.isGuest) {
    return NextResponse.json({
      run: {
        id: "demo-run-1",
        querySummary: "Demo preview (0 Gemini calls)",
        totalFound: DEMO_STATIC_JOBS.length,
        sourcesUsed: ["Static Guest Demo Data"],
        scoringSource: "heuristic",
        directBoardLinks: [],
      },
      jobs: DEMO_STATIC_JOBS,
      demo: true,
    });
  }

  try {
    const body = await req.json();
    const parsed = discoverJobsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid discovery filters." },
        { status: 400 }
      );
    }

    const activeResume = await db.resume.findFirst({
      where: { userId: user.id, isActive: true },
      orderBy: { createdAt: "desc" },
    });

    if (!activeResume) {
      return NextResponse.json(
        { error: "Please upload or paste a resume first so we can match jobs to your skills." },
        { status: 400 }
      );
    }

    const analysis = safeJsonParse<ResumeAnalysis | null>(activeResume.parsedJson, null);
    if (!analysis) {
      return NextResponse.json(
        { error: "Active resume analysis is incomplete. Please re-upload your resume." },
        { status: 400 }
      );
    }

    const entitlements = await assertAndIncrementUsage(user.id, "jobSearchesRun");
    const planMaxJobs = entitlements.limits.maxJobsPerRun;
    const effectiveMaxJobs =
      planMaxJobs !== null ? Math.min(parsed.data.maxJobs, planMaxJobs) : parsed.data.maxJobs;

    const discovery = await runJobDiscovery({
      analysis,
      ...parsed.data,
      includeGeminiSearch: parsed.data.includeGeminiSearch,
      allowGemini: true,
      maxJobs: effectiveMaxJobs,
    });

    const run = await db.jobSearchRun.create({
      data: {
        userId: user.id,
        resumeId: activeResume.id,
        querySummary: discovery.querySummary,
        totalFound: discovery.jobs.length,
        sourcesUsed: JSON.stringify(discovery.sourcesUsed),
        status: "COMPLETED",
      },
    });

    const createdJobs = [];
    for (const job of discovery.jobs) {
      const existing = await db.jobListing.findFirst({
        where: { userId: user.id, applyUrl: job.applyUrl },
      });
      if (existing) {
        createdJobs.push(existing);
        continue;
      }
      const created = await db.jobListing.create({
        data: {
          runId: run.id,
          userId: user.id,
          title: job.title,
          company: job.company,
          location: job.location,
          workMode: job.workMode,
          source: job.source,
          applyUrl: job.applyUrl,
          descriptionSnippet: job.descriptionSnippet,
          matchScore: job.matchScore,
          matchReason: job.matchReason,
          matchedSkills: JSON.stringify(job.matchedSkills),
          missingSkills: JSON.stringify(job.missingSkills),
          salaryText: job.salaryText,
          postedText: job.postedText,
          approved: false,
        },
      });
      createdJobs.push(created);
    }

    logUserEventAsync({
      userId: user.id,
      event: "JOB_SEARCH",
      email: user.email,
      phone: user.phone,
      details: `${discovery.querySummary} (${createdJobs.length} found)`,
    });

    return NextResponse.json({
      run: {
        id: run.id,
        querySummary: run.querySummary,
        totalFound: createdJobs.length,
        sourcesUsed: discovery.sourcesUsed,
        scoringSource: discovery.scoringSource,
        directBoardLinks: discovery.directBoardLinks,
      },
      jobs: createdJobs.map((j) => ({
        ...j,
        matchedSkills: safeJsonParse<string[]>(j.matchedSkills, []),
        missingSkills: safeJsonParse<string[]>(j.missingSkills, []),
        createdAt: j.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    if (err instanceof PlanLimitError) {
      logUserEventAsync({
        userId: user.id,
        event: "LIMIT_HIT",
        email: user.email,
        phone: user.phone,
        details: `Hit ${err.feature} limit (${err.used}/${err.limit})`,
      });
      return planLimitResponse(err);
    }
    console.error("Job discovery error:", err);
    return NextResponse.json({ error: "Failed to run live job discovery." }, { status: 500 });
  }
}
