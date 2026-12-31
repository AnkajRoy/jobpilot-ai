import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  getBillingMode,
  verifyMockOrderToken,
  verifyRazorpayPaymentSignature,
} from "@/lib/razorpay";
import { safeJsonParse } from "@/lib/utils";
import type { BillingCycle, PlanTier } from "@/lib/plans";

const verifySchema = z.object({
  orderId: z.string().min(4),
  paymentId: z.string().optional(),
  signature: z.string().optional(),
  mockToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const parsed = verifySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid verification payload." }, { status: 400 });
    }

    const tx = await db.paymentTransaction.findUnique({
      where: { providerOrderId: parsed.data.orderId },
    });

    if (!tx || tx.userId !== user.id) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (tx.status === "CAPTURED") {
      return NextResponse.json({ ok: true, alreadyCaptured: true });
    }

    const meta = safeJsonParse<{
      planTier: PlanTier;
      billingCycle: BillingCycle;
      couponCode?: string;
      mode?: string;
    }>(tx.metaJson, { planTier: "PRO", billingCycle: "MONTHLY" });

    const billingMode = meta.mode === "razorpay" ? "razorpay" : getBillingMode();
    let paymentId = parsed.data.paymentId ?? "";

    if (billingMode === "razorpay") {
      if (
        !parsed.data.paymentId ||
        !parsed.data.signature ||
        !verifyRazorpayPaymentSignature(
          parsed.data.orderId,
          parsed.data.paymentId,
          parsed.data.signature
        )
      ) {
        return NextResponse.json({ error: "Invalid payment signature." }, { status: 400 });
      }
    } else {
      if (!parsed.data.mockToken || !verifyMockOrderToken(parsed.data.orderId, parsed.data.mockToken)) {
        return NextResponse.json({ error: "Invalid sandbox verification token." }, { status: 400 });
      }
      paymentId = `pay_mock_${crypto.randomBytes(6).toString("hex")}`;
    }

    const now = new Date();
    const periodEnd = new Date(now);
    if (meta.billingCycle === "YEARLY") {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const subscription = await db.$transaction(async (prisma) => {
      // Cancel older active subscriptions for clean single active state
      await prisma.subscription.updateMany({
        where: { userId: user.id, status: "ACTIVE" },
        data: { status: "EXPIRED" },
      });

      const sub = await prisma.subscription.create({
        data: {
          userId: user.id,
          planTier: meta.planTier,
          billingCycle: meta.billingCycle,
          status: "ACTIVE",
          provider: billingMode === "razorpay" ? "RAZORPAY" : "MOCK",
          providerSubscriptionId: paymentId,
          amountInr: tx.amountInr,
          couponCode: meta.couponCode ?? "",
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      });

      await prisma.paymentTransaction.update({
        where: { id: tx.id },
        data: {
          subscriptionId: sub.id,
          providerPaymentId: paymentId,
          status: "CAPTURED",
          receiptUrl: `/billing?receipt=${tx.id}`,
        },
      });

      await prisma.user.update({
        where: { id: user.id },
        data: {
          planTier: meta.planTier,
          planExpiresAt: periodEnd,
        },
      });

      if (meta.couponCode) {
        await prisma.couponCode.updateMany({
          where: { code: meta.couponCode },
          data: { usedCount: { increment: 1 } },
        });
      }

      return sub;
    });

    return NextResponse.json({
      ok: true,
      planTier: subscription.planTier,
      periodEnd: subscription.currentPeriodEnd.toISOString(),
      mode: billingMode,
    });
  } catch (err) {
    console.error("Verify payment error:", err);
    return NextResponse.json({ error: "Payment verification failed." }, { status: 500 });
  }
}
