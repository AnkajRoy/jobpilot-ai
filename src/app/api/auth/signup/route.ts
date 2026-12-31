import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSessionToken, getSessionCookieOptions, hashPassword } from "@/lib/auth";
import { signupSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signup input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await db.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        isGuest: false,
        profile: {
          create: {
            fullName: parsed.data.name,
            email,
          },
        },
      },
      select: { id: true, name: true, email: true, isGuest: true },
    });

    const token = createSessionToken(user);
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(getSessionCookieOptions(req).name, token, getSessionCookieOptions(req));
    return res;
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json({ error: "Unable to create account." }, { status: 500 });
  }
}
