import Link from "next/link";
import { Zap } from "lucide-react";
import { getLaunchConfig } from "@/lib/launch";

export function LaunchBanner() {
  const launch = getLaunchConfig();
  if (!launch.active) return null;

  return (
    <div className="bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-500 text-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-2 text-center text-xs sm:text-[13px] font-semibold flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <Zap className="h-3.5 w-3.5 fill-slate-950 shrink-0" />
        <span>{launch.bannerText}</span>
        <Link
          href="/pricing"
          className="underline decoration-slate-950/60 underline-offset-2 font-bold hover:opacity-80 whitespace-nowrap"
        >
          View details →
        </Link>
      </div>
    </div>
  );
}
