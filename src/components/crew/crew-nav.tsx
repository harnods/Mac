"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, Text } from "@/pixel";
import { CalendarClock, CalendarDays, Clock, Wallet, User } from "@/pixel/icons";

// Time off sits under Schedule (its third tab): six tabs don't fit a phone.
const TABS = [
  { href: "/me", label: "Attendance", icon: CalendarClock, match: (p: string) => p === "/me" || p.startsWith("/me/attendance") },
  { href: "/me/schedule", label: "Schedule", icon: CalendarDays, match: (p: string) => p.startsWith("/me/schedule") || p.startsWith("/me/time-off") },
  { href: "/me/overtime", label: "Overtime", icon: Clock, match: (p: string) => p.startsWith("/me/overtime") },
  { href: "/me/payslip", label: "Payslip", icon: Wallet, match: (p: string) => p.startsWith("/me/payslip") },
  { href: "/me/profile", label: "Profile", icon: User, match: (p: string) => p.startsWith("/me/profile") },
];

/** The crew app's bottom tab bar: icon over label, the active tab in the selected colour. */
export function CrewNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Crew app"
      style={{
        position: "sticky",
        bottom: 0,
        zIndex: 10,
        display: "grid",
        gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))`,
        paddingBottom: "var(--mp-spacing-10)",
        background: "var(--mp-colors-background-surface)",
        borderTop: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
      }}
    >
      {TABS.map((t) => {
        const active = t.match(pathname);
        const Glyph = t.icon;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "var(--mp-spacing-1)",
              padding: "var(--mp-spacing-2) 0",
              textDecoration: "none",
              color: active ? "var(--mp-colors-text-selected)" : "var(--mp-colors-text-secondary)",
            }}
          >
            <Icon size="sm">
              <Glyph aria-hidden="true" />
            </Icon>
            <Text as="span" size="label-small" weight={active ? "semiBold" : "regular"} style={{ color: "inherit" }}>
              {t.label}
            </Text>
          </Link>
        );
      })}
    </nav>
  );
}
