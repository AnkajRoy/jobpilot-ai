import * as React from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "icon" | "full" | "compact";
  size?: number;
  className?: string;
}

export function ScriptWiseMark({ size = 36, className }: { size?: number; className?: string }) {
  const id = React.useId().replace(/:/g, "");
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#070D19" />
        </radialGradient>
        <linearGradient id={`${id}-ring`} x1="20" y1="20" x2="236" y2="236" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="50%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#22C55E" />
        </linearGradient>
        <linearGradient id={`${id}-left`} x1="46" y1="84" x2="108" y2="172" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={`${id}-right`} x1="148" y1="84" x2="210" y2="172" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4ADE80" />
          <stop offset="100%" stopColor="#22C55E" />
        </linearGradient>
        <linearGradient id={`${id}-bolt`} x1="128" y1="58" x2="128" y2="198" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <circle cx="128" cy="128" r="118" fill={`url(#${id}-bg)`} stroke={`url(#${id}-ring)`} strokeWidth="9" />
      <circle cx="128" cy="128" r="106" fill="none" stroke={`url(#${id}-ring)`} strokeOpacity="0.24" strokeWidth="2.5" />
      <path
        d="M92 90L54 128L92 166"
        stroke={`url(#${id}-left)`}
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M164 90L202 128L164 166"
        stroke={`url(#${id}-right)`}
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M142 62L98 134H128L114 194L158 122H128L142 62Z"
        fill={`url(#${id}-bolt)`}
        stroke="#FEF08A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({ variant = "full", size, className }: BrandLogoProps) {
  if (variant === "icon") {
    return <ScriptWiseMark size={size ?? 36} className={className} />;
  }

  if (variant === "compact") {
    return (
      <div className={cn("inline-flex items-center gap-2 min-w-0", className)}>
        <ScriptWiseMark size={size ?? 30} />
        <div className="min-w-0 leading-tight">
          <span className="font-bold text-sm tracking-tight block truncate">JobPilot AI</span>
          <span className="text-[10px] font-medium text-cyan-500 dark:text-cyan-400 block truncate">
            by ScriptWise
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("inline-flex items-center gap-2.5 min-w-0", className)}>
      <ScriptWiseMark size={size ?? 38} className="drop-shadow-[0_0_10px_rgba(6,182,212,0.35)]" />
      <div className="min-w-0 leading-tight">
        <div className="flex items-center gap-1.5">
          <span className="font-extrabold text-base tracking-tight truncate">JobPilot AI</span>
          <span className="hidden sm:inline-flex items-center rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
            SaaS
          </span>
        </div>
        <span className="text-[11px] font-medium text-muted-foreground block truncate">
          by{" "}
          <span className="bg-gradient-to-r from-cyan-400 to-emerald-400 bg-clip-text text-transparent font-semibold">
            ScriptWise
          </span>
        </span>
      </div>
    </div>
  );
}
