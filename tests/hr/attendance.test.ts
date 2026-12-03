import { describe, expect, it } from "vitest";
import {
  attendanceStatuses,
  formatMinutes,
  formatTime,
  netMinutes,
  workDurationMinutes,
  type AttendanceGrace,
} from "../../src/lib/attendance";
import type { AttendanceWithRelations } from "../../src/lib/supabase/types";

type Shift = { start_time: string | null; end_time: string | null } | null;

/** An attendance row with only what the helpers read. */
function att(clockIn: string | null, clockOut: string | null, shift: Shift = { start_time: "07:00:00", end_time: "16:00:00" }, breakMinutes = 0) {
  return { clock_in: clockIn, clock_out: clockOut, break_minutes: breakMinutes, shifts: shift } as unknown as AttendanceWithRelations;
}

const status = (clockIn: string | null, clockOut: string | null, grace?: AttendanceGrace, shift?: Shift) =>
  attendanceStatuses(att(clockIn, clockOut, shift), grace);

describe("attendanceStatuses", () => {
  it("has no status without a clock-in", () => {
    expect(status(null, null)).toEqual([]);
    expect(status(null, "16:00:00")).toEqual([]);
  });

  it("is present when on time, to the minute", () => {
    expect(status("06:55:00", "16:00:00")).toEqual(["present"]);
    expect(status("07:00:00", "16:00:00")).toEqual(["present"]);
    expect(status("07:00:59", "16:00:00")).toEqual(["present"]); // seconds don't make it late
  });

  it("is late one minute after the start", () => {
    expect(status("07:01:00", "16:00:00")).toEqual(["late"]);
  });

  it("allows the grace after the start", () => {
    const grace: AttendanceGrace = { lateGraceMinutes: 10, lateToleranceDirection: "after" };
    expect(status("07:10:00", "16:00:00", grace)).toEqual(["present"]);
    expect(status("07:11:00", "16:00:00", grace)).toEqual(["late"]);
  });

  it("asks for an early clock-in when the tolerance is 'before'", () => {
    const grace: AttendanceGrace = { lateGraceMinutes: 10, lateToleranceDirection: "before" };
    expect(status("06:50:00", "16:00:00", grace)).toEqual(["present"]);
    expect(status("06:51:00", "16:00:00", grace)).toEqual(["late"]);
    expect(status("07:00:00", "16:00:00", grace)).toEqual(["late"]);
  });

  it("flags leaving before the end, minus the grace", () => {
    expect(status("07:00:00", "15:59:00")).toEqual(["early-leave"]);
    expect(status("07:00:00", "16:00:00")).toEqual(["present"]);
    const grace: AttendanceGrace = { earlyLeaveGraceMinutes: 15 };
    expect(status("07:00:00", "15:45:00", grace)).toEqual(["present"]);
    expect(status("07:00:00", "15:44:00", grace)).toEqual(["early-leave"]);
  });

  it("can be both late and early", () => {
    expect(status("08:00:00", "12:00:00")).toEqual(["late", "early-leave"]);
  });

  it("is not early-leave while still clocked in", () => {
    expect(status("07:00:00", null)).toEqual(["present"]);
  });

  it("is present with no shift, or a shift without times (Day off)", () => {
    expect(status("11:00:00", "12:00:00", undefined, null)).toEqual(["present"]);
    expect(status("11:00:00", "12:00:00", undefined, { start_time: null, end_time: null })).toEqual(["present"]);
  });

  describe("overnight shift (22:00 to 06:00)", () => {
    const night: Shift = { start_time: "22:00:00", end_time: "06:00:00" };

    it("is present on time and late in the same evening", () => {
      expect(status("21:55:00", "06:00:00", undefined, night)).toEqual(["present"]);
      expect(status("22:30:00", "06:00:00", undefined, night)).toEqual(["late"]);
    });

    it("does not call a normal 06:00 clock-out early", () => {
      expect(status("22:00:00", "06:00:00", undefined, night)).toEqual(["present"]);
    });

    // Known gap: times are compared as minutes of the day, so anything after
    // midnight looks "earlier" than a 22:00 start.
    it.fails("GAP: a clock-in after midnight is late", () => {
      expect(status("00:30:00", "06:00:00", undefined, night)).toEqual(["late"]);
    });

    it.fails("GAP: leaving at 03:00 is early-leave", () => {
      expect(status("22:00:00", "03:00:00", undefined, night)).toEqual(["early-leave"]);
    });
  });
});

describe("workDurationMinutes / netMinutes", () => {
  it("is null while a punch is missing", () => {
    expect(workDurationMinutes(att(null, null))).toBeNull();
    expect(workDurationMinutes(att("07:00:00", null))).toBeNull();
    expect(workDurationMinutes(att(null, "16:00:00"))).toBeNull();
    expect(netMinutes(null, "16:00")).toBeNull();
    expect(netMinutes("07:00", null)).toBeNull();
  });

  it("takes the break off the span", () => {
    expect(workDurationMinutes(att("07:00:00", "16:00:00", null, 60))).toBe(480);
    expect(netMinutes("07:00", "16:00", 60)).toBe(480);
    expect(netMinutes("07:00", "16:00")).toBe(540);
  });

  it("crosses midnight", () => {
    expect(workDurationMinutes(att("22:00:00", "06:00:00", null, 30))).toBe(450);
    expect(netMinutes("23:30", "00:15")).toBe(45);
  });

  it("is zero, never negative, when the break is longer than the span", () => {
    expect(workDurationMinutes(att("07:00:00", "07:30:00", null, 60))).toBe(0);
    expect(netMinutes("07:00", "07:30", 60)).toBe(0);
  });

  it("is zero when in and out are the same minute (not 24 hours)", () => {
    expect(netMinutes("09:00", "09:00")).toBe(0);
    expect(netMinutes("09:00:10", "09:00:50")).toBe(0);
  });

  it("treats a null break as none", () => {
    expect(workDurationMinutes({ clock_in: "07:00", clock_out: "08:00", break_minutes: null } as unknown as AttendanceWithRelations)).toBe(60);
  });
});

describe("formatMinutes / formatTime", () => {
  it("formats hours and minutes", () => {
    expect(formatMinutes(450)).toBe("7h 30m");
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(120)).toBe("2h");
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(1440)).toBe("24h");
  });

  it("shows a dash for no value", () => {
    expect(formatMinutes(null)).toBe("—");
    expect(formatMinutes(undefined)).toBe("—");
  });

  it("cuts the seconds off a time", () => {
    expect(formatTime("06:57:00")).toBe("06:57");
    expect(formatTime("06:57")).toBe("06:57");
    expect(formatTime(null)).toBe("");
    expect(formatTime(undefined)).toBe("");
    expect(formatTime("")).toBe("");
  });
});
