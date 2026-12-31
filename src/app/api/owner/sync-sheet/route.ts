import { NextRequest, NextResponse } from "next/server";
import { syncAllUsersToSheet } from "@/lib/drive-logger";
import { getOwnerApiSession } from "@/lib/owner-auth";

export async function POST(req: NextRequest) {
  const owner = getOwnerApiSession(req);
  if (!owner) {
    return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  }
  const result = await syncAllUsersToSheet();
  if (!result.synced) {
    return NextResponse.json({ error: result.reason, synced: false }, { status: 400 });
  }
  return NextResponse.json(result);
}
