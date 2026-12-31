import { NextRequest, NextResponse } from "next/server";
import { approvalBlockedResponse, checkApiAuthWithReason } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assertAndIncrementUsage,
  PlanLimitError,
  planLimitResponse,
} from "@/lib/entitlements";

export async function POST(req: NextRequest) {
  const auth = await checkApiAuthWithReason(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user;
  const blocked = approvalBlockedResponse(user);
  if (blocked) return blocked;
  if (user.isGuest) {
    return NextResponse.json({
      session: {
        id: "demo-queue-1",
        totalJobs: 2,
        currentIndex: 0,
        status: "RUNNING",
        jobIds: ["demo-job-2", "demo-job-3"],
        startedAt: new Date().toISOString(),
      },
      demo: true,
    });
  }

  try {
    const approvedJobs = await db.jobListing.findMany({
      where: { userId: user.id, approved: true },
      include: { application: { select: { id: true, status: true } } },
      orderBy: [{ matchScore: "desc" }, { createdAt: "asc" }],
    });

    const queueCandidates = approvedJobs.filter(
      (j) => !j.application || j.application.status !== "APPLIED"
    );

    if (queueCandidates.length === 0) {
      return NextResponse.json(
        {
          error:
            approvedJobs.length === 0
              ? "No approved jobs yet. Approve jobs on the Discover page first."
              : "All approved jobs are already marked Applied!",
        },
        { status: 400 }
      );
    }

    const newAppsNeeded = queueCandidates.filter((j) => !j.application).length;
    if (newAppsNeeded > 0) {
      await assertAndIncrementUsage(user.id, "applicationsTracked", newAppsNeeded);
    }

    // Mark any prior running/paused sessions completed
    await db.applyQueueSession.updateMany({
      where: { userId: user.id, status: { in: ["RUNNING", "PAUSED", "IDLE"] } },
      data: { status: "COMPLETED", completedAt: new Date() },
    });

    // Ensure every queued job has an Application row
    for (const job of queueCandidates) {
      if (!job.application) {
        await db.application.create({
          data: {
            userId: user.id,
            jobId: job.id,
            status: "QUEUED",
            method: "GUIDED_MANUAL",
          },
        });
      } else if (job.application.status === "SKIPPED" || job.application.status === "FAILED") {
        await db.application.update({
          where: { id: job.application.id },
          data: { status: "QUEUED" },
        });
      }
    }

    const jobIds = queueCandidates.map((j) => j.id);
    const session = await db.applyQueueSession.create({
      data: {
        userId: user.id,
        totalJobs: jobIds.length,
        currentIndex: 0,
        jobIdsJson: JSON.stringify(jobIds),
        status: "RUNNING",
        startedAt: new Date(),
      },
    });

    // Mark first job IN_PROGRESS
    await db.application.updateMany({
      where: { userId: user.id, jobId: jobIds[0], status: "QUEUED" },
      data: { status: "IN_PROGRESS" },
    });

    return NextResponse.json({
      session: {
        id: session.id,
        totalJobs: session.totalJobs,
        currentIndex: session.currentIndex,
        status: session.status,
        jobIds,
        startedAt: session.startedAt?.toISOString() ?? null,
      },
    });
  } catch (err) {
    if (err instanceof PlanLimitError) return planLimitResponse(err);
    console.error("Start queue error:", err);
    return NextResponse.json({ error: "Unable to start sequential apply queue." }, { status: 500 });
  }
}
