import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEMO_STATIC_APPLICATIONS, DEMO_STATIC_JOBS } from "@/lib/guest-preview";

export async function GET(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (user.isGuest) {
    return NextResponse.json({
      counts: {
        totalResumes: 1,
        totalMatched: DEMO_STATIC_JOBS.length,
        totalApproved: DEMO_STATIC_JOBS.filter((j) => j.approved).length,
        applied: 1,
        inProgress: 0,
        queued: 0,
        manualRequired: 0,
        skipped: 0,
        failed: 0,
      },
      applications: DEMO_STATIC_APPLICATIONS,
      demo: true,
    });
  }

  const [applications, totalResumes, totalMatched, totalApproved] = await Promise.all([
    db.application.findMany({
      where: { userId: user.id },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            company: true,
            location: true,
            workMode: true,
            source: true,
            applyUrl: true,
            matchScore: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.resume.count({ where: { userId: user.id } }),
    db.jobListing.count({ where: { userId: user.id } }),
    db.jobListing.count({ where: { userId: user.id, approved: true } }),
  ]);

  const counts = {
    totalResumes,
    totalMatched,
    totalApproved,
    applied: 0,
    inProgress: 0,
    queued: 0,
    manualRequired: 0,
    skipped: 0,
    failed: 0,
  };

  for (const app of applications) {
    switch (app.status) {
      case "APPLIED":
        counts.applied += 1;
        break;
      case "IN_PROGRESS":
        counts.inProgress += 1;
        break;
      case "QUEUED":
        counts.queued += 1;
        break;
      case "MANUAL_REQUIRED":
        counts.manualRequired += 1;
        break;
      case "SKIPPED":
        counts.skipped += 1;
        break;
      case "FAILED":
        counts.failed += 1;
        break;
    }
  }

  return NextResponse.json({
    counts,
    applications: applications.map((a) => ({
      id: a.id,
      status: a.status,
      method: a.method,
      notes: a.notes,
      tailoredCoverLetter: a.tailoredCoverLetter,
      recruiterNote: a.recruiterNote,
      appliedAt: a.appliedAt?.toISOString() ?? null,
      updatedAt: a.updatedAt.toISOString(),
      job: a.job,
    })),
  });
}
