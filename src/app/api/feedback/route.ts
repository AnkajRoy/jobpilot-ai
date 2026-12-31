import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiAuthUser } from "@/lib/auth";
import { logUserEventAsync } from "@/lib/drive-logger";

const feedbackSchema = z.object({
  message: z.string().trim().min(5, "Please share a few words of feedback").max(1000),
  rating: z.number().int().min(1).max(5).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.isGuest) {
    return NextResponse.json({ ok: true, preview: true });
  }

  const parsed = feedbackSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid feedback." }, { status: 400 });
  }

  logUserEventAsync({
    userId: user.id,
    event: "FEEDBACK",
    email: user.email,
    phone: user.phone,
    details: `${parsed.data.rating ? `[${parsed.data.rating}/5] ` : ""}${parsed.data.message}`,
  });

  return NextResponse.json({ ok: true });
}
