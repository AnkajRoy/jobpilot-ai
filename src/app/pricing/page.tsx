import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { getLaunchConfig } from "@/lib/launch";
import { getBillingMode } from "@/lib/razorpay";
import { AppShell } from "@/components/app-shell";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { PricingView } from "@/components/pricing-view";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await getSessionUser();
  const billingMode = getBillingMode();
  const launch = getLaunchConfig();
  const launchOffer = launch.active ? launch.pricingHighlight : null;

  if (user) {
    return (
      <AppShell user={user}>
        <PricingView
          currentPlan={user.planTier}
          isSignedIn={true}
          billingMode={billingMode}
          launchOffer={launchOffer}
        />
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen gradient-mesh flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/">
            <BrandLogo variant="full" size={34} />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" className="bg-brand-gradient text-slate-950 font-bold">Start Free</Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-16 w-full">
        <PricingView
          currentPlan={null}
          isSignedIn={false}
          billingMode={billingMode}
          launchOffer={launchOffer}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
