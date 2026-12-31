import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  STATIC_GUEST_USER,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  // Strictly stateless static preview session: 0 DB writes, 0 Gemini API calls.
  const token = createSessionToken({
    id: STATIC_GUEST_USER.id,
    email: STATIC_GUEST_USER.email,
    name: STATIC_GUEST_USER.name,
    isGuest: true,
  });

  const opts = getSessionCookieOptions(req);
  const res = NextResponse.json({
    user: {
      id: STATIC_GUEST_USER.id,
      name: STATIC_GUEST_USER.name,
      email: STATIC_GUEST_USER.email,
      isGuest: true,
      planTier: "FREE",
      role: "USER",
    },
    demo: true,
  });
  res.cookies.set(opts.name, token, opts);
  return res;
}
