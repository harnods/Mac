import { describe, expect, it } from "vitest";
import { crewStatus } from "../../src/lib/crew-status";
import { crewHasLeft, jakartaToday } from "../../src/lib/crew-access";
import { waLink } from "../../src/lib/phone";
import { durationSince, formatId, formatRp, formatWeekdayDate, updaterName } from "../../src/lib/format";
import { ageFromBirthDate, earliestJoinLabel, formatExperience, periodMonths, totalExperience } from "../../src/lib/recruitment";
import { canAccessHr, P } from "../../src/lib/permissions";

describe("crewStatus", () => {
  it("is Active by default", () => {
    expect(crewStatus({}).key).toBe("active");
    expect(crewStatus({ active: true, termination_date: null }).key).toBe("active");
    expect(crewStatus({ active: null }).key).toBe("active");
  });
  it("is Inactive when marked inactive", () => {
    expect(crewStatus({ active: false })).toEqual({ key: "inactive", label: "Inactive" });
  });
  it("is Resigned once a termination date is set, even if also inactive", () => {
    expect(crewStatus({ active: false, termination_date: "2026-08-01" })).toEqual({ key: "resigned", label: "Resigned" });
  });
});

describe("crewHasLeft: edge cases", () => {
  const base = { active: true, inactive_date: null, termination_date: null, last_day: null };

  it("keeps a crew whose resignation is still ahead", () => {
    expect(crewHasLeft({ ...base, termination_date: "2026-12-31", last_day: "2026-12-31" }, "2026-12-02")).toBe(false);
  });
  it("uses the last day even when it is before the termination date", () => {
    const e = { ...base, termination_date: "2026-12-31", last_day: "2026-12-10" };
    expect(crewHasLeft(e, "2026-12-10")).toBe(false);
    expect(crewHasLeft(e, "2026-12-11")).toBe(true);
  });
  it("blocks when either the resignation or the inactive date has passed", () => {
    expect(crewHasLeft({ active: false, inactive_date: "2026-12-01", termination_date: "2027-01-31", last_day: "2027-01-31" }, "2026-12-02")).toBe(true);
    expect(crewHasLeft({ active: false, inactive_date: "2027-06-01", termination_date: "2026-11-01", last_day: null }, "2026-12-02")).toBe(true);
  });
  it("ignores an inactive date left on an active crew", () => {
    expect(crewHasLeft({ ...base, active: true, inactive_date: "2026-01-01" }, "2026-12-02")).toBe(false);
  });
  it("treats an unknown active flag as active", () => {
    expect(crewHasLeft({ ...base, active: null }, "2026-12-02")).toBe(false);
  });
});

