import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { db } from "./db";
import { normalizePlanTier, type PlanTier } from "./plans";

export const SESSION_COOKIE_NAME = "jobpilot_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  isGuest: boolean;
  role: "USER" | "ADMIN";
  planTier: PlanTier;
  planExpiresAt: Date | null;
  createdAt: Date;
}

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
}): string {
  const payload: SessionPayload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    isGuest: user.isGuest,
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
  isGuest: boolean;
  role: string;
  planTier: string;
  planExpiresAt: Date | null;
  createdAt: Date;
}): AuthUser {
  const role: "USER" | "ADMIN" =
    user.role === "ADMIN" || isConfiguredAdminEmail(user.email) ? "ADMIN" : "USER";
  let planTier = normalizePlanTier(user.planTier);
  // Gracefully downgrade expired paid plans in memory until webhook/renewal updates DB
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
  isGuest: true,
  role: true,
  planTier: true,
  planExpiresAt: true,
  createdAt: true,
} as const;

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = await db.user.findUnique({
    where: { id: payload.uid },
    select: USER_SELECT,
  });
  return user ? hydrateUser(user) : null;
}

export async function getApiAuthUser(req: NextRequest): Promise<AuthUser | null> {
  const workerToken = process.env.WORKER_API_TOKEN?.trim();
  const authHeader = req.headers.get("authorization");
  if (workerToken && authHeader === `Bearer ${workerToken}`) {
    const targetUserId = req.headers.get("x-jobpilot-user-id");
    const user = targetUserId
      ? await db.user.findUnique({ where: { id: targetUserId }, select: USER_SELECT })
      : await db.user.findFirst({ orderBy: { createdAt: "desc" }, select: USER_SELECT });
    return user ? hydrateUser(user) : null;
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = await db.user.findUnique({
    where: { id: payload.uid },
    select: USER_SELECT,
  });
  return user ? hydrateUser(user) : null;
}
