import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export function LegalLayout({
  title,
  updatedAt,
  children,
}: {
  title: string;
  updatedAt: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen gradient-mesh flex flex-col">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/">
            <BrandLogo variant="full" size={32} />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4" /> Home
              </Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 mx-auto max-w-4xl w-full px-4 sm:px-6 py-10 sm:py-14 space-y-6">
        <div className="space-y-2 border-b border-border pb-6">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{title}</h1>
          <p className="text-xs text-muted-foreground">Last updated: {updatedAt}</p>
        </div>
        <div className="space-y-6 text-sm text-foreground/90 leading-relaxed">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
