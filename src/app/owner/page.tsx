import { redirect } from "next/navigation";
import { getOwnerSession } from "@/lib/owner-auth";
import { buildOwnerOverviewData } from "@/lib/owner-data";
import { OwnerPortalClient } from "@/components/owner-portal-client";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  const session = await getOwnerSession();
  if (!session) redirect("/owner/login");

  const data = await buildOwnerOverviewData();
  return <OwnerPortalClient initial={data} ownerEmail={session.email} />;
}
