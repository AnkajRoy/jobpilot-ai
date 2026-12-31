import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "./db";
import { isUserApprovalBlocked } from "./approval-gate";
import { normalizePlanTier, type PlanTier } from "./plans";

export const SESSION_COOKIE_NAME = "jobpilot_session";
export const DEMO_GUEST_ID = "demo-static";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  isGuest: boolean;
  role: "USER" | "ADMIN";
  planTier: PlanTier;
  planExpiresAt: Date | null;
  loginCount: number;
  lastLoginAt: Date | null;
  isReturningUser: boolean;
  signupSource: string | null;
  sessionVersion: number;
  isBlocked: boolean;
  blockReason: string | null;
  approvalStatus: string;
  paymentRef: string | null;
  lastSeenAt: Date | null;
  createdAt: Date;
}

export const STATIC_GUEST_USER: AuthUser = {
  id: DEMO_GUEST_ID,
  email: "demo@preview.jobpilot.local",
  name: "Aarav Sharma (Guest Preview)",
  phone: "+91 98765 43210",
  isGuest: true,
  role: "USER",
  planTier: "FREE",
  planExpiresAt: null,
  loginCount: 1,
  lastLoginAt: new Date(),
  isReturningUser: false,
  signupSource: "demo",
  sessionVersion: 1,
  isBlocked: false,
  blockReason: null,
  approvalStatus: "AUTO_APPROVED_LAUNCH",
  paymentRef: null,
  lastSeenAt: new Date(),
  createdAt: new Date("2026-12-30T00:00:00Z"),
};

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  return crypto
    .createHash("sha256")
    .update(`jobpilot-local-dev-${process.env.DATABASE_URL ?? "sqlite"}`)
    .digest("hex");
}

