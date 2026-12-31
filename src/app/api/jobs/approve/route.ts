import { NextRequest, NextResponse } from "next/server";
import { approvalBlockedResponse, checkApiAuthWithReason } from "@/lib/auth";
import { db } from "@/lib/db";
import { logUserEventAsync } from "@/lib/drive-logger";
import {
  getUserEntitlements,
  PlanLimitError,
  planLimitResponse,
} from "@/lib/entitlements";
import { approveJobsSchema } from "@/lib/validators";

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await checkApiAuthWithReason(req);
  if (errorResponse) return errorResponse;
  const blocked = approvalBlockedResponse(user);
  if (blocked) return blocked;
  if (user.isGuest) {
    return NextResponse.json({ updated: 1, demo: true });
  }

  try {
    const body = await req.json();
    const parsed = approveJobsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid approval payload." }, { status: 400 });
    }

    const { jobIds, approved, minMatchScore } = parsed.data;
    const entitlements = await getUserEntitlements(user.id);
    const maxAllowed =
      !entitlements.isAdmin && !entitlements.isGuest
        ? entitlements.limits.maxApplicationsTracked
        : null;

    if (jobIds && jobIds.length > 0) {
      if (approved && maxAllowed !== null) {
        const targetJobs = await db.jobListing.findMany({
          where: { userId: user.id, id: { in: jobIds } },
          select: { id: true, approved: true },
        });
        const newlyApprovingCount = targetJobs.filter((j) => !j.approved).length;
        const currentApproved = entitlements.usage.approvedJobs;
        if (currentApproved + newlyApprovingCount > maxAllowed) {
          const msg = entitlements.launchActive
            ? entitlements.launch.applicationLimitMessage
            : `You've reached your ${maxAllowed} application limit! Upgrade to Pro to approve more jobs.`;
          logUserEventAsync({
            userId: user.id,
            event: "LIMIT_HIT",
            email: user.email,
            phone: user.phone,
            details: `Approval blocked at ${currentApproved}/${maxAllowed} jobs`,
          });
          return planLimitResponse(
            new PlanLimitError("approvedJobs", maxAllowed, currentApproved, msg)
          );
        }
      }

      const result = await db.jobListing.updateMany({
        where: { userId: user.id, id: { in: jobIds } },
        data: { approved },
      });
      const updatedApprovedCount = await db.jobListing.count({
        where: { userId: user.id, approved: true },
      });
      return NextResponse.json({ updated: result.count, approvedCount: updatedApprovedCount });
    }

    if (typeof minMatchScore === "number") {
      const candidates = await db.jobListing.findMany({
        where: {
          userId: user.id,
          matchScore: { gte: minMatchScore },
          approved: false,
        },
        orderBy: { matchScore: "desc" },
        select: { id: true },
      });

      let idsToApprove = candidates.map((c) => c.id);
      if (maxAllowed !== null) {
        const remaining = Math.max(0, maxAllowed - entitlements.usage.approvedJobs);
        if (remaining === 0) {
          const msg = entitlements.launchActive
            ? entitlements.launch.applicationLimitMessage
            : `You've reached your ${maxAllowed} application limit! Upgrade to Pro to approve more jobs.`;
          return planLimitResponse(
            new PlanLimitError("approvedJobs", maxAllowed, entitlements.usage.approvedJobs, msg)
          );
        }
        idsToApprove = idsToApprove.slice(0, remaining);
      }

      if (idsToApprove.length === 0) {
        return NextResponse.json({ updated: 0, approvedCount: entitlements.usage.approvedJobs });
      }

      const result = await db.jobListing.updateMany({
        where: { userId: user.id, id: { in: idsToApprove } },
        data: { approved: true },
      });
      const updatedApprovedCount = await db.jobListing.count({
        where: { userId: user.id, approved: true },
      });
      return NextResponse.json({ updated: result.count, approvedCount: updatedApprovedCount });
    }

    return NextResponse.json({ error: "Provide jobIds or minMatchScore." }, { status: 400 });
  } catch (err) {
    if (err instanceof PlanLimitError) return planLimitResponse(err);
    console.error("Approve jobs error:", err);
    return NextResponse.json({ error: "Could not update job approvals." }, { status: 500 });
  }
}
