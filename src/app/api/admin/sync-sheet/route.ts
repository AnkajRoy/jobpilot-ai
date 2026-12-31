import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { syncAllUsersToSheet } from "@/lib/drive-logger";

export async function POST(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  try {
    const result = await syncAllUsersToSheet();
    if (!result.synced) {
      return NextResponse.json(
        { error: result.reason ?? "Google Sheet sync skipped.", synced: false },
        { status: 400 }
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("Admin Sheet sync error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to sync Google Sheet." },
      { status: 500 }
    );
  }
}
