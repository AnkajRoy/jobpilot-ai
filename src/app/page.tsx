import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  Github,
  Instagram,
  Play,
  ShieldCheck,
  Smartphone,
  Youtube,
  Zap,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteFooter } from "@/components/site-footer";
import { BRAND } from "@/lib/brand";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  const features = [
    {
      icon: FileText,
      title: "1. Deep Resume Analysis",
      desc: "Upload PDF/DOCX or paste text. Extract skills, seniority, target roles, ATS score, and skill gaps with Gemini structured JSON.",
    },
    {
      icon: Compass,
      title: "2. Multi-Source Discovery",
      desc: "Find live openings across Greenhouse, Lever, Ashby, LinkedIn, Wellfound, Naukri, Indeed, Remotive & Arbeitnow with direct apply links.",
    },
    {
      icon: CheckCircle2,
      title: "3. Review & Approve First",
      desc: "See every match score, matched/missing skills, and direct link first. Approve only the jobs you truly want before anything runs.",
    },
    {
      icon: Play,
      title: "4. Sequential Guided Apply",
      desc: "Apply one-by-one with tailored cover letters, 1-tap copy fields on mobile, or our optional local Playwright desktop helper.",
    },
  ];

  const pricingPreview = [
    {
      name: "Free",
      price: "₹0",
      period: "/month",
      desc: "Try the full workflow risk-free.",
      perks: ["1 resume analysis / mo", "2 job discovery runs / mo", "3 tailored kits / mo", "10 tracked applications"],
      highlight: false,
      cta: "Start Free",
      href: "/signup",
    },
    {
      name: "Pro",
      price: "₹299",
      period: "/month",
      desc: "Built for active job hunters landing interviews fast.",
      perks: ["10 resume analyses / mo", "25 job discovery runs / mo", "50 tailored kits / mo", "Unlimited tracker + CSV/JSON export"],
      highlight: true,
      cta: "Upgrade to Pro",
      href: "/pricing",
    },
    {
      name: "Career Max",
      price: "₹699",
      period: "/month",
      desc: "Unlimited power + local Playwright apply worker.",
      perks: ["Unlimited analyses & searches", "Unlimited tailored kits", "Playwright apply-worker token", "Priority creator support"],
      highlight: false,
      cta: "Go Career Max",
      href: "/pricing",
    },
  ];

  return (
    <div className="min-h-screen gradient-mesh flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="min-w-0">
            <BrandLogo variant="full" size={34} />
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground font-medium">
            <a href="#workflow" className="hover:text-foreground transition-colors">Workflow</a>
            <a href="#pricing-preview" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="#creator" className="hover:text-foreground transition-colors">Creator</a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/signup" className="hidden sm:inline-flex">
              <Button size="sm" className="bg-brand-gradient text-slate-950 font-bold hover:opacity-95">
                Start Free
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-20 space-y-20 w-full">
        {/* Hero */}
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-card/80 px-4 py-1.5 text-xs font-semibold shadow-lg shadow-cyan-500/10">
            <BrandLogo variant="icon" size={20} />
            <span className="text-muted-foreground">A</span>
            <span className="text-brand-gradient font-bold">ScriptWise ({BRAND.handle})</span>
            <span className="text-muted-foreground">Product</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
            Upload once. Match everywhere.{" "}
            <span className="text-brand-gradient">Apply one by one.</span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Analyze your resume with Gemini, discover real jobs with direct apply links across top boards, approve the best fits, and apply sequentially with tailored cover letters — all under your control.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link href="/signup" className="w-full sm:w-auto">
              <Button
                size="lg"
                className="w-full sm:w-auto px-8 bg-brand-gradient text-slate-950 font-bold hover:opacity-95 shadow-lg shadow-cyan-500/20"
              >
                Launch Free Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto px-8 border-amber-500/40 hover:bg-amber-500/10">
                <Zap className="h-4 w-4 text-amber-400 fill-amber-400" />
                Try Guest Demo
              </Button>
            </Link>
          </div>
          <p className="text-xs text-muted-foreground">
            Free plan included • UPI / Cards supported for Pro • Cancel anytime
          </p>
        </section>

        {/* 4-step workflow */}
        <section id="workflow" className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Simple 4-Step Pipeline</h2>
            <p className="text-sm text-muted-foreground">
              Zero spam bots. Zero black-box auto-applying. 100% human-in-the-loop.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title} className="bg-card/85 backdrop-blur hover:border-cyan-500/40 transition-colors">
                  <CardContent className="p-5 space-y-3">
                    <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-base">{f.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Pricing Preview */}
        <section id="pricing-preview" className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Simple, Creator-Friendly Pricing
            </h2>
            <p className="text-sm text-muted-foreground">
              Start free. Upgrade via UPI, GPay, PhonePe, or Card when you&apos;re ready to go full speed.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {pricingPreview.map((plan) => (
              <Card
                key={plan.name}
                className={
                  plan.highlight
                    ? "border-cyan-500/60 shadow-xl shadow-cyan-500/10 ring-1 ring-cyan-500/30 relative overflow-hidden"
                    : "bg-card/85"
                }
              >
                {plan.highlight && (
                  <div className="bg-brand-gradient text-slate-950 text-[10px] font-extrabold uppercase tracking-wider text-center py-1">
                    Most Popular
                  </div>
                )}
                <CardContent className="p-6 space-y-4">
                  <div>
                    <h3 className="font-bold text-lg">{plan.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{plan.desc}</p>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold tabular-nums">{plan.price}</span>
                    <span className="text-sm text-muted-foreground">{plan.period}</span>
                  </div>
                  <ul className="space-y-2 text-xs text-muted-foreground">
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href={plan.href} className="block pt-2">
                    <Button
                      className={`w-full min-h-[42px] ${
                        plan.highlight
                          ? "bg-brand-gradient text-slate-950 font-bold hover:opacity-95"
                          : ""
                      }`}
                      variant={plan.highlight ? "default" : "outline"}
                    >
                      {plan.cta}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Have a promo code from YouTube/Instagram?{" "}
            <Link href="/pricing" className="text-cyan-500 font-semibold hover:underline">
              Compare all features & apply coupon →
            </Link>
          </p>
        </section>

        {/* Creator Section */}
        <section id="creator">
          <Card className="border-cyan-500/25 bg-card/85 overflow-hidden">
            <CardContent className="p-6 sm:p-10 flex flex-col md:flex-row items-center gap-6 sm:gap-8">
              <BrandLogo variant="icon" size={88} className="drop-shadow-[0_0_24px_rgba(6,182,212,0.45)]" />
              <div className="flex-1 text-center md:text-left space-y-2.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Zap className="h-3.5 w-3.5 fill-amber-400" />
                  Built by Ankaj / ScriptWise
                </div>
                <h2 className="text-2xl font-bold tracking-tight">
                  Engineered for developers, by {BRAND.handle}
                </h2>
                <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
                  I share real-world full-stack engineering, AI tools, DSA insights, and SaaS builds every week on YouTube and Instagram. JobPilot AI is built transparently to help job seekers apply smarter — never spammy.
                </p>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-2">
                  <a href={BRAND.links.youtube} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm" className="hover:border-red-500/50">
                      <Youtube className="h-4 w-4 text-red-500" /> YouTube @stackbyankaj
                    </Button>
                  </a>
                  <a href={BRAND.links.instagram} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm" className="hover:border-pink-500/50">
                      <Instagram className="h-4 w-4 text-pink-500" /> Instagram @stackbyankaj
                    </Button>
                  </a>
                  <a href={BRAND.links.github} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <Github className="h-4 w-4" /> GitHub
                    </Button>
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Trust strip */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-6 flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold">Responsible & ToS-Safe</h3>
                <p className="text-sm text-muted-foreground">
                  You stay in control of every submission. JobPilot never bypasses CAPTCHAs, 2FA, login walls, or platform Terms of Service.
                </p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0">
                <Smartphone className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold">Built for Desktop & Mobile</h3>
                <p className="text-sm text-muted-foreground">
                  Install to your phone home screen for fast One-Tap Guided Apply, or pair with the local Playwright helper on desktop.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
