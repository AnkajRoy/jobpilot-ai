import { NextRequest, NextResponse } from "next/server";
import { checkApiAuthWithReason } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await checkApiAuthWithReason(req);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ user });
}
