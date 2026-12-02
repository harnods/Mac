/**
 * Users vs crew. Every user is a `profiles` row (a login). A crew member is an
 * `employees` row; an active crew is always linked to a user. A user need not
 * be crew (e.g. "Admin bar", "Admin kitchen") — those never appear in payroll,
 * attendance or schedules, which only read `employees`.
 *
 * A crew that has left — resigned past their last day, or marked inactive from
 * a date that has come — stays in the crew directory but is no longer a user:
 * their login stops working in both apps.
 */

/** Today's date (YYYY-MM-DD) in the café's timezone. */
export function jakartaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
}

export type CrewTenure = {
  active: boolean | null;
  inactive_date: string | null;
  termination_date: string | null;
  last_day: string | null;
};

/** True when this crew has left as of `today` and so may no longer sign in. */
export function crewHasLeft(e: CrewTenure, today: string = jakartaToday()): boolean {
  if (e.termination_date) {
    // Works through their last day (or the termination date when none is set).
    const end = e.last_day ?? e.termination_date;
    if (end < today) return true;
  }
  if (e.active === false) {
    // Inactive from a date: blocked from that date on (no date = blocked now).
    if (!e.inactive_date || e.inactive_date <= today) return true;
  }
  return false;
}
