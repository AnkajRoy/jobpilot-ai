import { NextRequest, NextResponse } from "next/server";
import { getOwnerApiSession } from "@/lib/owner-auth";
import { buildOwnerOverviewData } from "@/lib/owner-data";

export async function GET(req: NextRequest) {
  const owner = getOwnerApiSession(req);
  if (!owner) {
    return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  }

  const data = await buildOwnerOverviewData();
  return NextResponse.json(data);
}
