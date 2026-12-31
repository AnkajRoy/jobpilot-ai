import Link from "next/link";
import { LegalLayout } from "@/components/legal-layout";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updatedAt="December 31, 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-bold">1. Overview</h2>
        <p className="text-muted-foreground">
          {BRAND.productName} {BRAND.endorsement} respects your privacy. This policy explains what data we collect, how we use it to power resume analysis and sequential job matching, and how you can delete your data permanently at any time.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">2. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
          <li>Account details (name, email, securely hashed password via bcrypt).</li>
          <li>Resumes you choose to upload (PDF/DOCX/TXT) or paste, and the extracted structured profile preferences you edit.</li>
          <li>Saved job listings, match scores, application statuses, notes, and tailored cover letters.</li>
          <li>Subscription plan tier, usage counters, and Razorpay payment order/transaction references (we never store full card numbers or UPI PINs).</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">3. AI Processing (Google Gemini API)</h2>
        <p className="text-muted-foreground">
          When enabled, resume text and job descriptions are sent to the Google Gemini API solely to extract structured skills, score job fit, and generate tailored cover letters/screening answers for your personal use. We do not sell your resume or personal data to third parties or recruiters.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">4. Data Retention & Permanent Deletion</h2>
        <p className="text-muted-foreground">
          You may permanently delete your account, resumes, job history, tailored cover letters, and usage records instantly from{" "}
          <Link href="/settings" className="text-cyan-400 underline">Settings → Delete My Account & Data</Link>.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">5. Contact</h2>
        <p className="text-muted-foreground">
          Questions about privacy? Email us at{" "}
          <a href={`mailto:${BRAND.supportEmail}`} className="text-cyan-400 underline">{BRAND.supportEmail}</a>.
        </p>
      </section>
    </LegalLayout>
  );
}
