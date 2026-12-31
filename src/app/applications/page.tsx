import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppShell } from "@/components/app-shell";
import {
  ApplicationsTracker,
  type TrackerApplicationDto,
  type TrackerCountsDto,
} from "@/components/applications-tracker";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [applications, totalResumes, totalMatched, totalApproved] = await Promise.all([
    db.application.findMany({
      where: { userId: user.id },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            company: true,
            location: true,
            workMode: true,
            source: true,
            applyUrl: true,
            matchScore: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.resume.count({ where: { userId: user.id } }),
    db.jobListing.count({ where: { userId: user.id } }),
    db.jobListing.count({ where: { userId: user.id, approved: true } }),
  ]);

  const counts: TrackerCountsDto = {
    totalResumes,
    totalMatched,
    totalApproved,
    applied: applications.filter((a) => a.status === "APPLIED").length,
    inProgress: applications.filter((a) => a.status === "IN_PROGRESS").length,
    queued: applications.filter((a) => a.status === "QUEUED").length,
    manualRequired: applications.filter((a) => a.status === "MANUAL_REQUIRED").length,
    skipped: applications.filter((a) => a.status === "SKIPPED").length,
    failed: applications.filter((a) => a.status === "FAILED").length,
  };

  const dtos: TrackerApplicationDto[] = applications.map((a) => ({
    id: a.id,
    status: a.status,
    method: a.method,
    notes: a.notes,
    tailoredCoverLetter: a.tailoredCoverLetter,
    recruiterNote: a.recruiterNote,
    appliedAt: a.appliedAt?.toISOString() ?? null,
    updatedAt: a.updatedAt.toISOString(),
    job: a.job,
  }));

  return (
    <AppShell user={user}>
      <ApplicationsTracker applications={dtos} counts={counts} />
    </AppShell>
  );
}
