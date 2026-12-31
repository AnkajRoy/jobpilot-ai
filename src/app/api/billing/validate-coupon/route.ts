import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiAuthUser } from "@/lib/auth";
import { calculateServerOrderAmount } from "@/lib/razorpay";

const schema = z.object({
  planTier: z.enum(["PRO", "CAREER_MAX"]),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]),
  couponCode: z.string().trim().max(40).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to apply a promo code." }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid coupon request." }, { status: 400 });
  }
  const pricing = await calculateServerOrderAmount(parsed.data);
  if (pricing.couponError) {
    return NextResponse.json({ error: pricing.couponError }, { status: 400 });
  }
  return NextResponse.json({ pricing });
}
