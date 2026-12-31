import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assertAndIncrementUsage,
  PlanLimitError,
  planLimitResponse,
} from "@/lib/entitlements";
import { BRAND } from "@/lib/brand";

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
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    await assertAndIncrementUsage(user.id, "exportData");
  } catch (err) {
    if (err instanceof PlanLimitError) return planLimitResponse(err);
    throw err;
  }

  const format = (req.nextUrl.searchParams.get("format") || "csv").toLowerCase();

  const applications = await db.application.findMany({
    where: { userId: user.id },
    include: {
      job: {
        select: {
          company: true,
          title: true,
          source: true,
          location: true,
          workMode: true,
          matchScore: true,
          applyUrl: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  if (format === "json") {
    const payload = {
      product: `${BRAND.productName} ${BRAND.endorsement}`,
      website: BRAND.links.repo,
      exportedAt: new Date().toISOString(),
      total: applications.length,
      applications: applications.map((a) => ({
        company: a.job.company,
        role: a.job.title,
        source: a.job.source,
        location: a.job.location,
        workMode: a.job.workMode,
        matchScore: a.job.matchScore,
        applyUrl: a.job.applyUrl,
        status: a.status,
        method: a.method,
        appliedAt: a.appliedAt?.toISOString() ?? null,
        updatedAt: a.updatedAt.toISOString(),
        notes: a.notes,
        tailoredCoverLetter: a.tailoredCoverLetter,
      })),
    };
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="jobpilot-applications.json"',
      },
    });
  }

  const headers = [
    "Company",
    "Role",
    "Source",
    "Location",
    "Work Mode",
    "Match %",
    "Status",
    "Method",
    "Applied At",
    "Apply URL",
    "Notes",
  ];
  const rows = applications.map((a) =>
    [
      a.job.company,
      a.job.title,
      a.job.source,
      a.job.location,
      a.job.workMode,
      a.job.matchScore,
      a.status,
      a.method,
      a.appliedAt?.toISOString() ?? "",
      a.job.applyUrl,
      a.notes,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  const csv = [headers.join(","), ...rows].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jobpilot-applications.csv"',
    },
  });
}
