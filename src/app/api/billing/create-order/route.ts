import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  calculateServerOrderAmount,
  createRazorpayOrder,
  getBillingMode,
  signMockOrderToken,
} from "@/lib/razorpay";

const createOrderSchema = z.object({
  planTier: z.enum(["PRO", "CAREER_MAX"]),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]),
  couponCode: z.string().trim().max(40).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in before upgrading." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid plan selection." }, { status: 400 });
    }

    const pricing = await calculateServerOrderAmount(parsed.data);
    if (pricing.couponError) {
      return NextResponse.json({ error: pricing.couponError }, { status: 400 });
    }

    const billingMode = getBillingMode();
    let orderId = "";

    if (billingMode === "razorpay") {
      const order = await createRazorpayOrder({
        amountInr: pricing.finalAmountInr,
        receipt: `jp_${user.id.slice(-8)}_${Date.now()}`,
        notes: {
          userId: user.id,
          planTier: parsed.data.planTier,
          billingCycle: parsed.data.billingCycle,
          couponCode: pricing.appliedCoupon,
        },
      });
      orderId = order.id;
    } else {
      orderId = `order_mock_${crypto.randomBytes(6).toString("hex")}`;
    }

    await db.paymentTransaction.create({
      data: {
        userId: user.id,
        providerOrderId: orderId,
        amountInr: pricing.finalAmountInr,
        currency: "INR",
        status: "CREATED",
        metaJson: JSON.stringify({
          planTier: parsed.data.planTier,
          billingCycle: parsed.data.billingCycle,
          couponCode: pricing.appliedCoupon,
          discountPercent: pricing.discountPercent,
          baseAmountInr: pricing.baseAmountInr,
          mode: billingMode,
        }),
      },
    });

    return NextResponse.json({
      mode: billingMode,
      orderId,
      amountInr: pricing.finalAmountInr,
      amountPaise: pricing.finalAmountInr * 100,
      currency: "INR",
      pricing,
      razorpayKeyId: billingMode === "razorpay" ? process.env.RAZORPAY_KEY_ID?.trim() : null,
      mockToken: billingMode === "mock" ? signMockOrderToken(orderId) : null,
      prefill: { name: user.name, email: user.email },
    });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Could not initialize checkout order." }, { status: 500 });
  }
}
