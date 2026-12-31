import { NextRequest, NextResponse } from "next/server";
import { checkApiAuthWithReason } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasGeminiKey } from "@/lib/gemini";
import { safeJsonParse } from "@/lib/utils";
import type { ResumeAnalysis } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const auth = await checkApiAuthWithReason(req);
  if (auth.errorResponse) return auth.errorResponse;
  const user = auth.user;

  const [resumes, profile] = await Promise.all([
    db.resume.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        atsScore: true,
        isActive: true,
        parsedJson: true,
        createdAt: true,
      },
    }),
    db.candidateProfile.findUnique({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({
    resumes: resumes.map((r) => ({
      ...r,
      analysis: safeJsonParse<ResumeAnalysis | null>(r.parsedJson, null),
    })),
    profile: profile
      ? {
          ...profile,
          preferredLocations: safeJsonParse<string[]>(profile.preferredLocations, []),
          targetRoles: safeJsonParse<string[]>(profile.targetRoles, []),
        }
      : null,
    geminiConfigured: hasGeminiKey(),
  });
}
