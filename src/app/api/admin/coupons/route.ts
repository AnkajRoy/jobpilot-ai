import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";

const createCouponSchema = z.object({
  code: z.string().trim().min(3).max(32).regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, - or _ only"),
  discountPercent: z.number().int().min(1).max(90),
  maxUses: z.number().int().min(1).max(100000).default(500),
});

const toggleCouponSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean(),
});

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const parsed = createCouponSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid coupon." }, { status: 400 });
  }

  const code = parsed.data.code.toUpperCase();
  const exists = await db.couponCode.findUnique({ where: { code } });
  if (exists) {
    return NextResponse.json({ error: "A coupon with that code already exists." }, { status: 409 });
  }

  const coupon = await db.couponCode.create({
    data: {
      code,
      discountPercent: parsed.data.discountPercent,
      maxUses: parsed.data.maxUses,
      isActive: true,
    },
  });

  return NextResponse.json({ coupon }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const parsed = toggleCouponSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid toggle payload." }, { status: 400 });
  }

  const coupon = await db.couponCode.update({
    where: { id: parsed.data.id },
    data: { isActive: parsed.data.isActive },
  });

  return NextResponse.json({ coupon });
}
