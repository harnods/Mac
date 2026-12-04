"use client";

import { useEffect, useMemo, useState, useTransition, type CSSProperties } from "react";
import {
  Button,
  ButtonGroup,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Tooltip,
} from "@/pixel";
import { ChevronLeft, ChevronRight } from "@/pixel/icons";
import { ShiftEditDialog } from "@/components/employees/shift-edit-dialog";
import { getScheduleRange, setSchedule } from "@/app/actions/schedule";
import { CrewAvatarName } from "@/components/shared/crew-name";
import { shiftColorToken } from "@/lib/shift-color";

type ShiftOpt = {
  id: string; name: string; start_time: string | null; end_time: string | null; active: boolean;
  /** A SHIFT_COLORS key; null for Day off / Unpaid / No schedule. */
  color?: string | null;
};

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad(n: number) { return String(n).padStart(2, "0"); }
function parseISO(s: string) { const [y, m, d] = s.split("-").map(Number); return { y, m: m - 1, d }; }
function toISO(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
/** The Monday of the week a date falls in (weeks run Monday to Sunday). */
function mondayOf(iso: string) {
  const { y, m, d } = parseISO(iso);
  const dt = new Date(y, m, d);
  dt.setDate(d - ((dt.getDay() + 6) % 7));
  return toISO(dt);
}
function addDays(iso: string, n: number) {
  const { y, m, d } = parseISO(iso);
  return toISO(new Date(y, m, d + n));
}
/** "1 – 7 Dec 2026", or "29 Dec 2026 – 4 Jan 2027" across a year. */
function weekLabel(start: string, end: string) {
  const a = parseISO(start), b = parseISO(end);
  const left = a.y === b.y ? (a.m === b.m ? `${a.d}` : `${a.d} ${MONTH[a.m]}`) : `${a.d} ${MONTH[a.m]} ${a.y}`;
  return `${left} – ${b.d} ${MONTH[b.m]} ${b.y}`;
}

function eachDay(startISO: string, endISO: string) {
  const s = parseISO(startISO), e = parseISO(endISO);
  const cur = new Date(s.y, s.m, s.d), end = new Date(e.y, e.m, e.d);
  const out: string[] = [];
  while (cur <= end) { out.push(toISO(cur)); cur.setDate(cur.getDate() + 1); }
  return out;
}

const danger: CSSProperties = { color: "var(--mp-colors-text-danger)" };
const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };

/** A shift's hours, "07:00–15:00"; null for one without hours (Day off / Unpaid / No schedule). */
function shiftHours(s: ShiftOpt | undefined) {
  if (!s?.start_time || !s.end_time) return null;
  return `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}`;
}

/** A day cell: the shift's name, with its hours underneath when it has any. */
function ShiftCellLabel({ shift }: { shift: ShiftOpt | undefined }) {
  if (!shift) return <span style={secondary}>—</span>;
  const hours = shiftHours(shift);
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "center" }}>
      <span style={hours ? undefined : danger}>{shift.name}</span>
      {hours && (
        <Text
          as="span"
          size="body-small"
          className="pxl-shift-sub"
          // A coloured shift's hours take a shade of its colour (pixel-library.css).
          style={{ ...(shift.color ? {} : secondary), fontVariantNumeric: "tabular-nums" }}
        >
          {hours}
        </Text>
      )}
    </span>
  );
}

export function ScheduleGrid({
  crew,
  shifts,
  today,
  canEdit = false,
}: {
  crew: {
    id: string; name: string; photo_url?: string | null; join_date?: string | null; inactive_date?: string | null;
    termination_date?: string | null; last_day?: string | null;
    /** Shown under the name. */
    jobPosition?: string | null;
  }[];
  shifts: ShiftOpt[];
  today: string;
  canEdit?: boolean;
}) {
  // One week at a time, Monday to Sunday.
  const thisWeek = mondayOf(today);
  const [weekStart, setWeekStart] = useState(thisWeek);
  const period = { start: weekStart, end: addDays(weekStart, 6) };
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
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
        <ButtonGroup>
          <Tooltip content="Previous week">
            <Button variant="secondary" iconOnly aria-label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))}>
              <ChevronLeft size={20} aria-hidden="true" />
            </Button>
          </Tooltip>
          <Tooltip content="Next week">
            <Button variant="secondary" iconOnly aria-label="Next week" onClick={() => setWeekStart(addDays(weekStart, 7))}>
              <ChevronRight size={20} aria-hidden="true" />
            </Button>
          </Tooltip>
        </ButtonGroup>
        <Text as="h2" size="h3" weight="semiBold" aria-live="polite">
          {weekLabel(period.start, period.end)}
        </Text>
        {weekStart !== thisWeek && (
          <Button variant="secondary" onClick={() => setWeekStart(thisWeek)}>
            This week
          </Button>
        )}
      </div>

      <div style={{ opacity: pending ? 0.6 : 1 }}>
        <Table aria-label="Shift schedule" className="pxl-datatable--grid">
          <TableHead>
            <TableRow>
              <TableHeaderCell className="pxl-datatable__sticky-col">Crew</TableHeaderCell>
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
                <TableCell className="pxl-datatable__td--nowrap pxl-datatable__sticky-col">
                  <CrewAvatarName id={c.id} name={c.name} photoUrl={c.photo_url} sub={c.jobPosition} />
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
                  const hue = shiftColorToken(s?.color);
                  return (
                    <TableCell
                      key={day}
                      align="center"
                      className={hue ? "pxl-datatable__td--nowrap pxl-datatable__td--shift" : "pxl-datatable__td--nowrap"}
                      // A one-line cell (Day off, —) sits in the middle of the two-line ones.
                      style={{ verticalAlign: "middle", ...(hue ? ({ "--pxl-shift-hue": hue } as CSSProperties) : {}) }}
                      interactive={canEdit}
                      aria-label={canEdit ? `${c.name}, ${day}: ${s?.name ?? "No shift"}. Change shift` : undefined}
                      onClick={canEdit ? () => setEdit({ employeeId: c.id, day, shiftId: sid }) : undefined}
                    >
                      <ShiftCellLabel shift={s} />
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
