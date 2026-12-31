import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSessionToken, getSessionCookieOptions, hashPassword } from "@/lib/auth";
import { DEMO_JOBS, DEMO_SAMPLE_ANALYSIS, DEMO_SAMPLE_RESUME_TEXT } from "@/lib/demo-data";

export async function POST(req: NextRequest) {
  try {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `guest-${suffix}@demo.jobpilot.local`;
    const passwordHash = await hashPassword(crypto.randomBytes(16).toString("hex"));

    const user = await db.user.create({
      data: {
        name: "Aarav Sharma (Guest Demo)",
        email,
        passwordHash,
        isGuest: true,
        profile: {
          create: {
            fullName: DEMO_SAMPLE_ANALYSIS.fullName,
            phone: DEMO_SAMPLE_ANALYSIS.phone,
            email: DEMO_SAMPLE_ANALYSIS.email,
            linkedinUrl: DEMO_SAMPLE_ANALYSIS.linkedinUrl,
            githubUrl: DEMO_SAMPLE_ANALYSIS.githubUrl,
            portfolioUrl: DEMO_SAMPLE_ANALYSIS.portfolioUrl,
            currentLocation: DEMO_SAMPLE_ANALYSIS.location,
            preferredLocations: JSON.stringify(DEMO_SAMPLE_ANALYSIS.preferredLocations),
            remotePreference: DEMO_SAMPLE_ANALYSIS.remoteCue,
            expectedSalary: DEMO_SAMPLE_ANALYSIS.salaryCue,
            noticePeriod: "30 days",
            targetRoles: JSON.stringify(DEMO_SAMPLE_ANALYSIS.targetTitles),
          },
        },
      },
      select: { id: true, name: true, email: true, isGuest: true },
    });

    const resume = await db.resume.create({
      data: {
        userId: user.id,
        fileName: "Aarav_Sharma_Demo_Resume.pdf",
        mimeType: "application/pdf",
        fileSize: DEMO_SAMPLE_RESUME_TEXT.length,
        rawText: DEMO_SAMPLE_RESUME_TEXT,
        parsedJson: JSON.stringify(DEMO_SAMPLE_ANALYSIS),
        atsScore: DEMO_SAMPLE_ANALYSIS.atsScore,
        isActive: true,
      },
    });

    const run = await db.jobSearchRun.create({
      data: {
        userId: user.id,
        resumeId: resume.id,
        querySummary: "Demo workspace: Senior Full-Stack Engineer (Remote / Bengaluru)",
        totalFound: DEMO_JOBS.length,
        sourcesUsed: JSON.stringify(["Demo Data (Greenhouse, Ashby, Lever, LinkedIn, Wellfound)"]),
        status: "COMPLETED",
      },
    });

    const createdJobs = [];
    for (const job of DEMO_JOBS) {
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
          approved: job.approved,
        },
      });
      createdJobs.push(created);
    }

    // Seed one completed sample application so Dashboard/Tracker are immediately insightful
    const firstJob = createdJobs[0];
    if (firstJob) {
      await db.application.create({
        data: {
          userId: user.id,
          jobId: firstJob.id,
          status: "APPLIED",
          method: "GUIDED_MANUAL",
          appliedAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
          tailoredCoverLetter:
            "Hi Vercel Hiring Team,\n\nI'm excited to apply for the Senior Full-Stack Engineer (Next.js + AI) role. Over the past 4.5 years, I have architected Next.js App Router and TypeScript platforms serving 120K+ MAU, cutting P95 latency by 48% and shipping Gemini-powered triage tools that saved 62% of manual review time.\n\nI would love to bring this blend of frontend craft and applied AI experience to your team.\n\nBest regards,\nAarav Sharma",
          recruiterNote:
            "Hi! Just applied for Senior Full-Stack Engineer (Next.js + AI). I've shipped production Next.js App Router + Gemini AI apps serving 120K+ users — happy to share a quick demo!",
          customAnswersJson: JSON.stringify([
            {
              question: "Why are you interested in this role?",
              answer:
                "Vercel defines the modern Next.js workflow I build on daily, and this role combines performance engineering with applied AI.",
            },
          ]),
          notes: "Demo sample record — submitted via Guided Apply.",
        },
      });
    }

    const token = createSessionToken(user);
    const opts = getSessionCookieOptions(req);
    const res = NextResponse.json({ user, demo: true }, { status: 201 });
    res.cookies.set(opts.name, token, opts);
    return res;
  } catch (err) {
    console.error("Demo auth error:", err);
    return NextResponse.json({ error: "Unable to start demo session." }, { status: 500 });
  }
}
