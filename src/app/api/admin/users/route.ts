import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";

const updateSchema = z.object({
  userId: z.string().min(1),
  planTier: z.enum(["FREE", "PRO", "CAREER_MAX"]),
  durationDays: z.number().int().min(1).max(3650).default(30),
});

export async function PATCH(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan update request." }, { status: 400 });
  }

  const { userId, planTier, durationDays } = parsed.data;
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const expiresAt =
    planTier === "FREE" ? null : new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

  const updated = await db.$transaction(async (prisma) => {
    const u = await prisma.user.update({
      where: { id: userId },
      data: { planTier, planExpiresAt: expiresAt },
      select: { id: true, email: true, planTier: true, planExpiresAt: true },
    });

    await prisma.subscription.updateMany({
      where: { userId, status: "ACTIVE" },
      data: { status: "EXPIRED" },
    });

    if (planTier !== "FREE" && expiresAt) {
      await prisma.subscription.create({
        data: {
          userId,
          planTier,
          billingCycle: durationDays >= 300 ? "YEARLY" : "MONTHLY",
          status: "ACTIVE",
          provider: "MANUAL",
          amountInr: 0,
          currentPeriodStart: new Date(),
          currentPeriodEnd: expiresAt,
        },
      });
    }

    return u;
  });

  return NextResponse.json({ user: updated });
}
