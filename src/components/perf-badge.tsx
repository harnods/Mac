"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Tiny diagnostic overlay: measures client-side navigation duration
// (click on a link -> destination page committed). Bottom-right corner.
// Remove once perf work is done.
export function PerfBadge({ serverMs }: { serverMs?: number }) {
  const pathname = usePathname();
  const [nav, setNav] = useState<number | null>(null);

  useEffect(() => {
    const w = window as unknown as { __navStart?: number };
    if (w.__navStart != null) {
      setNav(performance.now() - w.__navStart);
      w.__navStart = undefined;
    }
  }, [pathname]);

  useEffect(() => {
    const w = window as unknown as { __navStart?: number };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (a && (a as HTMLAnchorElement).href) w.__navStart = performance.now();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const tone = (ms: number) => ({
    color:
      ms < 300
        ? "var(--mp-colors-text-success)"
        : ms < 800
          ? "var(--mp-colors-text-warning)"
          : "var(--mp-colors-text-danger)",
  });

  return (
    <div
      style={{
        position: "fixed",
        bottom: "var(--mp-spacing-1)",
        right: "var(--mp-spacing-2)",
        zIndex: 60,
        pointerEvents: "none",
        userSelect: "none",
        textAlign: "right",
        fontFamily: "var(--mp-fonts-mono)",
        fontSize: "var(--pxl-type-xs-size)",
        lineHeight: "var(--pxl-type-xs-leading)",
        color: "var(--mp-colors-text-secondary)",
      }}
    >
      {nav != null && (
        <div>
          nav <span style={tone(nav)}>{Math.round(nav)}ms</span>
        </div>
      )}
      {serverMs != null && (
        <div>
          server <span style={tone(serverMs)}>{serverMs}ms</span>
        </div>
      )}
    </div>
  );
}
