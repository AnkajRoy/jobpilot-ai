import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { isGoogleOAuthConfigured } from "@/lib/auth";

export async function GET(req: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", req.url));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID!.trim();
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
    req.nextUrl.origin;
  const redirectUri = `${origin}/api/auth/google/callback`;
  const state = crypto.randomBytes(16).toString("hex");
  const ref = req.nextUrl.searchParams.get("ref") || "";

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(authUrl.toString());
  const secure = req.headers.get("x-forwarded-proto") === "https" || origin.startsWith("https://");
  res.cookies.set("jobpilot_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 300,
  });
  if (ref) {
    res.cookies.set("jobpilot_ref", ref.slice(0, 24), {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 3600,
    });
  }
  return res;
}
