/** Active / Inactive / Resigned, read from the employee record. Plain module
 *  (no "use client") so server pages and client rows can both call it. */
export function crewStatus(e: { termination_date?: string | null; active?: boolean | null }) {
  if (e.termination_date) return { key: "resigned", label: "Resigned" } as const;
  if (e.active === false) return { key: "inactive", label: "Inactive" } as const;
  return { key: "active", label: "Active" } as const;
}
