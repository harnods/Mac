"use client";

import { Fragment, useState, useTransition, type CSSProperties, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Accordion,
  Banner,
  Button,
  ButtonGroup,
  FormControl,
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
import { ChevronDown, ChevronRight, CircleMinus, Plus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { formatRp } from "@/lib/format";
import { addPayrollAdjustment, deletePayrollAdjustment, excludeFromPayroll, includeInPayroll } from "@/app/actions/payroll-run";
import { CrewAvatarName } from "@/components/shared/crew-name";

type Line = { kind: "earning" | "deduction"; label: string; detail: string | null; amount: number };
type RateUnit = "day" | "week" | "month";
type Adjustment = {
  id: string;
  label: string;
  type: "earning" | "deduction";
  amount: number;
  rateUnit: RateUnit;
  perAttendance: boolean;
  isFormula: boolean;
};

export type ComponentOption = { id: string; name: string; type: "earning" | "deduction"; isFormula: boolean };

export type PayrollRow = {
  id: string;
  name: string;
  photoUrl: string | null;
  /** Job position · department, shown under the name. */
  role: string | null;
  baseSalary: number | null;
  salaryUnit: "day" | "month" | null;
  fixed: { name: string; type: "earning" | "deduction"; amount: number; rateUnit: RateUnit; perAttendance: boolean }[];
  formula: { name: string; type: "earning" | "deduction" }[];
  adjustments: Adjustment[];
  presentDays: number;
  isPartTime: boolean;
  payslip: {
    present_days: number; working_days: number; day_off_days: number; absent_days: number;
    overtime_hours: number; earnings_total: number; deductions_total: number; thp: number; lines: Line[];
  } | null;
};

const UNIT_LABEL: Record<RateUnit, string> = { day: "/day", week: "/week", month: "/month" };
const muted: CSSProperties = { display: "block", color: "var(--mp-colors-text-secondary)" };
const stack = (gap: string): CSSProperties => ({ display: "flex", flexDirection: "column", gap });

const rateCaption = (amount: number, unit: RateUnit, perAttendance: boolean) =>
  `Rp${amount.toLocaleString("id-ID")} ${UNIT_LABEL[unit]}${unit === "day" && perAttendance ? " · per attendance" : ""}`;

/**
 * The payroll run as a Pixel Table: one row per crew, the whole row expands
 * to show their earning and deduction components (and, for admins, one-time
 * components to add or remove before the run is confirmed).
 */
export function PayrollTable({
  rows, components, anchorYear, anchorMonth, canEdit, canExclude,
}: {
  rows: PayrollRow[];
  components: ComponentOption[];
  anchorYear: number;
  anchorMonth: number;
  canEdit: boolean;
  /** Remove a crew from this payroll (until it is confirmed). */
  canExclude: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Sorted before paging, so the whole list is in order.
  const { rows: sorted, sortHead } = useTableSort(rows, {
    crew: { type: "text", value: (r) => r.name },
    present: { type: "number", value: (r) => r.payslip?.present_days ?? r.presentDays },
    absent: { type: "number", value: (r) => r.payslip?.absent_days ?? null },
    earnings: { type: "number", value: (r) => r.payslip?.earnings_total ?? null },
    deductions: { type: "number", value: (r) => r.payslip?.deductions_total ?? null },
    thp: { type: "number", value: (r) => r.payslip?.thp ?? null },
  });
  const { pageRows, pagination } = usePagedRows(sorted);
  const columns = canExclude ? 8 : 7;

  function exclude(id: string) {
    setError(null);
    setBusyId(id);
    start(async () => {
      const res = await excludeFromPayroll(anchorYear, anchorMonth, id);
      setBusyId(null);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div style={stack("var(--mp-spacing-3)")}>
      {error && <Banner variant="danger">{error}</Banner>}
      <div>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell aria-label="Expand" style={{ width: "1%" }} />
            <TableHeaderCell style={{ width: "30%" }}>{sortHead("crew", "Crew")}</TableHeaderCell>
            <TableHeaderCell align="right" className="pxl-datatable__td--nowrap">{sortHead("present", "Present")}</TableHeaderCell>
            <TableHeaderCell align="right" className="pxl-datatable__td--nowrap">{sortHead("absent", "Absent")}</TableHeaderCell>
            <TableHeaderCell align="right" className="pxl-datatable__td--nowrap">{sortHead("earnings", "Earnings")}</TableHeaderCell>
            <TableHeaderCell align="right" className="pxl-datatable__td--nowrap">{sortHead("deductions", "Deductions")}</TableHeaderCell>
            <TableHeaderCell align="right" className="pxl-datatable__td--nowrap">{sortHead("thp", "Take home pay")}</TableHeaderCell>
            {canExclude && <TableHeaderCell aria-label="Remove" style={{ width: "1%" }} />}
          </TableRow>
        </TableHead>
        <TableBody>
          {pageRows.map((r) => {
            const isOpen = open.has(r.id);
            const ps = r.payslip;
            return (
              <Fragment key={r.id}>
                <TableRow interactive onClick={() => toggle(r.id)} aria-expanded={isOpen}>
                  <TableCell>
                    <Tooltip content={isOpen ? "Hide components" : "Show components"} placement="right">
                      <Button
                        variant="ghost"
                        iconOnly
                        aria-label={isOpen ? `Hide components for ${r.name}` : `Show components for ${r.name}`}
                        aria-expanded={isOpen}
                        onClick={(e: MouseEvent) => {
                          e.stopPropagation();
                          toggle(r.id);
                        }}
                      >
                        <Icon size="sm">{isOpen ? <ChevronDown /> : <ChevronRight />}</Icon>
                      </Button>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <CrewAvatarName id={r.id} name={r.name} photoUrl={r.photoUrl} sub={r.role ?? undefined} />
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {ps
                      ? r.isPartTime
                        ? `${ps.present_days}d`
                        : `${ps.present_days}/${ps.working_days}`
                      : r.presentDays
                        ? `${r.presentDays}d`
                        : "—"}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{ps ? ps.absent_days || "—" : "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {ps ? formatRp(ps.earnings_total) : "—"}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {ps && ps.deductions_total ? `−${formatRp(ps.deductions_total)}` : "—"}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {ps ? formatRp(ps.thp) : "—"}
                  </TableCell>
                  {canExclude && (
                    <TableCell align="right">
                      <Tooltip content="Remove from payroll" placement="left">
                        <Button
                          variant="ghost"
                          iconOnly
                          aria-label={`Remove ${r.name} from payroll`}
                          isLoading={pending && busyId === r.id}
                          isDisabled={pending}
                          onClick={(e: MouseEvent) => {
                            e.stopPropagation();
                            exclude(r.id);
                          }}
                        >
                          <Icon size="sm">
                            <CircleMinus />
                          </Icon>
                        </Button>
                      </Tooltip>
                    </TableCell>
                  )}
                </TableRow>
                {isOpen && (
                  <TableRow>
                    {/* 24px under the open body, so it doesn't touch the next row. */}
                    <TableCell style={{ paddingBottom: "var(--mp-spacing-6)" }} />
                    {/* Ends under Take home pay: the (−) column stays outside the box. */}
                    <TableCell colSpan={canExclude ? columns - 2 : columns - 1} style={{ paddingBottom: "var(--mp-spacing-6)" }}>
                      <PayrollDetail
                        row={r}
                        components={components}
                        anchorYear={anchorYear}
                        anchorMonth={anchorMonth}
                        canEdit={canEdit}
                      />
                    </TableCell>
                    {canExclude && <TableCell style={{ paddingBottom: "var(--mp-spacing-6)" }} />}
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
      {pagination}
      </div>
    </div>
  );
}

/** Crew removed from this period's payroll, each with a way to add them back. */
export function ExcludedCrewTable({ rows, anchorYear, anchorMonth, canEdit }: {
  rows: PayrollRow[]; anchorYear: number; anchorMonth: number; canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { pageRows, pagination } = usePagedRows(rows);

  function addBack(id: string) {
    setError(null);
    setBusyId(id);
    start(async () => {
      const res = await includeInPayroll(anchorYear, anchorMonth, id);
      setBusyId(null);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    // Folded under one accordion item, as the schedule's Changelog.
    <Accordion
      headingLevel={2}
      iconPosition="start"
      className="pxl-accordion--h3"
      items={[
        {
          value: "removed",
          title: `Removed from this payroll (${rows.length})`,
          content: (
      <div style={stack("var(--mp-spacing-3)")}>
      {error && <Banner variant="danger">{error}</Banner>}
      <div>
        <Table packed={canEdit ? "beforeLast" : true}>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Crew</TableHeaderCell>
              {canEdit && <TableHeaderCell aria-label="Add back" />}
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <CrewAvatarName id={r.id} name={r.name} photoUrl={r.photoUrl} sub={r.role ?? undefined} />
                </TableCell>
                {canEdit && (
                  <TableCell align="right">
                    <Button
                      variant="textLink"
                      isLoading={pending && busyId === r.id}
                      isDisabled={pending}
                      onClick={() => addBack(r.id)}
                    >
                      Add back
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {pagination}
      </div>
      </div>
          ),
        },
      ]}
    />
  );
}

type Item = { label: string; caption: string | null; amount: number | null };

function PayrollDetail({ row, components, anchorYear, anchorMonth, canEdit }: {
  row: PayrollRow; components: ComponentOption[]; anchorYear: number; anchorMonth: number; canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState<"earning" | "deduction" | null>(null);
  const [componentId, setComponentId] = useState("");
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState<{ component?: string; amount?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const ps = row.payslip;
  const selected = components.find((c) => c.id === componentId);

  // Assigned components previewed before a run; computed payslip lines after.
  function items(kind: "earning" | "deduction"): Item[] {
    if (ps) {
      return ps.lines
        .filter((l) => l.kind === kind && !(l.detail ?? "").startsWith("One-time"))
        .map((l) => ({ label: l.label, caption: l.detail, amount: l.amount }));
    }
    const out: Item[] = [];
    if (kind === "earning") {
      out.push({ label: `Basic salary (${row.salaryUnit === "day" ? "per day" : "monthly"})`, caption: "computed at run", amount: null });
    }
    for (const c of row.fixed.filter((c) => c.type === kind)) {
      if (c.rateUnit === "month") {
        out.push({ label: c.name, caption: null, amount: c.amount });
      } else {
        out.push({ label: c.name, caption: `${rateCaption(c.amount, c.rateUnit, c.perAttendance)} · computed at run`, amount: null });
      }
    }
    for (const c of row.formula.filter((c) => c.type === kind)) out.push({ label: c.name, caption: "formula · computed at run", amount: null });
    return out;
  }

  // Post-run amount for a one-time adjustment: the computed one-time line with the same label.
  function oneTimeAmount(kind: "earning" | "deduction", label: string): number | null {
    if (!ps) return null;
    const line = ps.lines.find((l) => l.kind === kind && l.label === label && (l.detail ?? "").startsWith("One-time"));
    return line ? line.amount : null;
  }

  function resetForm() {
    setAdding(null);
    setComponentId("");
    setAmount("");
    setErrors({});
    setServerError(null);
  }

  function add(kind: "earning" | "deduction") {
    const next: typeof errors = {};
    if (!selected) next.component = "You must select component";
    else if (!selected.isFormula && !(Number(amount) > 0)) next.amount = "You must fill in amount";
    setErrors(next);
    if (!selected || Object.keys(next).length) return;
    setServerError(null);
    start(async () => {
      const res = await addPayrollAdjustment({
        anchorYear, anchorMonth, employeeId: row.id,
        label: selected.name, type: kind,
        amount: selected.isFormula ? 0 : Number(amount),
        allowanceId: selected.id,
        // Components added from a payroll run are always a one-time, flat amount.
        // Recurring per day/week/month lives on the crew profile instead.
        rateUnit: "month",
        perAttendance: false,
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      resetForm();
      router.refresh();
    });
  }

  function remove(id: string) {
    setServerError(null);
    start(async () => {
      const res = await deletePayrollAdjustment(id);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function lineRow(key: string, label: React.ReactNode, caption: string | null, value: string, danger: boolean) {
    return (
      <div
        key={key}
        style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--mp-spacing-3)" }}
      >
        <span style={{ minWidth: 0 }}>
          {label}
          {caption && (
            <Text as="span" size="body-small" style={muted}>
              {caption}
            </Text>
          )}
        </span>
        <Text
          as="span"
          style={{ flexShrink: 0, whiteSpace: "nowrap", color: danger ? "var(--mp-colors-text-danger)" : undefined }}
        >
          {value}
        </Text>
      </div>
    );
  }

  function section(kind: "earning" | "deduction", title: string) {
    const sign = kind === "deduction" ? "−" : "";
    const danger = kind === "deduction";
    const adjustments = row.adjustments.filter((a) => a.type === kind);
    const list = items(kind);
    const options = components.filter((c) => c.type === kind);
    return (
      <section style={stack("var(--mp-spacing-3)")}>
        <Text as="h3" size="h3" weight="semiBold">
          {title}
        </Text>
        <div style={stack("var(--mp-spacing-2)")}>
          {list.map((it, i) =>
            lineRow(`i${i}`, it.label, it.caption, it.amount != null ? `${sign}${formatRp(it.amount)}` : "", danger),
          )}
          {adjustments.map((a) => {
            const amt = oneTimeAmount(kind, a.label) ?? (!a.isFormula && a.rateUnit === "month" ? a.amount : null);
            const caption = a.isFormula
              ? "one-time · formula · computed at run"
              : a.rateUnit === "month"
                ? "one-time"
                : `one-time · ${rateCaption(a.amount, a.rateUnit, a.perAttendance)}${ps ? "" : " · computed at run"}`;
            const label = (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
                {a.label}
                {canEdit && (
                  <Tooltip content="Remove" placement="top">
                    <Button
                      variant="ghost"
                      iconOnly
                      aria-label={`Remove ${a.label}`}
                      isLoading={pending}
                      onClick={() => remove(a.id)}
                    >
                      <Icon size="sm">
                        <CircleMinus />
                      </Icon>
                    </Button>
                  </Tooltip>
                )}
              </span>
            );
            return lineRow(a.id, label, caption, amt != null ? `${sign}${formatRp(amt)}` : "", danger);
          })}
          {list.length === 0 && adjustments.length === 0 && (
            <Text as="span" size="body-small" style={muted}>
              None.
            </Text>
          )}
        </div>
        {canEdit &&
          (adding === kind ? (
            <div style={stack("var(--mp-spacing-5)")}>
              {/* Component and amount side by side. */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--mp-spacing-4)", alignItems: "start" }}>
              <FormControl
                label="Component"
                htmlFor={`adj-${row.id}-${kind}`}
                isRequired
                isInvalid={!!errors.component}
                errorMessage={errors.component}
                helpText={options.length === 0 ? `No ${kind} components.` : undefined}
              >
                <Select
                  id={`adj-${row.id}-${kind}`}
                  value={componentId}
                  onChange={(e) => {
                    setComponentId(e.target.value);
                    setAmount("");
                  }}
                  placeholder="Select component"
                  options={options.map((c) => ({ value: c.id, label: c.isFormula ? `${c.name} · formula` : c.name }))}
                  isInvalid={!!errors.component}
                  isFullWidth
                />
              </FormControl>

              {selected &&
                (selected.isFormula ? (
                  <Text as="span" size="body-small" style={{ ...muted, paddingTop: "var(--mp-spacing-8)" }}>
                    Auto calculated by formula at payroll run.
                  </Text>
                ) : (
                  <FormControl
                    label="Amount"
                    htmlFor={`adj-${row.id}-${kind}-amount`}
                    isRequired
                    isInvalid={!!errors.amount}
                    errorMessage={errors.amount}
                  >
                    <Input
                      id={`adj-${row.id}-${kind}-amount`}
                      inputMode="numeric"
                      prefix="Rp"
                      value={amount}
                      onChange={(e) => setAmount(cleanDecimal(e.target.value, true))}
                      isInvalid={!!errors.amount}
                      isFullWidth
                      autoFocus
                    />
                  </FormControl>
                ))}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <ButtonGroup>
                  <Button type="button" variant="ghost" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="button" variant="secondary" isLoading={pending} onClick={() => add(kind)}>
                    Add
                  </Button>
                </ButtonGroup>
              </div>
            </div>
          ) : (
            <span>
              <Button
                variant="textLink"
                leftIcon={<Plus size={16} aria-hidden="true" />}
                onClick={() => {
                  resetForm();
                  setAdding(kind);
                }}
              >
                Add component
              </Button>
            </span>
          ))}
      </section>
    );
  }

  return (
    // Starts where the crew's name does: past the 36px avatar and its 12px gap.
    <div
      style={{
        ...stack("var(--mp-spacing-4)"),
        paddingLeft: "calc(var(--mp-sizes-9) + var(--mp-spacing-3))",
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}
      {/* Earnings left, deductions right, a divider between them. */}
      {/* In a box (owner, 2026-12-05), so the open body reads as its own block. */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
          gap: "var(--mp-spacing-6)",
          padding: "var(--mp-spacing-5)",
          // Darker than the table's own lines (owner, 2026-12-05).
          border: "1px solid var(--mp-colors-neutral-400)",
          borderRadius: "var(--mp-radii-md)",
        }}
      >
        {section("earning", "Earning components")}
        <div aria-hidden="true" style={{ width: "1px", background: "var(--mp-colors-border-default)" }} />
        {section("deduction", "Deduction components")}
      </div>
    </div>
  );
}
