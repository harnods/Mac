"use client";

import { useEffect, useMemo, useState, useTransition, type CSSProperties } from "react";
import {
  Button,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
} from "@/pixel";
import { ShiftEditDialog } from "@/components/employees/shift-edit-dialog";
import { getScheduleRange, setSchedule } from "@/app/actions/schedule";
import { payrollPeriod, currentPeriodAnchor } from "@/lib/payroll";
import { CrewName } from "@/components/shared/crew-name";

type ShiftOpt = { id: string; name: string; start_time: string | null; end_time: string | null; active: boolean };

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad(n: number) { return String(n).padStart(2, "0"); }
function parseISO(s: string) { const [y, m, d] = s.split("-").map(Number); return { y, m: m - 1, d }; }
function toISO(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function eachDay(startISO: string, endISO: string) {
  const s = parseISO(startISO), e = parseISO(endISO);
  const cur = new Date(s.y, s.m, s.d), end = new Date(e.y, e.m, e.d);
  const out: string[] = [];
  while (cur <= end) { out.push(toISO(cur)); cur.setDate(cur.getDate() + 1); }
  return out;
}

/** The crew column stays put while the days scroll sideways. */
const stickyHead: CSSProperties = { left: 0, zIndex: 2 };
const stickyCell: CSSProperties = {
  position: "sticky",
  left: 0,
  zIndex: 1,
  background: "var(--mp-colors-background-stage)",
  borderRight: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
};
const danger: CSSProperties = { color: "var(--mp-colors-text-danger)" };
const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };

/** Short cell label for a shift. */
function shiftShort(s: ShiftOpt | undefined) {
  if (!s) return null;
  if (s.start_time && s.end_time) return `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`;
  return s.name; // Day off / Unpaid / No schedule
}

