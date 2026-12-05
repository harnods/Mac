"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Autocomplete,
  Button,
  ContentList,
  EmptyState,
  FilterBar,
  Icon,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Tooltip,
  usePagedRows,
  useTableSort,
} from "@/pixel";
import { Download, Info } from "@/pixel/icons";
import { formatDate } from "@/lib/format";
import { CrewAvatarName } from "@/components/shared/crew-name";

export type ReportRow = {
  employeeId: string;
  name: string;
  photoUrl: string | null;
  department: string | null;
  workingDays: number;
  present: number;
  dayOff: number;
  noSchedule: number;
  absent: number;
  noClockIn: number;
  noClockOut: number;
  late: number;
  earlyLeave: number;
  workedHours: number;
  overtimeHours: number;
  rate: number; // 0..1
  joinedDate: string | null; // set when the crew joined mid-period (prorated)
};

const muted = { color: "var(--mp-colors-text-secondary)" } as const;

/** A small info glyph that explains a value on hover/focus. */
function Hint({ text }: { text: string }) {
  return (
    <Tooltip content={text} placement="top">
      <span tabIndex={0} aria-label={text} style={{ display: "inline-flex", cursor: "help", ...muted }}>
        <Icon size="sm">
          <Info aria-hidden="true" />
        </Icon>
      </span>
    </Tooltip>
  );
}

/** Column header with an optional info tooltip explaining what it counts. */
function Th({
  label,
  hint,
  align,
  sort,
}: {
  label: string;
  hint?: string;
  align?: "right";
  sort?: (label: ReactNode) => ReactNode;
}) {
  const content = hint ? (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
      {label}
      <Hint text={hint} />
    </span>
  ) : (
    label
  );
  return <TableHeaderCell align={align}>{sort ? sort(content) : content}</TableHeaderCell>;
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <ContentList label={label}>
      <Text as="span" size="h2" weight="semiBold" style={{ display: "block" }}>
        {value}
      </Text>
      {hint && (
        <Text as="span" size="body-small" style={{ display: "block", ...muted }}>
          {hint}
        </Text>
      )}
    </ContentList>
  );
}

const warn = (n: number) =>
  n ? (
    <Text as="span" style={{ color: "var(--mp-colors-text-warning)" }}>
      {n}
    </Text>
  ) : (
    "—"
  );

