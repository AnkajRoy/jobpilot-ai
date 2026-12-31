import { LegalLayout } from "@/components/legal-layout";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Cancellation & Refund Policy" };

export default function RefundPolicyPage() {
  return (
    <LegalLayout title="Cancellation & Refund Policy" updatedAt="December 31, 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-bold">1. Easy Cancellation Anytime</h2>
        <p className="text-muted-foreground">
          You can cancel your active Pro or Career Max subscription at any time from your Billing page with one click. After cancelling, you keep full access until the end of your current paid billing period, and you will not be charged again.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">2. Refund Eligibility</h2>
        <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
          <li><strong>Duplicate or failed charges:</strong> 100% refunded automatically within 5–7 business days.</li>
          <li><strong>First-time paid subscribers:</strong> If you experience a critical technical issue within 48 hours of upgrading and have used fewer than 5 AI credits, contact support for a full refund review.</li>
          <li><strong>Partial month usage:</strong> Subscriptions already consumed during the active period are non-refundable, but future renewals stop immediately on cancellation.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">3. How to Request a Refund</h2>
        <p className="text-muted-foreground">
          Email <a href={`mailto:${BRAND.supportEmail}`} className="text-cyan-400 underline">{BRAND.supportEmail}</a> with your registered account email and Razorpay order ID. Refunds are processed back to the original payment method (UPI / Card / Netbanking) within 5–7 business days.
        </p>
      </section>
    </LegalLayout>
  );
}
