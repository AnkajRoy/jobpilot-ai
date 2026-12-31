import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizePlanTier } from "@/lib/plans";

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const users = await db.user.findMany({
    where: { isGuest: false },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { resumes: true, searchRuns: true, applications: true } },
    },
  });

  const headers = [
    "User ID",
    "Name",
    "Email",
    "Mobile No",
    "Type",
    "Source",
    "Plan",
    "Signup Date",
    "Last Login",
    "Login Count",
    "Resumes Used",
    "Job Searches",
    "Apps Used",
    "Role",
  ];

  const rows = users.map((u) =>
    [
      u.id,
      u.name,
      u.email,
      u.phone ?? "",
      u.isReturningUser || u.loginCount > 1 ? "Returning" : "New",
      u.signupSource || "direct",
      normalizePlanTier(u.planTier),
      u.createdAt.toISOString(),
      (u.lastLoginAt ?? u.createdAt).toISOString(),
      u.loginCount,
      u._count.resumes,
      u._count.searchRuns,
      u._count.applications,
      u.role,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  const csv = [headers.join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jobpilot-users-scriptwise.csv"',
    },
  });
}