export function AttendanceReportView({
  rows,
  departments,
  monthOptions,
  ym,
  periodLabel,
}: {
  rows: ReportRow[];
  departments: { id: string; name: string }[];
  monthOptions: { key: string; label: string }[];
  ym: string;
  periodLabel: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [dept, setDept] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const shown = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!dept || r.department === departments.find((d) => d.id === dept)?.name) &&
          r.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [rows, dept, search, departments],
  );
  const { rows: sorted, sortHead } = useTableSort(shown, {
    crew: { type: "text", value: (r) => r.name },
    department: { type: "text", value: (r) => r.department },
    present: { type: "number", value: (r) => r.present },
    dayOff: { type: "number", value: (r) => r.dayOff },
    noSchedule: { type: "number", value: (r) => r.noSchedule },
    absent: { type: "number", value: (r) => r.absent },
    noClockIn: { type: "number", value: (r) => r.noClockIn },
    noClockOut: { type: "number", value: (r) => r.noClockOut },
    late: { type: "number", value: (r) => r.late },
    earlyLeave: { type: "number", value: (r) => r.earlyLeave },
    worked: { type: "number", value: (r) => r.workedHours },
    overtime: { type: "number", value: (r) => r.overtimeHours },
    rate: { type: "number", value: (r) => r.rate },
  });
  const { pageRows, pagination } = usePagedRows(sorted);

  const totals = useMemo(() => {
    const present = shown.reduce((s, r) => s + r.present, 0);
    const working = shown.reduce((s, r) => s + r.workingDays, 0);
    return {
      crew: shown.length,
      rate: working > 0 ? present / working : 0,
    };
  }, [shown]);

  function onMonth(next: string) {
    const sp = new URLSearchParams(params.toString());
    sp.set("ym", next);
    router.replace(`?${sp.toString()}`, { scroll: false });
  }

  function exportCsv() {
    const header = ["Crew", "Department", "Working days", "Present", "Day off", "No schedule", "Absent", "No clock-in", "No clock-out", "Late", "Early leave", "Worked hours", "Overtime hours", "Attendance rate"];
    const lines = shown.map((r) => [
      r.name,
      r.department ?? "",
      r.workingDays,
      r.present,
      r.dayOff,
      r.noSchedule,
      r.absent,
      r.noClockIn,
      r.noClockOut,
      r.late,
      r.earlyLeave,
      r.workedHours,
      r.overtimeHours,
      `${Math.round(r.rate * 100)}%`,
    ]);
    const csv = [header, ...lines]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-report-${ym}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const isFiltered = !!dept || !!search.trim();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar
        left={
          <>
            <Select
              aria-label="Month"
              value={ym}
              onChange={(e) => onMonth(e.target.value)}
              options={monthOptions.map((o) => ({ value: o.key, label: o.label }))}
            />
            {departments.length > 0 && (
              <Autocomplete
                aria-label="Department"
                placeholder="Department"
                value={dept}
                onChange={setDept}
                isClearable
                isFullWidth={false}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            )}
          </>
        }
        right={
          <>
            <Input
              variant="search"
              aria-label="Search crew"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch("")}
              isClearable
              style={{ minWidth: 240, maxWidth: 320 }}
            />
            {/* Buttons sit at the far right, after the search, in tertiary (owner rule). */}
            <Tooltip content="Export" placement="bottom">
              <Button variant="tertiary" iconOnly aria-label="Export" onClick={exportCsv}>
                <Icon size="sm">
                  <Download />
                </Icon>
              </Button>
            </Tooltip>
          </>
        }
      />

      <Text as="span" style={muted}>
        Period <Text as="span">{periodLabel}</Text>
      </Text>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "var(--mp-spacing-6)",
          maxWidth: "var(--form-max-width)",
        }}
      >
        <Stat label="Crew in report" value={String(totals.crew)} />
        <Stat
          label="Attendance rate"
          value={`${Math.round(totals.rate * 100)}%`}
          hint="Days clocked in ÷ scheduled working days (all crew shown)"
        />
      </div>

      {shown.length === 0 ? (
        isFiltered ? (
          <EmptyState
            inline
            title="No results found"
            description="Try another search or department."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setDept(null);
                  setSearch("");
                }}
              >
                Clear all filters
              </Button>
            }
          />
        ) : (
          <EmptyState inline title="No crew in this period" description="Pick another month." />
        )
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <Th label="Crew" sort={(c) => sortHead("crew", c)} />
                <Th label="Department" sort={(c) => sortHead("department", c)} />
                <Th label="Present" sort={(c) => sortHead("present", c)} align="right" hint="Days clocked in ÷ scheduled working days." />
                <Th label="Day off" sort={(c) => sortHead("dayOff", c)} align="right" hint="Scheduled days off in this period." />
                <Th label="No schedule" sort={(c) => sortHead("noSchedule", c)} align="right" hint="Part-timer days with no shift rostered. They are not counted as absent." />
                <Th label="Absent" sort={(c) => sortHead("absent", c)} align="right" hint="Scheduled working days with no attendance (excludes No schedule)." />
                <Th label="No clock-in" sort={(c) => sortHead("noClockIn", c)} align="right" hint="Days with a shift but the crew never tapped clock-in." />
                <Th label="No clock-out" sort={(c) => sortHead("noClockOut", c)} align="right" hint="Days the crew clocked in but never tapped clock-out." />
                <Th label="Late" sort={(c) => sortHead("late", c)} align="right" hint="Days clocked in after the shift start (beyond grace)." />
                <Th label="Early leave" sort={(c) => sortHead("earlyLeave", c)} align="right" hint="Days clocked out before the shift end (beyond grace)." />
                <Th label="Worked (h)" sort={(c) => sortHead("worked", c)} align="right" hint="Total net worked hours (breaks excluded)." />
                <Th label="Overtime (h)" sort={(c) => sortHead("overtime", c)} align="right" hint="Approved overtime hours in this period." />
                <Th label="Rate" sort={(c) => sortHead("rate", c)} align="right" hint="Present days ÷ scheduled working days." />
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((r) => (
                <TableRow key={r.employeeId}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    <CrewAvatarName id={r.employeeId} name={r.name} photoUrl={r.photoUrl} />
                  </TableCell>
                  <TableCell>{r.department ?? "—"}</TableCell>
                  <TableCell align="right">
                    {r.present}/{r.workingDays}
                  </TableCell>
                  <TableCell align="right">{r.dayOff || "—"}</TableCell>
                  <TableCell align="right">{r.noSchedule || "—"}</TableCell>
                  <TableCell align="right">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
                      {r.absent || "—"}
                      {r.joinedDate && (
                        <Hint text={`Joined ${formatDate(r.joinedDate)}. Days before aren’t counted as absent.`} />
                      )}
                    </span>
                  </TableCell>
                  <TableCell align="right">{warn(r.noClockIn)}</TableCell>
                  <TableCell align="right">{warn(r.noClockOut)}</TableCell>
                  <TableCell align="right">{r.late || "—"}</TableCell>
                  <TableCell align="right">{r.earlyLeave || "—"}</TableCell>
                  <TableCell align="right">{r.workedHours}h</TableCell>
                  <TableCell align="right">{r.overtimeHours ? `${r.overtimeHours}h` : "—"}</TableCell>
                  <TableCell align="right">{Math.round(r.rate * 100)}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
    </div>
  );
}
