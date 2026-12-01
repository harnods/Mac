import type { BadgeColor } from "@/components/pixel";

/*
 * The one place a status maps to a Pixel Badge colour
 * (rule/badge-single-component). Add a status here, never inline.
 * gray = announcement, blue = information, green = completed.
 */
const BADGE_COLOR: Record<string, BadgeColor> = {
  draft: "announcement",
  yes: "completed",
  open: "completed",
  closed: "announcement",
};

export function badgeColor(status: string): BadgeColor {
  return BADGE_COLOR[status.toLowerCase()] ?? "announcement";
}
