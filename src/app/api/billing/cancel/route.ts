import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const activeSub = await db.subscription.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
  });

  if (!activeSub) {
    return NextResponse.json({ error: "No active paid subscription found." }, { status: 404 });
  }

  const updated = await db.subscription.update({
    where: { id: activeSub.id },
    data: { cancelAtPeriodEnd: true },
  });

  return NextResponse.json({
    ok: true,
    cancelAtPeriodEnd: updated.cancelAtPeriodEnd,
    currentPeriodEnd: updated.currentPeriodEnd.toISOString(),
  });
}
