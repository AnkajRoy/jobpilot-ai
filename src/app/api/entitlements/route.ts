import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { getUserEntitlements } from "@/lib/entitlements";

export async function GET(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const entitlements = await getUserEntitlements(user.id);
  return NextResponse.json({ entitlements });
}
