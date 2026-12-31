import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { logUserEventAsync } from "@/lib/drive-logger";
import { getOwnerApiSession } from "@/lib/owner-auth";

const actionSchema = z.object({
  userId: z.string().min(1),
  action: z.enum(["FORCE_LOGOUT", "BLOCK", "UNBLOCK", "APPROVE", "REJECT"]),
  reason: z.string().trim().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const owner = getOwnerApiSession(req);
  if (!owner) {
    return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  }

  const parsed = actionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid owner action payload." }, { status: 400 });
  }

  const { userId, action, reason } = parsed.data;
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  let updated;
  let details = "";

  if (action === "FORCE_LOGOUT") {
    updated = await db.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
      select: { id: true, email: true, sessionVersion: true, isBlocked: true, approvalStatus: true },
    });
    details = `Owner forced logout (sessionVersion -> ${updated.sessionVersion})`;
  } else if (action === "BLOCK") {
    updated = await db.user.update({
      where: { id: userId },
      data: {
        isBlocked: true,
        blockReason: reason || "Account suspended by Owner",
        sessionVersion: { increment: 1 },
      },
      select: { id: true, email: true, sessionVersion: true, isBlocked: true, approvalStatus: true },
    });
    details = `Owner blocked user${reason ? `: ${reason}` : ""}`;
  } else if (action === "UNBLOCK") {
    updated = await db.user.update({
      where: { id: userId },
      data: { isBlocked: false, blockReason: null },
      select: { id: true, email: true, sessionVersion: true, isBlocked: true, approvalStatus: true },
    });
    details = "Owner unblocked user";
  } else if (action === "APPROVE") {
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    updated = await db.user.update({
      where: { id: userId },
      data: {
        approvalStatus: "APPROVED",
        approvedAt: new Date(),
        rejectedAt: null,
        planTier: target.planTier === "FREE" ? "PRO" : target.planTier,
        planExpiresAt: target.planExpiresAt ?? expiresAt,
      },
      select: { id: true, email: true, sessionVersion: true, isBlocked: true, approvalStatus: true },
    });
    details = `Owner approved access${target.paymentRef ? ` (ref: ${target.paymentRef})` : ""}`;
  } else {
    updated = await db.user.update({
      where: { id: userId },
      data: {
        approvalStatus: "REJECTED",
        rejectedAt: new Date(),
        blockReason: reason || null,
      },
      select: { id: true, email: true, sessionVersion: true, isBlocked: true, approvalStatus: true },
    });
    details = `Owner rejected approval${reason ? `: ${reason}` : ""}`;
  }

  const eventMap = {
    FORCE_LOGOUT: "FORCE_LOGOUT",
    BLOCK: "BLOCKED",
    UNBLOCK: "UNBLOCKED",
    APPROVE: "APPROVED",
    REJECT: "REJECTED",
  } as const;

  logUserEventAsync({
    userId: target.id,
    event: eventMap[action],
    email: target.email,
    phone: target.phone,
    details,
  });

  return NextResponse.json({ ok: true, action, user: updated });
}
