import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { approveJobsSchema } from "@/lib/validators";

export async function PATCH(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = approveJobsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid approval payload." }, { status: 400 });
    }

    const { jobIds, approved, minMatchScore } = parsed.data;
    if (jobIds && jobIds.length > 0) {
      const result = await db.jobListing.updateMany({
        where: { userId: user.id, id: { in: jobIds } },
        data: { approved },
      });
      return NextResponse.json({ updated: result.count });
    }

    if (typeof minMatchScore === "number") {
      const result = await db.jobListing.updateMany({
        where: { userId: user.id, matchScore: { gte: minMatchScore } },
        data: { approved: true },
      });
      return NextResponse.json({ updated: result.count });
    }

    return NextResponse.json({ error: "Provide jobIds or minMatchScore." }, { status: 400 });
  } catch (err) {
    console.error("Approve jobs error:", err);
    return NextResponse.json({ error: "Could not update job approvals." }, { status: 500 });
  }
}
