import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileText,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";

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

  return (
    <div className="min-h-screen gradient-mesh flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
            <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            JobPilot AI
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/signup" className="hidden sm:inline-flex">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-20 space-y-16">
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Human-in-the-Loop AI Job Hunting Copilot
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
            Upload once. Match everywhere.{" "}
            <span className="text-primary">Apply one by one.</span>
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            JobPilot AI analyzes your resume with Gemini, finds real jobs with direct apply links, lets you approve the top matches, and guides every application with tailored cover letters and a full tracker.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link href="/signup" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto px-8">
                Launch Free Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto px-8">
                Try Guest Demo
              </Button>
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="bg-card/85 backdrop-blur">
                <CardContent className="p-5 space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-semibold text-base">{f.title}</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-6 flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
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
              <div className="h-10 w-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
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

      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        JobPilot AI • Built with Next.js, Gemini API, Prisma & Playwright •{" "}
        <a
          href="https://github.com/AnkajRoy/jobpilot-ai"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          GitHub Repository
        </a>
      </footer>
    </div>
  );
}
