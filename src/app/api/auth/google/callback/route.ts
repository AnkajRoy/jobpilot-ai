import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  extractClientIp,
  getSessionCookieOptions,
  hashPassword,
  isConfiguredAdminEmail,
  isGoogleOAuthConfigured,
  sanitizeSignupSource,
} from "@/lib/auth";
import { getDefaultSignupApprovalStatus } from "@/lib/approval-gate";
import { db } from "@/lib/db";
import { logUserEventAsync } from "@/lib/drive-logger";
import { sendNewSignupAlertAsync } from "@/lib/notify";

export async function GET(req: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", req.url));
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const savedState = req.cookies.get("jobpilot_oauth_state")?.value;

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(new URL("/login?error=oauth_state_mismatch", req.url));
  }

  try {
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
      req.nextUrl.origin;
    const redirectUri = `${origin}/api/auth/google/callback`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_token_failed", req.url));
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/login?error=oauth_no_token", req.url));
    }

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_profile_failed", req.url));
    }

    const profile = (await profileRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    if (!profile.email || profile.email_verified === false) {
      return NextResponse.redirect(new URL("/login?error=email_unverified", req.url));
    }

    const email = profile.email.toLowerCase();
    const clientIp = extractClientIp(req);
    const userAgent = req.headers.get("user-agent")?.slice(0, 240) ?? null;
    const existing = await db.user.findUnique({ where: { email } });
    if (existing?.isBlocked) {
      return NextResponse.redirect(new URL("/login?error=account_blocked", origin));
    }

    let user;
    let isNew = false;

    if (!existing) {
      isNew = true;
      const signupSource = sanitizeSignupSource(req.cookies.get("jobpilot_ref")?.value);
      const role = isConfiguredAdminEmail(email) ? "ADMIN" : "USER";
      const approvalStatus = role === "ADMIN" ? "APPROVED" : getDefaultSignupApprovalStatus();
      const passwordHash = await hashPassword(crypto.randomBytes(24).toString("hex"));
      user = await db.user.create({
        data: {
          name: profile.name?.trim() || email.split("@")[0],
          email,
          passwordHash,
          isGuest: false,
          role,
          loginCount: 1,
          lastLoginAt: new Date(),
          lastSeenAt: new Date(),
          lastIp: clientIp,
          lastUserAgent: userAgent,
          isReturningUser: false,
          signupSource,
          sessionVersion: 1,
          approvalStatus,
          profile: {
            create: {
              fullName: profile.name?.trim() || email.split("@")[0],
              email,
            },
          },
        },
      });
    } else {
      user = await db.user.update({
        where: { id: existing.id },
        data: {
          loginCount: existing.loginCount + 1,
          lastLoginAt: new Date(),
          lastSeenAt: new Date(),
          lastIp: clientIp,
          lastUserAgent: userAgent,
          isReturningUser: true,
          ...(isConfiguredAdminEmail(email) && existing.role !== "ADMIN"
            ? { role: "ADMIN", approvalStatus: "APPROVED" }
            : {}),
        },
      });
    }

    logUserEventAsync({
      userId: user.id,
      event: isNew ? "SIGNUP" : "LOGIN",
      email: user.email,
      phone: user.phone,
      details: isNew
        ? `Google Sign-In signup via ${user.signupSource || "direct"} (${user.approvalStatus})`
        : `Google Sign-In returning login #${user.loginCount}`,
    });
    if (isNew) {
      sendNewSignupAlertAsync({
        name: user.name,
        email: user.email,
        phone: user.phone,
        source: user.signupSource,
      });
    }

    const token = createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      isGuest: false,
      sessionVersion: user.sessionVersion,
    });
    const opts = getSessionCookieOptions(req);
    const res = NextResponse.redirect(new URL("/dashboard", origin));
    res.cookies.set(opts.name, token, opts);
    res.cookies.set("jobpilot_oauth_state", "", { ...opts, maxAge: 0 });
    return res;
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(new URL("/login?error=oauth_error", req.url));
  }
}
