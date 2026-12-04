import type { BadgeColor } from "./Badge";

/*
 * The one place a status maps to a Pixel Badge colour
 * (rule/badge-single-component). Add a status here, never inline.
 * gray = announcement, blue = information, green = completed.
 */
const BADGE_COLOR: Record<string, BadgeColor> = {
  // done / good
  yes: "completed",
  active: "completed",
  open: "completed",
  completed: "completed",
  paid: "completed",
  approved: "completed",
  finalized: "completed",
  executed: "completed",
  ready: "completed",
  picked_up: "completed",
  working: "completed",
  present: "completed",
  connected: "completed",
  printed: "completed",
  sufficient: "completed",
  stock_in: "completed",
  // in progress / waiting on someone
  new: "information",
  // set up, takes effect on a later date
  future: "information",
  submitted: "information",
  preparing: "information",
  executing: "information",
  counting: "information",
  partial: "information",
  pending: "warning",
  pending_payment: "warning",
  unpaid: "warning",
  late: "warning",
  "early-leave": "warning",
  disconnected: "warning",
  // stopped / not current
  draft: "announcement",
  closed: "announcement",
  cancelled: "announcement",
  archived: "announcement",
  deleted: "announcement",
  inactive: "announcement",
  resigned: "announcement",
  not_working: "announcement",
  // refused / failed
  rejected: "critical",
  // HR: payroll runs, hiring stages, locked master data
  hired: "completed",
  applied: "information",
  screening: "information",
  interview: "information",
  offer: "warning",
  preview: "warning",
  // a built-in record that can't be edited (e.g. the Day off shift)
  default: "announcement",
  insufficient: "critical",
  stock_out: "critical",
};

export function badgeColor(status: string): BadgeColor {
  return BADGE_COLOR[status.toLowerCase()] ?? "announcement";
}
