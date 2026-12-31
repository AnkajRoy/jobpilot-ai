import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, isGoogleOAuthConfigured } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return (
    <Suspense>
      <AuthForm mode="signup" googleConfigured={isGoogleOAuthConfigured()} />
    </Suspense>
  );
}
