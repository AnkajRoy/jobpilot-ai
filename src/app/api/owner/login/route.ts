import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractClientIp } from "@/lib/auth";
import {
  checkOwnerLoginRateLimit,
  clearOwnerLoginFailures,
  createOwnerSessionToken,
  getOwnerCookieOptions,
  isOwnerEnvConfigured,
  recordOwnerLoginFailure,
  verifyOwnerCredentials,
} from "@/lib/owner-auth";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req);
  const rl = checkOwnerLoginRateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed attempts. Try again in ${Math.ceil(rl.retryAfterSec / 60)} minute(s).`,
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  if (!isOwnerEnvConfigured()) {
    return NextResponse.json(
      { error: "Owner credentials (OWNER_EMAIL / OWNER_PASSWORD) are not configured on this server." },
      { status: 503 }
    );
  }

  const parsed = loginSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials format." }, { status: 400 });
  }

  const ok = await verifyOwnerCredentials(parsed.data.email, parsed.data.password);
  if (!ok) {
    recordOwnerLoginFailure(ip);
    return NextResponse.json({ error: "Invalid owner email or password." }, { status: 401 });
  }

  clearOwnerLoginFailures(ip);
  const token = createOwnerSessionToken(parsed.data.email);
  const opts = getOwnerCookieOptions(req);
  const res = NextResponse.json({ ok: true, owner: { email: parsed.data.email.toLowerCase() } });
  res.cookies.set(opts.name, token, opts);
  return res;
}
