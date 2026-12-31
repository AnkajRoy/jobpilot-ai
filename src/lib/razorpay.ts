import crypto from "crypto";
import { db } from "./db";
import { getPlanPriceInr, type BillingCycle, type PlanTier } from "./plans";

export function getBillingMode(): "razorpay" | "mock" {
  const mode = process.env.BILLING_MODE?.trim().toLowerCase();
  if (
    mode === "razorpay" &&
    process.env.RAZORPAY_KEY_ID?.trim() &&
    process.env.RAZORPAY_KEY_SECRET?.trim()
  ) {
    return "razorpay";
  }
  return "mock";
}

export async function calculateServerOrderAmount(params: {
  planTier: PlanTier;
  billingCycle: BillingCycle;
  couponCode?: string;
}): Promise<{
  baseAmountInr: number;
  discountPercent: number;
  discountAmountInr: number;
  finalAmountInr: number;
  appliedCoupon: string;
  couponError?: string;
}> {
  const baseAmountInr = getPlanPriceInr(params.planTier, params.billingCycle);
  const rawCode = params.couponCode?.trim().toUpperCase() || "";

  if (!rawCode) {
    return {
      baseAmountInr,
      discountPercent: 0,
      discountAmountInr: 0,
      finalAmountInr: baseAmountInr,
      appliedCoupon: "",
    };
  }

  const coupon = await db.couponCode.findUnique({ where: { code: rawCode } });
  if (!coupon || !coupon.isActive) {
    return {
      baseAmountInr,
      discountPercent: 0,
      discountAmountInr: 0,
      finalAmountInr: baseAmountInr,
      appliedCoupon: "",
      couponError: "Invalid or inactive promo code.",
    };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return {
      baseAmountInr,
      discountPercent: 0,
      discountAmountInr: 0,
      finalAmountInr: baseAmountInr,
      appliedCoupon: "",
      couponError: "This promo code has expired.",
    };
  }
  if (coupon.usedCount >= coupon.maxUses) {
    return {
      baseAmountInr,
      discountPercent: 0,
      discountAmountInr: 0,
      finalAmountInr: baseAmountInr,
      appliedCoupon: "",
      couponError: "This promo code has reached its redemption limit.",
    };
  }

  const discountPercent = Math.max(0, Math.min(90, coupon.discountPercent));
  const discountAmountInr = Math.round((baseAmountInr * discountPercent) / 100);
  const finalAmountInr = Math.max(1, baseAmountInr - discountAmountInr);

  return {
    baseAmountInr,
    discountPercent,
    discountAmountInr,
    finalAmountInr,
    appliedCoupon: coupon.code,
  };
}

export async function createRazorpayOrder(params: {
  amountInr: number;
  receipt: string;
  notes: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string }> {
  const keyId = process.env.RAZORPAY_KEY_ID!.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET!.trim();
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountInr * 100, // Razorpay uses paise
      currency: "INR",
      receipt: params.receipt,
      notes: params.notes,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Razorpay order creation failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return (await res.json()) as { id: string; amount: number; currency: string };
}

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signMockOrderToken(orderId: string): string {
  const secret = process.env.AUTH_SECRET?.trim() || "jobpilot-mock-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`mock:${orderId}`)
    .digest("hex");
}

export function verifyMockOrderToken(orderId: string, token: string): boolean {
  const expected = signMockOrderToken(orderId);
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