export function ScheduleGrid({
  crew,
  shifts,
  cutoffStartDay,
  cutoffEndDay,
  today,
  canEdit = false,
}: {
  crew: {
    id: string; name: string; join_date?: string | null; inactive_date?: string | null;
    termination_date?: string | null; last_day?: string | null;
    /** Shown under the name. */
    jobPosition?: string | null;
  }[];
  shifts: ShiftOpt[];
  cutoffStartDay: number;
  cutoffEndDay: number;
  today: string;
  canEdit?: boolean;
}) {
  const current = useMemo(() => {
    const t = parseISO(today);
    return currentPeriodAnchor(new Date(t.y, t.m, t.d), cutoffStartDay, cutoffEndDay);
  }, [today, cutoffStartDay, cutoffEndDay]);

  const [anchorKey, setAnchorKey] = useState(`${current.year}-${pad(current.month + 1)}`);
  const [aY, aM] = anchorKey.split("-").map(Number);
  const period = payrollPeriod(aY, aM - 1, cutoffStartDay, cutoffEndDay);
  const days = useMemo(() => eachDay(period.start, period.end), [period.start, period.end]);

  // A crew's last working day: the earliest of inactive / last-day / termination.
  const stopDate = (c: (typeof crew)[number]) => {
    const ds = [c.inactive_date, c.last_day, c.termination_date].filter(Boolean) as string[];
    return ds.length ? ds.sort()[0] : null;
  };

  // Show only crew whose employment window overlaps the viewed period:
  // joined on/before the period ends, and hadn't stopped before it starts.
  const visibleCrew = useMemo(
    () => crew.filter((c) => {
      const joinedInTime = !c.join_date || c.join_date <= period.end;
      const s = stopDate(c);
      const stillActive = !s || s >= period.start;
      return joinedInTime && stillActive;
    }),
    [crew, period.start, period.end],
  );

  const shiftById = useMemo(() => new Map(shifts.map((s) => [s.id, s])), [shifts]);
  // Show every shift in the picker — including inactive ones — so backdated
  // schedules can still use shifts that are no longer active. The dialog sorts
  // them and flags inactive ones.
  const pickable = shifts;

  const [cells, setCells] = useState<Map<string, string | null>>(new Map());
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState<{ employeeId: string; day: string; shiftId: string | null } | null>(null);

  const monthOptions = useMemo(
    () => Array.from({ length: 14 }, (_, i) => {
      const d = new Date(current.year, current.month - 12 + i, 1);
      return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: `${MONTH[d.getMonth()]} ${d.getFullYear()}` };
    }).reverse(),
    [current],
  );

  useEffect(() => {
    start(async () => {
      const rows = await getScheduleRange(period.start, period.end);
      const map = new Map<string, string | null>();
      for (const r of rows) map.set(`${r.employee_id}|${r.work_date}`, r.shift_id);
      setCells(map);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period.start, period.end]);

  function label(day: string) {
    const { y, m, d } = parseISO(day);
    const wd = new Date(y, m, d).getDay();
    return { wd: WD[wd], dm: `${d}/${m + 1}` };
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <div style={{ width: "var(--mp-sizes-56)" }}>
        <Select
          aria-label="Payroll period"
          value={anchorKey}
          onChange={(e) => setAnchorKey(e.target.value)}
          options={monthOptions.map((o) => ({ value: o.key, label: o.label }))}
          isFullWidth
        />
      </div>

      <div style={{ opacity: pending ? 0.6 : 1 }}>
        <Table aria-label="Shift schedule">
          <TableHead>
            <TableRow>
              <TableHeaderCell style={stickyHead}>Crew</TableHeaderCell>
              {days.map((day) => {
                const { wd, dm } = label(day);
                const isToday = day === today;
                return (
                  <TableHeaderCell
                    key={day}
                    align="center"
                    aria-current={isToday ? "date" : undefined}
                    style={isToday ? { color: "var(--mp-colors-text-selected)" } : undefined}
                  >
                    {isToday ? "Today" : wd} {dm}
                  </TableHeaderCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleCrew.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="pxl-datatable__td--nowrap" style={stickyCell}>
                  {/* The crew's name with their job position underneath. */}
                  <Text as="span" style={{ display: "block" }}>
                    <CrewName id={c.id} name={c.name} />
                  </Text>
                  {c.jobPosition && (
                    <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                      {c.jobPosition}
                    </Text>
                  )}
                </TableCell>
                {days.map((day) => {
                  // Not schedulable before join date or after they stopped working.
                  const beforeJoin = !!c.join_date && day < c.join_date;
                  const stop = stopDate(c);
                  const afterStop = !!stop && day > stop;
                  if (beforeJoin || afterStop) {
                    return (
                      <TableCell
                        key={day}
                        align="center"
                        aria-label={beforeJoin ? "Before join date" : "No longer active"}
                        style={{ background: "var(--mp-colors-background-neutral-subtle)" }}
                      />
                    );
                  }
                  const sid = cells.get(`${c.id}|${day}`) ?? null;
                  const s = sid ? shiftById.get(sid) : undefined;
                  const off = !!s && !s.start_time && !s.end_time;
                  const text = shiftShort(s);
                  return (
                    <TableCell key={day} align="center" className="pxl-datatable__td--nowrap">
                      {canEdit ? (
                        <Button
                          variant="textLink"
                          aria-label={`${c.name}, ${day}: ${s?.name ?? "No shift"}. Change shift`}
                          onClick={() => setEdit({ employeeId: c.id, day, shiftId: sid })}
                        >
                          <span style={off ? danger : text ? undefined : secondary}>{text ?? "—"}</span>
                        </Button>
                      ) : (
                        <Text as="span" style={off ? danger : text ? undefined : secondary}>
                          {text ?? "—"}
                        </Text>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
            {visibleCrew.length === 0 && (
              <TableRow>
                <TableCell colSpan={days.length + 1}>
                  <Text style={secondary}>No crew.</Text>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {canEdit && (
        <ShiftEditDialog
          shifts={pickable}
          currentShiftId={edit?.shiftId ?? null}
          contextLabel={edit ? `${crew.find((c) => c.id === edit.employeeId)?.name ?? ""} · ${edit.day}` : undefined}
          open={!!edit}
          onOpenChange={(o) => { if (!o) setEdit(null); }}
          onSave={async (sid) => {
            const res = await setSchedule(edit!.employeeId, edit!.day, sid);
            if (res.ok) {
              const key = `${edit!.employeeId}|${edit!.day}`;
              setCells((prev) => new Map(prev).set(key, sid));
            }
            return res;
          }}
          onSaved={() => setEdit(null)}
        />
      )}
    </div>
  );
}
