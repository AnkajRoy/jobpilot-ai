"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/BrandLogo";

export function OwnerLoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/owner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Invalid owner credentials.");
        return;
      }
      toast.success("Owner Portal unlocked");
      router.push("/owner");
      router.refresh();
    } catch {
      toast.error("Network error signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen gradient-mesh flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-8 h-16 border-b border-border/50 bg-background/60 backdrop-blur">
        <Link href="/">
          <BrandLogo variant="full" size={32} />
        </Link>
        <Link href="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" /> Back to app
          </Button>
        </Link>
      </header>

      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-amber-500/35 shadow-2xl">
          <CardHeader className="text-center items-center space-y-2">
            <div className="h-14 w-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <CardTitle className="text-2xl">Owner Portal Login</CardTitle>
            <CardDescription>
              Restricted to ScriptWise (@stackbyankaj) owner credentials stored securely in server env vars.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!configured && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-400">
                Set <code className="font-mono">OWNER_EMAIL</code> and{" "}
                <code className="font-mono">OWNER_PASSWORD</code> in Cloud Run env vars / GitHub Secrets to activate Owner Login.
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ownerEmail">Owner Email</Label>
                <Input
                  id="ownerEmail"
                  type="email"
                  required
                  placeholder="owner@scriptwise.dev"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ownerPassword">Owner Password</Label>
                <Input
                  id="ownerPassword"
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                Sign In to Owner Portal
              </Button>
            </form>
            <p className="text-center text-[11px] text-muted-foreground">
              Rate-limited to 5 failed attempts per 15 minutes per IP. Separate signed <code className="font-mono">HttpOnly</code> cookie.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
