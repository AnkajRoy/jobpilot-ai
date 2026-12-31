import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasGeminiKey } from "@/lib/gemini";
import { DEMO_STATIC_PROFILE, DEMO_STATIC_RESUME } from "@/lib/guest-preview";
import { safeJsonParse } from "@/lib/utils";
import type { ResumeAnalysis } from "@/lib/validators";
import { AppShell } from "@/components/app-shell";
import { ResumeWorkspace, type ProfileDto, type ResumeDto } from "@/components/resume-workspace";

export const dynamic = "force-dynamic";

export default async function ResumePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  if (user.isGuest) {
    return (
      <AppShell user={user}>
        <ResumeWorkspace
          initialResume={{
            id: DEMO_STATIC_RESUME.id,
            fileName: DEMO_STATIC_RESUME.fileName,
            atsScore: DEMO_STATIC_RESUME.atsScore,
            createdAt: DEMO_STATIC_RESUME.createdAt,
            analysis: DEMO_STATIC_RESUME.analysis,
          }}
          initialProfile={DEMO_STATIC_PROFILE as ProfileDto}
          geminiConfigured={false}
        />
      </AppShell>
    );
  }

  const [activeResume, profile] = await Promise.all([
    db.resume.findFirst({
      where: { userId: user.id, isActive: true },
      orderBy: { createdAt: "desc" },
    }),
    db.candidateProfile.findUnique({ where: { userId: user.id } }),
  ]);

  const initialResume: ResumeDto | null = activeResume
    ? {
        id: activeResume.id,
        fileName: activeResume.fileName,
        atsScore: activeResume.atsScore,
        createdAt: activeResume.createdAt.toISOString(),
        analysis: safeJsonParse<ResumeAnalysis | null>(activeResume.parsedJson, null),
      }
    : null;

  const initialProfile: ProfileDto = {
    fullName: profile?.fullName ?? user.name,
    phone: profile?.phone ?? user.phone ?? "",
    email: profile?.email ?? user.email,
    linkedinUrl: profile?.linkedinUrl ?? "",
    githubUrl: profile?.githubUrl ?? "",
    portfolioUrl: profile?.portfolioUrl ?? "",
    currentLocation: profile?.currentLocation ?? "",
    preferredLocations: safeJsonParse<string[]>(profile?.preferredLocations, []),
    remotePreference:
      (profile?.remotePreference as ProfileDto["remotePreference"]) ?? "ANY",
    expectedSalary: profile?.expectedSalary ?? "",
    noticePeriod: profile?.noticePeriod ?? "",
    targetRoles: safeJsonParse<string[]>(profile?.targetRoles, []),
  };

  return (
    <AppShell user={user}>
      <ResumeWorkspace
        initialResume={initialResume}
        initialProfile={initialProfile}
        geminiConfigured={hasGeminiKey()}
      />
    </AppShell>
  );
}
