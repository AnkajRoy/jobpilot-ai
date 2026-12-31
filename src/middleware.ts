import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === "/owner") {
    const ownerCookie = req.cookies.get("owner_session")?.value;
    if (!ownerCookie) {
      return NextResponse.redirect(new URL("/owner/login", req.url));
    }
    return NextResponse.next();
  }

  const ref = req.nextUrl.searchParams.get("ref");
  if (!ref) return NextResponse.next();

  const cleaned = ref.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  if (!cleaned) return NextResponse.next();

  const res = NextResponse.next();
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" ||
    req.nextUrl.protocol === "https:";
  res.cookies.set("jobpilot_ref", cleaned, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days attribution window
  });
  return res;
}

export const config = {
  matcher: ["/", "/login", "/signup", "/pricing", "/owner"],
};
