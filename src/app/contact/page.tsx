import { Github, Instagram, Mail, Youtube } from "lucide-react";
import { LegalLayout } from "@/components/legal-layout";
import { Card, CardContent } from "@/components/ui/card";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Contact & Support" };

export default function ContactPage() {
  const channels = [
    {
      label: "Support Email",
      value: BRAND.supportEmail,
      href: `mailto:${BRAND.supportEmail}`,
      icon: Mail,
      desc: "Billing, refunds, bug reports, and Career Max priority support.",
    },
    {
      label: "YouTube",
      value: "@stackbyankaj",
      href: BRAND.links.youtube,
      icon: Youtube,
      desc: "Tutorials, product demos, dev tips, and promo code drops.",
    },
    {
      label: "Instagram",
      value: "@stackbyankaj",
      href: BRAND.links.instagram,
      icon: Instagram,
      desc: "Quick reels, SaaS build logs, and community Q&A.",
    },
    {
      label: "GitHub",
      value: "AnkajRoy/jobpilot-ai",
      href: BRAND.links.repo,
      icon: Github,
      desc: "Source code, issue tracking, and Playwright worker docs.",
    },
  ];

  return (
    <LegalLayout title="Contact & Support" updatedAt="December 31, 2026">
      <p className="text-muted-foreground">
        Need help with {BRAND.productName} {BRAND.endorsement}? Reach out through any official channel below — we typically respond within 24–48 hours.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {channels.map((c) => {
          const Icon = c.icon;
          return (
            <a key={c.label} href={c.href} target={c.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
              <Card className="h-full hover:border-cyan-500/50 transition-colors">
                <CardContent className="p-5 space-y-2">
                  <div className="h-10 w-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-bold text-base">{c.label}</h2>
                  <p className="text-sm font-semibold text-cyan-400">{c.value}</p>
                  <p className="text-xs text-muted-foreground">{c.desc}</p>
                </CardContent>
              </Card>
            </a>
          );
        })}
      </div>
    </LegalLayout>
  );
}
