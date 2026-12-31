import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { logUserEventAsync } from "@/lib/drive-logger";

const schema = z.object({
  paymentRef: z
    .string()
    .trim()
    .min(6, "Enter a valid UPI UTR or Razorpay Payment ID (min 6 characters)")
    .max(100),
});

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.isGuest) return NextResponse.json({ error: "Sign up to submit a payment reference." }, { status: 403 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payment reference." }, { status: 400 });
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      paymentRef: parsed.data.paymentRef,
      approvalStatus: "PENDING_APPROVAL",
      rejectedAt: null,
    },
    select: { id: true, paymentRef: true, approvalStatus: true },
  });

  logUserEventAsync({
    userId: user.id,
    event: "PAYMENT_SUBMITTED",
    email: user.email,
    phone: user.phone,
    details: `Submitted payment ref / UTR: ${parsed.data.paymentRef}`,
  });

  return NextResponse.json({ ok: true, ...updated });
}
