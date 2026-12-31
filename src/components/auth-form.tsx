"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Phone, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLogo } from "@/components/BrandLogo";
import { BRAND } from "@/lib/brand";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthForm({
  mode,
  googleConfigured = false,
}: {
  mode: "login" | "signup";
  googleConfigured?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [demoLoading, setDemoLoading] = React.useState(false);

  const refParam = searchParams.get("ref") || "";
  const errorParam = searchParams.get("error");

  React.useEffect(() => {
    if (errorParam === "google_not_configured") {
      toast.info("Google Sign-In keys aren't configured yet — use Email & Password or Guest Demo.");
    } else if (errorParam?.startsWith("oauth_")) {
      toast.error("Google Sign-In could not be completed. Please try again.");
    }
  }, [errorParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === "signup" ? "/api/auth/signup" : "/api/auth/login";
      const payload =
        mode === "signup"
          ? {
              name,
              email,
              password,
              phone: phone.trim() || undefined,
              signupSource: refParam || undefined,
            }
          : { email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Authentication failed");
        return;
      }
      toast.success(mode === "signup" ? "Account created!" : "Welcome back!");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Unable to start demo");
        return;
      }
      toast.success("Static Guest Preview loaded (0 DB writes, 0 API quota used)");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Unable to start demo session.");
    } finally {
      setDemoLoading(false);
    }
  };

  const googleHref = refParam
    ? `/api/auth/google?ref=${encodeURIComponent(refParam)}`
    : "/api/auth/google";

  return (
    <div className="min-h-screen gradient-mesh flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-8 h-16 border-b border-border/50 bg-background/60 backdrop-blur">
        <Link href="/">
          <BrandLogo variant="full" size={34} />
        </Link>
        <ThemeToggle />
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <Card className="w-full max-w-md shadow-2xl border-cyan-500/20">
          <CardHeader className="text-center items-center space-y-2">
            <BrandLogo variant="icon" size={56} />
            <CardTitle className="text-2xl pt-1">
              {mode === "signup" ? "Create your account" : "Welcome back"}
            </CardTitle>
            <CardDescription>
              {mode === "signup"
                ? `Join JobPilot AI ${BRAND.endorsement} — start free today.`
                : `Sign in to your private JobPilot AI workspace.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Google Sign-In Primary Option */}
            <a href={googleHref} className="block">
              <Button
                type="button"
                variant="outline"
                className="w-full min-h-[44px] font-medium"
                onClick={(e) => {
                  if (!googleConfigured) {
                    e.preventDefault();
                    toast.info("Google Sign-In is ready once GOOGLE_CLIENT_ID & SECRET are added — sign in with Email below!");
                  }
                }}
              >
                <GoogleIcon />
                Continue with Google
                {!googleConfigured && (
                  <span className="ml-auto text-[10px] text-muted-foreground font-normal">
                    Soon
                  </span>
                )}
              </Button>
            </a>

            <div className="relative py-0.5">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-card px-2 text-muted-foreground">or with email</span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "signup" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      type="text"
                      required
                      placeholder="Alex Rivera"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">
                      Mobile Number{" "}
                      <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <div className="relative">
                      <Phone className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <Input
                        id="phone"
                        type="tel"
                        className="pl-9"
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        autoComplete="tel"
                      />
                    </div>
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
              </div>
              <Button
                type="submit"
                className="w-full min-h-[44px] bg-brand-gradient text-slate-950 font-bold hover:opacity-95"
                disabled={loading}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "signup" ? "Create Free Account" : "Sign In"}
              </Button>
            </form>

            <Button
              type="button"
              variant="outline"
              className="w-full min-h-[44px] border-amber-500/40 hover:bg-amber-500/10"
              onClick={handleDemo}
              disabled={demoLoading}
            >
              {demoLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4 text-amber-400 fill-amber-400" />
              )}
              Try Instant Guest Demo (Static Preview)
            </Button>

            <p className="text-center text-sm text-muted-foreground pt-1">
              {mode === "signup" ? (
                <>
                  Already have an account?{" "}
                  <Link href={refParam ? `/login?ref=${encodeURIComponent(refParam)}` : "/login"} className="text-cyan-500 font-medium hover:underline">
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  New to JobPilot AI?{" "}
                  <Link href={refParam ? `/signup?ref=${encodeURIComponent(refParam)}` : "/signup"} className="text-cyan-500 font-medium hover:underline">
                    Create an account
                  </Link>
                </>
              )}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
