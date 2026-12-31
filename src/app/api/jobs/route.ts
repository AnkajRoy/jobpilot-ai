import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEMO_STATIC_JOBS } from "@/lib/guest-preview";
import { safeJsonParse } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const source = sp.get("source")?.trim() || "";
  const workMode = sp.get("workMode")?.trim() || "";
  const minScore = Number(sp.get("minScore") || "0");
  const q = sp.get("q")?.trim().toLowerCase() || "";
  const approvedParam = sp.get("approved");

  if (user.isGuest) {
    const filtered = DEMO_STATIC_JOBS.filter((j) => {
      if (source && source !== "ALL" && j.source !== source) return false;
      if (workMode && workMode !== "ALL" && j.workMode !== workMode) return false;
      if (!Number.isNaN(minScore) && minScore > 0 && j.matchScore < minScore) return false;
      if (approvedParam === "true" && !j.approved) return false;
      if (approvedParam === "false" && j.approved) return false;
      if (q && !`${j.title} ${j.company} ${j.location}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return NextResponse.json({ jobs: filtered, demo: true });
  }

  const where: Record<string, unknown> = { userId: user.id };
  if (source && source !== "ALL") where.source = source;
  if (workMode && workMode !== "ALL") where.workMode = workMode;
  if (!Number.isNaN(minScore) && minScore > 0) where.matchScore = { gte: minScore };
  if (approvedParam === "true") where.approved = true;
  if (approvedParam === "false") where.approved = false;

  const jobs = await db.jobListing.findMany({
    where,
    include: {
      application: {
        select: { status: true, appliedAt: true },
      },
    },
    orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
    take: 200,
  });

  const filtered = q
    ? jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(q) ||
          j.company.toLowerCase().includes(q) ||
          j.location.toLowerCase().includes(q)
      )
    : jobs;

  return NextResponse.json({
    jobs: filtered.map((j) => ({
      ...j,
      matchedSkills: safeJsonParse<string[]>(j.matchedSkills, []),
      missingSkills: safeJsonParse<string[]>(j.missingSkills, []),
      applicationStatus: j.application?.status ?? null,
      createdAt: j.createdAt.toISOString(),
    })),
  });
}
