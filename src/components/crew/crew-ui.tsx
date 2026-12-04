import type { CSSProperties, ReactNode } from "react";
import { EmptyState, Text } from "@/pixel";

/*
 * Small layout pieces the crew app's mobile pages share. Everything visual is
 * a Pixel component; these only set token-based spacing around them.
 */

export const mutedText: CSSProperties = { color: "var(--mp-colors-text-secondary)" };

/** The page body: title, then regions 20px apart. */
export function CrewPage({ children, gap = "var(--mp-spacing-5)" }: { children: ReactNode; gap?: string }) {
  return <div style={{ display: "flex", flexDirection: "column", gap }}>{children}</div>;
}

/** The page's one h1, with an optional control before it (a back button). */
export function CrewPageTitle({ children, leading }: { children: ReactNode; leading?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
      {leading}
      <Text as="h1" size="h1" weight="semiBold">
        {children}
      </Text>
    </div>
  );
}

/** A plain list: rows separated by a hairline, no outer box. */
export function CrewList({ children }: { children: ReactNode }) {
  return <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{children}</ul>;
}

export function CrewListItem({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <li
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-0-5)",
        padding: "var(--mp-spacing-3) 0",
        borderBottom: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
        ...style,
      }}
    >
      {children}
    </li>
  );
}

/** An empty list or an unavailable page: the inline empty state. */
export function CrewEmpty({ title, description }: { title: string; description?: string }) {
  return <EmptyState inline title={title} description={description} />;
}

/** The Schedule section's tabs: the crew's roster, everyone's, and their time off. */
export function scheduleTabs(timeOff: boolean) {
  return [
    { label: "My schedule", href: "/me/schedule" },
    { label: "All schedule", href: "/me/schedule?tab=all" },
    // Only where the business has the Time off module on.
    ...(timeOff ? [{ label: "Time off", href: "/me/time-off" }] : []),
  ];
}
