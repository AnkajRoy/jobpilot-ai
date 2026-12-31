import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser, sanitizeSignupSource } from "@/lib/auth";
import { db } from "@/lib/db";

const VISITOR_COOKIE = "jp_vid";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      path?: string;
      referrer?: string;
    };
    const path = String(body.path || "/").slice(0, 180);
    // Skip logging internal API and Owner Portal pages
    if (path.startsWith("/owner") || path.startsWith("/api")) {
      return NextResponse.json({ skipped: true });
    }

    const rawVisitorId =
      req.cookies.get(VISITOR_COOKIE)?.value || crypto.randomBytes(12).toString("hex");
    const hashedVisitorId = crypto
      .createHash("sha256")
      .update(rawVisitorId)
      .digest("hex")
      .slice(0, 24);

    const ua = (req.headers.get("user-agent") || "").toLowerCase();
    const device = /mobile|android|iphone|ipad|ipod|blackberry|iemobile|opera mini/.test(ua)
      ? "mobile"
      : "desktop";

    const refCookie = req.cookies.get("jobpilot_ref")?.value;
    const rawRef = String(body.referrer || "").slice(0, 240);
    let source = refCookie ? sanitizeSignupSource(refCookie) : "direct";
    if (source === "direct" && rawRef) {
      if (/instagram\./i.test(rawRef)) source = "ig";
      else if (/youtube\.|youtu\.be/i.test(rawRef)) source = "yt";
      else if (/linkedin\./i.test(rawRef)) source = "linkedin";
      else if (/google\./i.test(rawRef)) source = "google";
    }

    const user = await getApiAuthUser(req).catch(() => null);

    await db.siteVisit.create({
      data: {
        path,
        visitorId: hashedVisitorId,
        userId: user && !user.isGuest ? user.id : null,
        referrer: rawRef || null,
        source,
        device,
      },
    });

    const res = NextResponse.json({ ok: true });
    if (!req.cookies.get(VISITOR_COOKIE)?.value) {
      const isHttps =
        req.headers.get("x-forwarded-proto") === "https" ||
        req.nextUrl.protocol === "https:";
      res.cookies.set(VISITOR_COOKIE, rawVisitorId, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return res;
  } catch {
    // Non-blocking tracker should never disrupt user navigation
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
