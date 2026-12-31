import { NextRequest, NextResponse } from "next/server";
import { approvalBlockedResponse, checkApiAuthWithReason } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";
import { queueActionSchema } from "@/lib/validators";
import { logUserEventAsync } from "@/lib/drive-logger";
import {
  assertAndIncrementUsage,
  PlanLimitError,
  planLimitResponse,
} from "@/lib/entitlements";

const ACTION_TO_STATUS: Record<string, string | undefined> = {
  MARK_APPLIED: "APPLIED",
  SKIP: "SKIPPED",
  MANUAL_REQUIRED: "MANUAL_REQUIRED",
  FAILED: "FAILED",
};

export async function POST(req: NextRequest) {
  const auth = await checkApiAuthWithReason(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user;
  const blocked = approvalBlockedResponse(user);
  if (blocked) return blocked;
  if (user.isGuest) {
    return NextResponse.json({ ok: true, demo: true, finished: false });
  }

  try {
    const body = await req.json();
    const parsed = queueActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid queue action." },
        { status: 400 }
      );
    }

    const {
      sessionId,
      jobId,
      action,
      notes,
      method,
      tailoredCoverLetter,
      recruiterNote,
      screenshotPath,
    } = parsed.data;

    const session = sessionId
      ? await db.applyQueueSession.findFirst({ where: { id: sessionId, userId: user.id } })
      : await db.applyQueueSession.findFirst({
          where: { userId: user.id },
          orderBy: { updatedAt: "desc" },
        });

    if (!session) {
      return NextResponse.json({ error: "No active apply queue session found." }, { status: 404 });
    }

    const jobIds = safeJsonParse<string[]>(session.jobIdsJson, []);
    const activeJobId = jobId ?? jobIds[session.currentIndex];

    if (action === "PAUSE") {
      const updated = await db.applyQueueSession.update({
        where: { id: session.id },
        data: { status: "PAUSED" },
      });
      return NextResponse.json({ session: updated });
    }

    if (action === "RESUME") {
      const updated = await db.applyQueueSession.update({
        where: { id: session.id },
        data: { status: "RUNNING" },
      });
      return NextResponse.json({ session: updated });
    }

    if (action === "STOP") {
      const updated = await db.applyQueueSession.update({
        where: { id: session.id },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      return NextResponse.json({ session: updated });
    }

    if (action === "PREV") {
      const nextIndex = Math.max(0, session.currentIndex - 1);
      const updated = await db.applyQueueSession.update({
        where: { id: session.id },
        data: { currentIndex: nextIndex },
      });
      return NextResponse.json({ session: updated });
    }

    const targetStatus = ACTION_TO_STATUS[action];
    if (targetStatus && activeJobId) {
      // Strictly verify the target job belongs to the authenticated user
      const ownedJob = await db.jobListing.findFirst({
        where: { id: activeJobId, userId: user.id },
        select: { id: true, company: true, title: true },
      });
      if (!ownedJob) {
        return NextResponse.json({ error: "Job listing not found." }, { status: 404 });
      }

      const existingApp = await db.application.findUnique({
        where: { jobId: activeJobId },
        select: { id: true },
      });
      if (!existingApp) {
        await assertAndIncrementUsage(user.id, "applicationsTracked", 1);
      }

      const appData: Record<string, unknown> = {
        status: targetStatus,
        ...(notes !== undefined ? { notes } : {}),
        ...(method ? { method } : {}),
        ...(tailoredCoverLetter !== undefined ? { tailoredCoverLetter } : {}),
        ...(recruiterNote !== undefined ? { recruiterNote } : {}),
        ...(screenshotPath !== undefined ? { screenshotPath } : {}),
        ...(targetStatus === "APPLIED" ? { appliedAt: new Date() } : {}),
      };

      await db.application.upsert({
        where: { jobId: activeJobId },
        update: appData,
        create: {
          userId: user.id,
          jobId: activeJobId,
          status: targetStatus,
          method: method ?? "GUIDED_MANUAL",
          notes: notes ?? "",
          tailoredCoverLetter: tailoredCoverLetter ?? "",
          recruiterNote: recruiterNote ?? "",
          appliedAt: targetStatus === "APPLIED" ? new Date() : null,
        },
      });

      if (targetStatus === "APPLIED") {
        logUserEventAsync({
          userId: user.id,
          event: "APPLIED_JOB",
          email: user.email,
          phone: user.phone,
          details: `Applied to ${ownedJob.company} — ${ownedJob.title}`,
        });
      }
    }

    // Advance sequentially
    const nextIndex = session.currentIndex + 1;
    if (nextIndex >= jobIds.length) {
      const completed = await db.applyQueueSession.update({
        where: { id: session.id },
        data: {
          currentIndex: Math.max(0, jobIds.length - 1),
          status: "COMPLETED",
          completedAt: new Date(),
        },
      });
      return NextResponse.json({ session: completed, finished: true });
    }

    const updated = await db.applyQueueSession.update({
      where: { id: session.id },
      data: {
        currentIndex: nextIndex,
        status: "RUNNING",
      },
    });

    const nextJobId = jobIds[nextIndex];
    if (nextJobId) {
      await db.application.updateMany({
        where: { userId: user.id, jobId: nextJobId, status: "QUEUED" },
        data: { status: "IN_PROGRESS" },
      });
    }

    return NextResponse.json({ session: updated, finished: false });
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
    console.error("Queue action error:", err);
    return NextResponse.json({ error: "Could not apply queue action." }, { status: 500 });
  }
}
