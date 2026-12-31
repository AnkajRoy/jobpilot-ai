import Link from "next/link";
import { Github, Instagram, Youtube } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { BRAND } from "@/lib/brand";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card/60 backdrop-blur mt-auto">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3 sm:col-span-2 lg:col-span-1">
            <BrandLogo variant="full" size={34} />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Human-in-the-loop AI job hunting & sequential application SaaS built by{" "}
              <span className="text-foreground font-semibold">{BRAND.companyName}</span> ({BRAND.handle}).
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href={BRAND.links.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ScriptWise YouTube (@stackbyankaj)"
                className="h-9 w-9 rounded-lg border border-border hover:border-cyan-500/50 hover:text-red-500 flex items-center justify-center transition-colors"
              >
                <Youtube className="h-4 w-4" />
              </a>
              <a
                href={BRAND.links.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ScriptWise Instagram (@stackbyankaj)"
                className="h-9 w-9 rounded-lg border border-border hover:border-cyan-500/50 hover:text-pink-500 flex items-center justify-center transition-colors"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href={BRAND.links.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="AnkajRoy GitHub"
                className="h-9 w-9 rounded-lg border border-border hover:border-cyan-500/50 flex items-center justify-center transition-colors"
              >
                <Github className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
              Product
            </p>
            <ul className="space-y-1.5 text-muted-foreground text-xs">
              <li><Link href="/dashboard" className="hover:text-foreground transition-colors">Dashboard</Link></li>
              <li><Link href="/resume" className="hover:text-foreground transition-colors">Resume Analyzer</Link></li>
              <li><Link href="/jobs" className="hover:text-foreground transition-colors">Live Job Discovery</Link></li>
              <li><Link href="/apply" className="hover:text-foreground transition-colors">Sequential Apply</Link></li>
              <li><Link href="/pricing" className="hover:text-foreground transition-colors">Pricing & Plans</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
              Company
            </p>
            <ul className="space-y-1.5 text-muted-foreground text-xs">
              <li><a href={BRAND.links.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">YouTube (@stackbyankaj)</a></li>
              <li><a href={BRAND.links.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Instagram (@stackbyankaj)</a></li>
              <li><a href={BRAND.links.repo} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Source on GitHub</a></li>
              <li><Link href="/contact" className="hover:text-foreground transition-colors">Contact & Support</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
              Legal & Trust
            </p>
            <ul className="space-y-1.5 text-muted-foreground text-xs">
              <li><Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link></li>
              <li><Link href="/refund-policy" className="hover:text-foreground transition-colors">Refund & Cancellation</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} {BRAND.companyName} ({BRAND.handle}). All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <p>Built with Next.js, Gemini API, Prisma & Playwright • Human-in-the-loop apply</p>
            <span className="hidden sm:inline text-border">•</span>
            <Link
              href="/owner/login"
              className="text-muted-foreground/70 hover:text-cyan-400 transition-colors underline-offset-4 hover:underline"
            >
              Owner Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
