import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { safeJsonParse } from "@/lib/utils";
import type { BillingCycle, PlanTier } from "@/lib/plans";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string } };
        refund?: { entity?: { payment_id?: string } };
      };
    };

    const type = event.event ?? "";
    const paymentEntity = event.payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id ?? "";

    if (type === "payment.captured" && orderId) {
      const tx = await db.paymentTransaction.findUnique({ where: { providerOrderId: orderId } });
      if (tx && tx.status !== "CAPTURED") {
        const meta = safeJsonParse<{ planTier: PlanTier; billingCycle: BillingCycle; couponCode?: string }>(
          tx.metaJson,
          { planTier: "PRO", billingCycle: "MONTHLY" }
        );
        const now = new Date();
        const end = new Date(now);
        if (meta.billingCycle === "YEARLY") end.setFullYear(end.getFullYear() + 1);
        else end.setMonth(end.getMonth() + 1);

        await db.$transaction(async (prisma) => {
          const sub = await prisma.subscription.create({
            data: {
              userId: tx.userId,
              planTier: meta.planTier,
              billingCycle: meta.billingCycle,
              status: "ACTIVE",
              provider: "RAZORPAY",
              providerSubscriptionId: paymentId,
              amountInr: tx.amountInr,
              couponCode: meta.couponCode ?? "",
              currentPeriodStart: now,
              currentPeriodEnd: end,
            },
          });
          await prisma.paymentTransaction.update({
            where: { id: tx.id },
            data: { status: "CAPTURED", providerPaymentId: paymentId, subscriptionId: sub.id },
          });
          await prisma.user.update({
            where: { id: tx.userId },
            data: { planTier: meta.planTier, planExpiresAt: end },
          });
        });
      }
    } else if (type === "payment.failed" && orderId) {
      await db.paymentTransaction.updateMany({
        where: { providerOrderId: orderId, status: { not: "CAPTURED" } },
        data: { status: "FAILED", providerPaymentId: paymentId },
      });
    } else if (type === "refund.processed") {
      const refundPaymentId = event.payload?.refund?.entity?.payment_id;
      if (refundPaymentId) {
        const tx = await db.paymentTransaction.findFirst({
          where: { providerPaymentId: refundPaymentId },
        });
        if (tx) {
          await db.$transaction([
            db.paymentTransaction.update({
              where: { id: tx.id },
              data: { status: "REFUNDED" },
            }),
            db.user.update({
              where: { id: tx.userId },
              data: { planTier: "FREE", planExpiresAt: null },
            }),
          ]);
        }
      }
    }

    return NextResponse.json({ received: true, event: type });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
