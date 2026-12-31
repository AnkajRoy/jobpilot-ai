import { NextRequest, NextResponse } from "next/server";
import { checkApiAuthWithReason } from "@/lib/auth";
import { getUserEntitlements } from "@/lib/entitlements";

export async function GET(req: NextRequest) {
  const auth = await checkApiAuthWithReason(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user;
  const entitlements = await getUserEntitlements(user.id);
  return NextResponse.json({ entitlements });
}
