import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser, getSessionCookieOptions } from "@/lib/auth";
import { logUserEventAsync } from "@/lib/drive-logger";

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (user && !user.isGuest) {
    logUserEventAsync({
      userId: user.id,
      event: "LOGOUT",
      email: user.email,
      phone: user.phone,
      details: "User signed out",
    });
  }
  const opts = getSessionCookieOptions(req);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(opts.name, "", { ...opts, maxAge: 0 });
  return res;
}
