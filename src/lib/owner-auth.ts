import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

export const OWNER_COOKIE_NAME = "owner_session";
const OWNER_SESSION_MAX_AGE = 60 * 60 * 12; // 12 hours

// In-memory rate limit map: IP -> failed attempt timestamps (max 5 per 15 min)
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const failedLoginMap = new Map<string, number[]>();

export function checkOwnerLoginRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const recent = (failedLoginMap.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  failedLoginMap.set(ip, recent);
  if (recent.length >= MAX_FAILED_ATTEMPTS) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordOwnerLoginFailure(ip: string) {
  const now = Date.now();
  const recent = (failedLoginMap.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  recent.push(now);
  failedLoginMap.set(ip, recent);
}

export function clearOwnerLoginFailures(ip: string) {
  failedLoginMap.delete(ip);
}

function getOwnerSecret(): string {
  const configured = process.env.OWNER_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  const fallback = process.env.AUTH_SECRET?.trim() || "owner-local-dev";
  return crypto
    .createHash("sha256")
    .update(`scriptwise-owner-session:${fallback}`)
    .digest("hex");
}

export function isOwnerEnvConfigured(): boolean {
  const email = process.env.OWNER_EMAIL?.trim();
  const password = process.env.OWNER_PASSWORD;
  const passwordHash = process.env.OWNER_PASSWORD_HASH?.trim();
  return Boolean(email && (password || passwordHash));
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function verifyOwnerCredentials(
  emailInput: string,
  passwordInput: string
): Promise<boolean> {
  const envEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const envPassword = process.env.OWNER_PASSWORD;
  const envPasswordHash = process.env.OWNER_PASSWORD_HASH?.trim();

  if (!envEmail || (!envPassword && !envPasswordHash)) {
    return false;
  }

  const emailMatches = safeEqualStrings(
    emailInput.trim().toLowerCase(),
    envEmail
  );

  let passwordMatches = false;
  if (envPasswordHash) {
    passwordMatches = await bcrypt.compare(passwordInput, envPasswordHash);
  } else if (envPassword) {
    passwordMatches = safeEqualStrings(passwordInput, envPassword);
  }

  return emailMatches && passwordMatches;
}

interface OwnerPayload {
  role: "OWNER";
  email: string;
  exp: number;
}

function sign(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getOwnerSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createOwnerSessionToken(email: string): string {
  const payload: OwnerPayload = {
    role: "OWNER",
    email: email.trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + OWNER_SESSION_MAX_AGE,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${payloadB64}.${sign(payloadB64)}`;
}

export function verifyOwnerSessionToken(token: string | undefined): OwnerPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expected = sign(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as OwnerPayload;
    if (decoded.role !== "OWNER" || !decoded.email || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getOwnerCookieOptions(req?: NextRequest) {
  const forwardedProto = req?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    req?.nextUrl.protocol === "https:" ||
    (process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false);

  return {
    name: OWNER_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps && process.env.FORCE_INSECURE_COOKIES !== "true",
    path: "/",
    maxAge: OWNER_SESSION_MAX_AGE,
  };
}

export async function getOwnerSession(): Promise<OwnerPayload | null> {
  const store = await cookies();
  const token = store.get(OWNER_COOKIE_NAME)?.value;
  return verifyOwnerSessionToken(token);
}

export function getOwnerApiSession(req: NextRequest): OwnerPayload | null {
  const token = req.cookies.get(OWNER_COOKIE_NAME)?.value;
  return verifyOwnerSessionToken(token);
}
