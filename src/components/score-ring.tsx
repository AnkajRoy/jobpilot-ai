import { getMatchColor, cn } from "@/lib/utils";

export function ScoreRing({
  score,
  size = 56,
  label,
  className,
}: {
  score: number;
  size?: number;
  label?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeWidth = size >= 72 ? 6 : 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const colors = getMatchColor(clamped);

  return (
    <div className={cn("inline-flex flex-col items-center gap-1 shrink-0", className)}>
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg className="-rotate-90" width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-secondary"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={colors.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <span
          className={cn(
            "absolute font-bold tabular-nums",
            size >= 72 ? "text-lg" : "text-xs",
            colors.text
          )}
        >
          {clamped}%
        </span>
      </div>
      {label && <span className="text-[11px] text-muted-foreground font-medium">{label}</span>}
    </div>
  );
}
