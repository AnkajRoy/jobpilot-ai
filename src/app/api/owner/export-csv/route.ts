import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOwnerApiSession } from "@/lib/owner-auth";

function esc(v: unknown): string {
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(req: NextRequest) {
  const owner = getOwnerApiSession(req);
  if (!owner) {
    return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  }

  const users = await db.user.findMany({
    where: { isGuest: false },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { resumes: true, searchRuns: true, applications: true } } },
  });

  const headers = [
    "User ID", "Name", "Email", "Mobile", "Type", "Source", "Plan",
    "Approval Status", "Payment Ref", "Blocked", "Logins",
    "Resumes", "Searches", "Apps Used", "Last Seen", "Signup Date",
  ];
  const rows = users.map((u) =>
    [
      u.id, u.name, u.email, u.phone ?? "",
      u.isReturningUser || u.loginCount > 1 ? "Returning" : "New",
      u.signupSource || "direct", u.planTier, u.approvalStatus,
      u.paymentRef ?? "", u.isBlocked ? "YES" : "NO", u.loginCount,
      u._count.resumes, u._count.searchRuns, u._count.applications,
      (u.lastSeenAt ?? u.lastLoginAt ?? u.createdAt).toISOString(),
      u.createdAt.toISOString(),
    ]
      .map(esc)
      .join(",")
  );

  return new NextResponse([headers.join(","), ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jobpilot-owner-report.csv"',
    },
  });
}
