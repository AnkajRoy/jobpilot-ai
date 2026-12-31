import { redirect } from "next/navigation";
import { getOwnerSession, isOwnerEnvConfigured } from "@/lib/owner-auth";
import { OwnerLoginForm } from "@/components/owner-login-form";

export const dynamic = "force-dynamic";

export default async function OwnerLoginPage() {
  const session = await getOwnerSession();
  if (session) redirect("/owner");
  return <OwnerLoginForm configured={isOwnerEnvConfigured()} />;
}
