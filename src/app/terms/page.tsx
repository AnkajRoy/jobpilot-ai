import { LegalLayout } from "@/components/legal-layout";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" updatedAt="December 31, 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-bold">1. Acceptance of Terms</h2>
        <p className="text-muted-foreground">
          By accessing or subscribing to {BRAND.productName} {BRAND.endorsement}, you agree to these Terms of Service.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">2. Responsible, Human-in-the-Loop Use</h2>
        <p className="text-muted-foreground">
          {BRAND.productName} is a productivity copilot — not a spam bot. You agree to review every tailored cover letter and application before submitting, comply with the Terms of Service of third-party job boards (LinkedIn, Greenhouse, Lever, Ashby, Naukri, Indeed, Wellfound, etc.), and never use the service to bypass CAPTCHAs, 2FA, login walls, or anti-bot protections.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">3. Subscriptions & Billing</h2>
        <p className="text-muted-foreground">
          Paid plans (Pro and Career Max) are billed monthly or yearly in INR via Razorpay. Usage quotas reset on the 1st of each UTC month. Prices and plan features may evolve with advance notice to active subscribers.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">4. No Employment Guarantee</h2>
        <p className="text-muted-foreground">
          JobPilot AI improves your speed and resume targeting, but we do not guarantee interviews or job offers. Always verify job URLs, compensation, and company authenticity before submitting personal details.
        </p>
      </section>
    </LegalLayout>
  );
}
