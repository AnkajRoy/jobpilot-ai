import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  createSessionToken,
  getSessionCookieOptions,
  hashPassword,
  isConfiguredAdminEmail,
  sanitizeSignupSource,
} from "@/lib/auth";
import { logUserEventAsync } from "@/lib/drive-logger";
import { sendNewSignupAlertAsync } from "@/lib/notify";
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

    const phone = parsed.data.phone || null;
    const signupSource = sanitizeSignupSource(
      parsed.data.signupSource || req.cookies.get("jobpilot_ref")?.value
    );
    const role = isConfiguredAdminEmail(email) ? "ADMIN" : "USER";
    const passwordHash = await hashPassword(parsed.data.password);
    const now = new Date();

    const user = await db.user.create({
      data: {
        name: parsed.data.name,
        email,
        phone,
        passwordHash,
        isGuest: false,
        role,
        loginCount: 1,
        lastLoginAt: now,
        isReturningUser: false,
        signupSource,
        profile: {
          create: {
            fullName: parsed.data.name,
            email,
            phone: phone ?? "",
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isGuest: true,
        role: true,
        planTier: true,
        loginCount: true,
        isReturningUser: true,
        signupSource: true,
      },
    });

    // Fire-and-forget Google Sheets + optional email alert
    logUserEventAsync({
      userId: user.id,
      event: "SIGNUP",
      email: user.email,
      phone: user.phone,
      details: `New signup via ${signupSource} (${role})`,
    });
    sendNewSignupAlertAsync({
      name: user.name,
      email: user.email,
      phone: user.phone,
      source: signupSource,
    });

    const token = createSessionToken(user);
    const opts = getSessionCookieOptions(req);
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(opts.name, token, opts);
    return res;
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json({ error: "Unable to create account." }, { status: 500 });
  }
}