describe("jakartaToday", () => {
  it("rolls over at midnight in Jakarta (17:00 UTC)", () => {
    expect(jakartaToday(new Date("2026-12-31T16:59:59Z"))).toBe("2026-12-31");
    expect(jakartaToday(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
  });
});

describe("waLink", () => {
  it("turns a leading 0 into 62", () => {
    expect(waLink("081234567890")).toBe("https://wa.me/6281234567890");
  });
  it("drops spaces, dashes, brackets and the plus", () => {
    expect(waLink("+62 812-3456-7890")).toBe("https://wa.me/6281234567890");
    expect(waLink("(0812) 3456 7890")).toBe("https://wa.me/6281234567890");
  });
  it("keeps a number that already starts with 62", () => {
    expect(waLink("6281234567890")).toBe("https://wa.me/6281234567890");
  });
  // GAP: a number typed without the leading 0 ("812…") gets no country code,
  // so the WhatsApp link opens a wrong or invalid number.
  it.fails("GAP: adds 62 to a number typed without the leading 0", () => {
    expect(waLink("81234567890")).toBe("https://wa.me/6281234567890");
  });
});

describe("format helpers used by HR", () => {
  it("formats a length of service", () => {
    expect(durationSince("2023-01-15", "2026-03-20")).toBe("3 years 2 months");
    expect(durationSince("2025-03-20", "2026-03-20")).toBe("1 year 0 months");
    expect(durationSince("2026-01-15", "2026-03-14")).toBe("1 month"); // the 2nd month is not complete yet
    expect(durationSince("2026-03-01", "2026-03-20")).toBe("0 months");
  });
  it("is never negative when the end is before the start", () => {
    expect(durationSince("2026-03-20", "2026-01-01")).toBe("0 months");
  });
  it("formats a weekday and date", () => {
    expect(formatWeekdayDate("2026-05-04")).toBe("Mon, 4 May");
    expect(formatWeekdayDate("2028-02-29")).toBe("Tue, 29 Feb");
    expect(formatWeekdayDate("2026-12-31T23:59:00Z")).toBe("Thu, 31 Dec");
  });
  it("formats rupiah with thousands dots and no decimals", () => {
    expect(formatRp(35500).replace(/\s/g, " ")).toBe("Rp 35.500");
    expect(formatRp(0).replace(/\s/g, " ")).toBe("Rp 0");
    expect(formatRp(1234567.6).replace(/\s/g, " ")).toBe("Rp 1.234.568");
  });
  it("formats a record number and an updater", () => {
    expect(formatId("2660724a-0000-0000-0000-000000000000")).toBe("2660-724A");
    expect(updaterName(null)).toBe("—");
    expect(updaterName({ full_name: "", email: "rina@machimoto.cafe" } as never)).toBe("rina");
    expect(updaterName({ full_name: "Rina", email: "rina@machimoto.cafe" } as never)).toBe("Rina");
  });
});

describe("recruitment helpers: edge cases", () => {
  const NOW = new Date(2026, 7, 29); // 29 Aug 2026

  it("works out an age, birthday included", () => {
    expect(ageFromBirthDate("29/08/2000", NOW)).toBe(26); // birthday today
    expect(ageFromBirthDate("30/08/2000", NOW)).toBe(25); // birthday tomorrow
    expect(ageFromBirthDate("2000-08-29", NOW)).toBe(26);
    expect(ageFromBirthDate("1/1/2000", NOW)).toBe(26);
  });
  it("handles a 29 February birthday", () => {
    expect(ageFromBirthDate("29/02/2000", new Date(2026, 1, 28))).toBe(25);
    expect(ageFromBirthDate("29/02/2000", new Date(2026, 2, 1))).toBe(26);
  });
  it("rejects dates that do not exist, are in the future, or are not dates", () => {
    expect(ageFromBirthDate("31/02/2000", NOW)).toBeNull();
    expect(ageFromBirthDate("29/02/2001", NOW)).toBeNull();
    expect(ageFromBirthDate("00/01/2000", NOW)).toBeNull();
    expect(ageFromBirthDate("30/08/2026", NOW)).toBeNull();
    expect(ageFromBirthDate("12-05-2000", NOW)).toBeNull();
    expect(ageFromBirthDate("  ", NOW)).toBeNull();
    expect(ageFromBirthDate(null, NOW)).toBeNull();
  });
  it("is 0 for someone born today", () => {
    expect(ageFromBirthDate("29/08/2026", NOW)).toBe(0);
  });

  it("formats experience", () => {
    expect(formatExperience(0)).toBe("0 mo");
    expect(formatExperience(9)).toBe("9 mo");
    expect(formatExperience(12)).toBe("1 yr");
    expect(formatExperience(38)).toBe("3 yr 2 mo");
  });
  it("totals nothing for no entries", () => {
    expect(totalExperience(null, NOW)).toEqual({ months: 0, parsed: 0, entries: 0 });
    expect(totalExperience([{ period: null }, {}], NOW)).toEqual({ months: 0, parsed: 0, entries: 2 });
  });
  it("never counts a period into the future", () => {
    expect(periodMonths("2025 - 2030", NOW)).toBe(19); // Jan 2025 to Aug 2026
    expect(periodMonths("0 tahun", NOW)).toBeNull();
  });
  it("translates the join timing, passing unknown values through", () => {
    expect(earliestJoinLabel("Minggu ini")).toBe("This week");
    expect(earliestJoinLabel("Bulan depan")).toBe("Bulan depan");
    expect(earliestJoinLabel("")).toBeNull();
    expect(earliestJoinLabel(null)).toBeNull();
  });
});

describe("canAccessHr", () => {
  const user = (permissions: string[], extra: Partial<{ email: string; is_owner: boolean }> = {}) => ({ email: "crew@machimoto.test", is_owner: false, permissions, ...extra });

  it("needs to read or create crew", () => {
    expect(canAccessHr(user([]))).toBe(false);
    expect(canAccessHr(user([P.EMPLOYEES_READ]))).toBe(true);
    expect(canAccessHr(user([P.EMPLOYEES_CREATE]))).toBe(true);
    expect(canAccessHr(user([P.EMPLOYEES_EDIT]))).toBe(false);
  });
  it("lets the owner in with no permissions, and nobody when signed out", () => {
    expect(canAccessHr(user([], { is_owner: true }))).toBe(true);
    expect(canAccessHr(null)).toBe(false);
    expect(canAccessHr(undefined)).toBe(false);
  });
});
