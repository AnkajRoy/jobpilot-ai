import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  createSessionToken,
  extractClientIp,
  getSessionCookieOptions,
  isConfiguredAdminEmail,
  verifyPassword,
} from "@/lib/auth";
import { logUserEventAsync } from "@/lib/drive-logger";
import { loginSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const found = await db.user.findUnique({ where: { email } });
    if (!found || !(await verifyPassword(parsed.data.password, found.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (found.isBlocked) {
      return NextResponse.json(
        {
          code: "ACCOUNT_BLOCKED",
          error: found.blockReason || "Your account has been suspended by the administrator.",
        },
        { status: 403 }
      );
    }

    const now = new Date();
    const updated = await db.user.update({
      where: { id: found.id },
      data: {
        loginCount: found.loginCount + 1,
        lastLoginAt: now,
        lastSeenAt: now,
        lastIp: extractClientIp(req),
        lastUserAgent: req.headers.get("user-agent")?.slice(0, 240),
        isReturningUser: true,
        ...(isConfiguredAdminEmail(found.email) && found.role !== "ADMIN"
          ? { role: "ADMIN" }
          : {}),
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
        sessionVersion: true,
        approvalStatus: true,
      },
    });

    logUserEventAsync({
      userId: updated.id,
      event: "LOGIN",
      email: updated.email,
      phone: updated.phone,
      details: `Returning login #${updated.loginCount}`,
    });

    const token = createSessionToken(updated);
    const opts = getSessionCookieOptions(req);
    const res = NextResponse.json({ user: updated });
    res.cookies.set(opts.name, token, opts);
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Unable to sign in." }, { status: 500 });
  }
}