export function isConfiguredAdminEmail(email: string): boolean {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!configured) return false;
  return email.trim().toLowerCase() === configured;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  isGuest: boolean;
  sv?: number; // sessionVersion for instant force-logout revocation
  exp: number;
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(user: {
  id: string;
  email: string;
  name: string;
  isGuest: boolean;
  sessionVersion?: number;
}): string {
  const payload: SessionPayload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    isGuest: user.isGuest,
    sv: user.sessionVersion ?? 1,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expected = signPayload(payloadB64);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!decoded.uid || !decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getSessionCookieOptions(req?: NextRequest) {
  const forwardedProto = req?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    req?.nextUrl.protocol === "https:" ||
    (process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false);

  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps && process.env.FORCE_INSECURE_COOKIES !== "true",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

function hydrateUser(user: {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  isGuest: boolean;
  role: string;
  planTier: string;
  planExpiresAt: Date | null;
  loginCount: number;
  lastLoginAt: Date | null;
  isReturningUser: boolean;
  signupSource: string | null;
  sessionVersion: number;
  isBlocked: boolean;
  blockReason: string | null;
  approvalStatus: string;
  paymentRef: string | null;
  lastSeenAt: Date | null;
  createdAt: Date;
}): AuthUser {
  const role: "USER" | "ADMIN" =
    user.role === "ADMIN" || isConfiguredAdminEmail(user.email) ? "ADMIN" : "USER";
  let planTier = normalizePlanTier(user.planTier);
  if (
    planTier !== "FREE" &&
    user.planExpiresAt &&
    user.planExpiresAt.getTime() < Date.now()
  ) {
    planTier = "FREE";
  }
  return {
    ...user,
    role,
    planTier,
  };
}

const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  phone: true,
  isGuest: true,
  role: true,
  planTier: true,
  planExpiresAt: true,
  loginCount: true,
  lastLoginAt: true,
  isReturningUser: true,
  signupSource: true,
  sessionVersion: true,
  isBlocked: true,
  blockReason: true,
  approvalStatus: true,
  paymentRef: true,
  lastSeenAt: true,
  createdAt: true,
} as const;

export function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

function touchLastSeenAsync(userId: string, lastSeenAt: Date | null, req?: NextRequest) {
  const now = Date.now();
  // Throttle DB heartbeat to once every 60 seconds per user
  if (lastSeenAt && now - lastSeenAt.getTime() < 60_000) return;
  const ip = req ? extractClientIp(req) : undefined;
  const ua = req?.headers.get("user-agent")?.slice(0, 240);
  void db.user
    .update({
      where: { id: userId },
      data: {
        lastSeenAt: new Date(now),
        ...(ip ? { lastIp: ip } : {}),
        ...(ua ? { lastUserAgent: ua } : {}),
      },
    })
    .catch(() => {});
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  if (payload.isGuest && payload.uid === DEMO_GUEST_ID) {
    return STATIC_GUEST_USER;
  }

  const user = await db.user.findUnique({
    where: { id: payload.uid },
    select: USER_SELECT,
  });
  if (!user) return null;

  // Instant Force Logout & Block check
  if (user.isBlocked) return null;
  if ((payload.sv ?? 1) !== user.sessionVersion) return null;

  touchLastSeenAsync(user.id, user.lastSeenAt);
  return hydrateUser(user);
}

export async function getApiAuthUser(req: NextRequest): Promise<AuthUser | null> {
  const workerToken = process.env.WORKER_API_TOKEN?.trim();
  const authHeader = req.headers.get("authorization");
  if (workerToken && authHeader === `Bearer ${workerToken}`) {
    const targetUserId = req.headers.get("x-jobpilot-user-id");
    if (!targetUserId) return null;
    const user = await db.user.findUnique({
      where: { id: targetUserId },
      select: USER_SELECT,
    });
    if (!user || user.isBlocked) return null;
    return hydrateUser(user);
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  if (payload.isGuest && payload.uid === DEMO_GUEST_ID) {
    return STATIC_GUEST_USER;
  }

  const user = await db.user.findUnique({
    where: { id: payload.uid },
    select: USER_SELECT,
  });
  if (!user) return null;

  // Instant Force Logout & Block check
  if (user.isBlocked) return null;
  if ((payload.sv ?? 1) !== user.sessionVersion) return null;

  touchLastSeenAsync(user.id, user.lastSeenAt, req);
  return hydrateUser(user);
}

/**
 * Returns structured 401/403 NextResponse when a user's session was revoked, blocked, or awaits approval.
 */
export async function checkApiAuthWithReason(req: NextRequest): Promise<
  | { user: AuthUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const workerToken = process.env.WORKER_API_TOKEN?.trim();
  const authHeader = req.headers.get("authorization");
  if (workerToken && authHeader === `Bearer ${workerToken}`) {
    const targetUserId = req.headers.get("x-jobpilot-user-id");
    if (!targetUserId) {
      return {
        user: null,
        errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
      };
    }
    const user = await db.user.findUnique({
      where: { id: targetUserId },
      select: USER_SELECT,
    });
    if (!user) {
      return {
        user: null,
        errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
      };
    }
    if (user.isBlocked) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          {
            code: "ACCOUNT_BLOCKED",
            error: user.blockReason || "Your account has been suspended by the administrator.",
          },
          { status: 403 }
        ),
      };
    }
    return { user: hydrateUser(user), errorResponse: null };
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  if (payload.isGuest && payload.uid === DEMO_GUEST_ID) {
    return { user: STATIC_GUEST_USER, errorResponse: null };
  }

  const user = await db.user.findUnique({
    where: { id: payload.uid },
    select: USER_SELECT,
  });

  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  if (user.isBlocked) {
    const opts = getSessionCookieOptions(req);
    const res = NextResponse.json(
      {
        code: "ACCOUNT_BLOCKED",
        error: user.blockReason || "Your account has been suspended by the administrator.",
      },
      { status: 403 }
    );
    res.cookies.set(opts.name, "", { ...opts, maxAge: 0 });
    return { user: null, errorResponse: res };
  }

  if ((payload.sv ?? 1) !== user.sessionVersion) {
    const opts = getSessionCookieOptions(req);
    const res = NextResponse.json(
      {
        code: "SESSION_REVOKED",
        message: "You were signed out by the administrator.",
        error: "You were signed out by the administrator.",
      },
      { status: 401 }
    );
    res.cookies.set(opts.name, "", { ...opts, maxAge: 0 });
    return { user: null, errorResponse: res };
  }

  touchLastSeenAsync(user.id, user.lastSeenAt, req);
  return { user: hydrateUser(user), errorResponse: null };
}

export function approvalBlockedResponse(user: AuthUser): NextResponse | null {
  if (user.isGuest || user.role === "ADMIN") return null;
  if (isUserApprovalBlocked(user.approvalStatus)) {
    return NextResponse.json(
      {
        code: "APPROVAL_REQUIRED",
        status: user.approvalStatus,
        error:
          user.approvalStatus === "REJECTED"
            ? "Your payment approval request was declined. Please contact support or submit a valid payment reference."
            : "Your account is awaiting Owner approval. Submit your UPI UTR / Razorpay Payment ID to unlock access.",
      },
      { status: 403 }
    );
  }
  return null;
}

export function sanitizeSignupSource(raw: string | null | undefined): string {
  if (!raw) return "direct";
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  return cleaned || "direct";
}
