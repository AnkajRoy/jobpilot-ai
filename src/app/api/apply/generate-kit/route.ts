import { NextRequest, NextResponse } from "next/server";
import { approvalBlockedResponse, checkApiAuthWithReason } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateApplicationKitWithGemini } from "@/lib/gemini";
import { logUserEventAsync } from "@/lib/drive-logger";
import { DEMO_STATIC_JOBS } from "@/lib/guest-preview";
import { DEMO_SAMPLE_ANALYSIS } from "@/lib/demo-data";
import { safeJsonParse } from "@/lib/utils";
import { generateKitSchema, type ResumeAnalysis } from "@/lib/validators";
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

  try {
    const body = await req.json();
    const parsed = generateKitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid jobId." }, { status: 400 });
    }

    if (user.isGuest) {
      const demoJob = DEMO_STATIC_JOBS.find((j) => j.id === parsed.data.jobId) ?? DEMO_STATIC_JOBS[0];
      const { kit } = await generateApplicationKitWithGemini({
        jobTitle: demoJob.title,
        company: demoJob.company,
        location: demoJob.location,
        descriptionSnippet: demoJob.descriptionSnippet,
        matchedSkills: demoJob.matchedSkills,
        candidateName: DEMO_SAMPLE_ANALYSIS.fullName,
        analysis: DEMO_SAMPLE_ANALYSIS,
        allowGemini: false,
      });
      return NextResponse.json({ kit, source: "heuristic", cached: false, demo: true });
    }

    const [job, activeResume, profile] = await Promise.all([
      db.jobListing.findFirst({
        where: { id: parsed.data.jobId, userId: user.id },
        include: { application: true },
      }),
      db.resume.findFirst({
        where: { userId: user.id, isActive: true },
        orderBy: { createdAt: "desc" },
      }),
      db.candidateProfile.findUnique({ where: { userId: user.id } }),
    ]);

    if (!job) {
      return NextResponse.json({ error: "Job listing not found." }, { status: 404 });
    }

    // Reuse existing kit unless regeneration was requested
    if (
      !parsed.data.regenerate &&
      job.application?.tailoredCoverLetter &&
      job.application.tailoredCoverLetter.length > 40
    ) {
      return NextResponse.json({
        kit: {
          coverLetter: job.application.tailoredCoverLetter,
          recruiterNote: job.application.recruiterNote,
          customAnswers: safeJsonParse<Array<{ question: string; answer: string }>>(
            job.application.customAnswersJson,
            []
          ),
        },
        cached: true,
      });
    }

    await assertAndIncrementUsage(user.id, "tailoredKitsGenerated");

    const analysis: ResumeAnalysis = activeResume
      ? safeJsonParse<ResumeAnalysis>(activeResume.parsedJson, {
          fullName: profile?.fullName || user.name,
          email: profile?.email || user.email,
          phone: profile?.phone || "",
          linkedinUrl: profile?.linkedinUrl || "",
          githubUrl: profile?.githubUrl || "",
          portfolioUrl: profile?.portfolioUrl || "",
          location: profile?.currentLocation || "",
          summary: "",
          yearsOfExperience: 3,
          seniority: "Mid",
          primaryTitle: "Software Engineer",
          targetTitles: [],
          coreSkills: safeJsonParse<string[]>(job.matchedSkills, []),
          frameworks: [],
          tools: [],
          domains: [],
          preferredLocations: [],
          remoteCue: "ANY",
          salaryCue: "",
          education: [],
          certifications: [],
          projects: [],
          highlights: [],
          atsScore: 70,
          strengths: [],
          skillGaps: [],
          searchKeywords: [],
        })
      : {
          fullName: profile?.fullName || user.name,
          email: profile?.email || user.email,
          phone: profile?.phone || "",
          linkedinUrl: profile?.linkedinUrl || "",
          githubUrl: profile?.githubUrl || "",
          portfolioUrl: profile?.portfolioUrl || "",
          location: profile?.currentLocation || "",
          summary: "",
          yearsOfExperience: 3,
          seniority: "Mid",
          primaryTitle: "Software Engineer",
          targetTitles: [],
          coreSkills: safeJsonParse<string[]>(job.matchedSkills, []),
          frameworks: [],
          tools: [],
          domains: [],
          preferredLocations: [],
          remoteCue: "ANY",
          salaryCue: "",
          education: [],
          certifications: [],
          projects: [],
          highlights: [],
          atsScore: 70,
          strengths: [],
          skillGaps: [],
          searchKeywords: [],
        };

    const { kit, source } = await generateApplicationKitWithGemini({
      jobTitle: job.title,
      company: job.company,
      location: job.location,
      descriptionSnippet: job.descriptionSnippet,
      matchedSkills: safeJsonParse<string[]>(job.matchedSkills, []),
      candidateName: profile?.fullName || user.name,
      analysis,
      allowGemini: !user.isGuest,
    });

    await db.application.upsert({
      where: { jobId: job.id },
      update: {
        tailoredCoverLetter: kit.coverLetter,
        recruiterNote: kit.recruiterNote,
        customAnswersJson: JSON.stringify(kit.customAnswers),
      },
      create: {
        userId: user.id,
        jobId: job.id,
        status: "IN_PROGRESS",
        method: "GUIDED_MANUAL",
        tailoredCoverLetter: kit.coverLetter,
        recruiterNote: kit.recruiterNote,
        customAnswersJson: JSON.stringify(kit.customAnswers),
      },
    });

    return NextResponse.json({ kit, source, cached: false });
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
    console.error("Generate kit error:", err);
    return NextResponse.json({ error: "Could not generate tailored application kit." }, { status: 500 });
  }
}
