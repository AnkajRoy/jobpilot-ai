import { NextRequest, NextResponse } from "next/server";
import { getOwnerCookieOptions } from "@/lib/owner-auth";

export async function POST(req: NextRequest) {
  const opts = getOwnerCookieOptions(req);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(opts.name, "", { ...opts, maxAge: 0 });
  return res;
}
