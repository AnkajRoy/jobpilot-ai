"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

export function VisitTracker() {
  const pathname = usePathname();
  const lastTrackedRef = React.useRef<string>("");

  React.useEffect(() => {
    if (!pathname || pathname.startsWith("/owner")) return;
    if (lastTrackedRef.current === pathname) return;
    lastTrackedRef.current = pathname;

    void fetch("/api/track/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        referrer: typeof document !== "undefined" ? document.referrer : "",
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
