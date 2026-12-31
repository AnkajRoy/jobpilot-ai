export type ApprovalStatus =
  | "AUTO_APPROVED_LAUNCH"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED";

export interface ApprovalGateState {
  mode: "auto" | "on" | "off";
  startsAtIso: string;
  startsAtLabel: string;
  active: boolean;
  msRemaining: number;
  daysRemaining: number;
  badgeText: string;
}

export function getApprovalGateState(nowMs = Date.now()): ApprovalGateState {
  const rawMode = (process.env.APPROVAL_GATE_MODE?.trim().toLowerCase() || "auto");
  const mode: "auto" | "on" | "off" =
    rawMode === "on" ? "on" : rawMode === "off" ? "off" : "auto";

  const startsAtIso =
    process.env.APPROVAL_GATE_STARTS_AT?.trim() || "2027-01-07T23:59:59+05:30";
  const startsAtMs = Date.parse(startsAtIso);
  const validStart = !Number.isNaN(startsAtMs);
  const msRemaining = validStart ? Math.max(0, startsAtMs - nowMs) : 0;
  const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

  const startsAtLabel = validStart
    ? new Date(startsAtMs).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "Jan 7, 2027";

  const active =
    mode === "on"
      ? true
      : mode === "off"
        ? false
        : validStart
          ? nowMs >= startsAtMs
          : false;

  const badgeText =
    mode === "on"
      ? "Approval Gate: ACTIVE (Manual Mode ON)"
      : mode === "off"
        ? "Approval Gate: Disabled (Mode OFF)"
        : active
          ? "Approval Gate: ACTIVE (Post-Launch Paid Approval)"
          : `Approval Gate: Scheduled — Activates ${startsAtLabel} (7-Day Free Launch Active)`;

  return {
    mode,
    startsAtIso,
    startsAtLabel,
    active,
    msRemaining,
    daysRemaining,
    badgeText,
  };
}

export function getDefaultSignupApprovalStatus(): ApprovalStatus {
  return getApprovalGateState().active ? "PENDING_APPROVAL" : "AUTO_APPROVED_LAUNCH";
}

export function isUserApprovalBlocked(status: string | null | undefined): boolean {
  return status === "PENDING_APPROVAL" || status === "REJECTED";
}
