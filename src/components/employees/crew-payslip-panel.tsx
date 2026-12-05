"use client";

import { useState } from "react";
import {
  Button,
  EmptyState,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  useTableSort,
} from "@/pixel";
import { Stat } from "@/components/shared/stat";
import { formatRp } from "@/lib/format";
import type { Payslip, PayslipLine, PayrollRun } from "@/lib/supabase/types";

type PayslipWithDetail = Payslip & { run: PayrollRun; lines: PayslipLine[] };

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function periodLabel(run: PayrollRun) {
  return `${MONTH[run.anchor_month]} ${run.anchor_year}`;
}
/** "21 Sep 2026" from YYYY-MM-DD. */
function longDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTH[m - 1]} ${y}`;
}

const secondary = { color: "var(--mp-colors-text-secondary)" };

/**
 * One kind of payslip line as a table (Component · Detail · Amount) under an
 * h3, closed by a bold total row.
 */
function LinesTable({
  title,
  lines,
  total,
  totalLabel,
  negative = false,
}: {
  title: string;
  lines: PayslipLine[];
  total: number;
  totalLabel: string;
  negative?: boolean;
}) {
  const amount = (n: number) => (negative && n > 0 ? `−${formatRp(n)}` : formatRp(n));
  const { rows: sorted, sortHead } = useTableSort(lines, {
    component: { type: "text", value: (l) => l.label },
    detail: { type: "text", value: (l) => l.detail },
    amount: { type: "number", value: (l) => l.amount },
  });
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      <Text as="h3" size="h3" weight="semiBold">
        {title}
      </Text>
      <Table packed>
        <TableHead>
          <TableRow>
            <TableHeaderCell style={{ width: "35%" }}>{sortHead("component", "Component")}</TableHeaderCell>
            <TableHeaderCell>{sortHead("detail", "Detail")}</TableHeaderCell>
            <TableHeaderCell align="right">{sortHead("amount", "Amount")}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {lines.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3}>
                <Text as="span" style={secondary}>
                  None
                </Text>
              </TableCell>
            </TableRow>
          ) : (
            sorted.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{l.label}</TableCell>
                <TableCell>
                  <Text as="span" style={secondary}>
                    {l.detail ?? "—"}
                  </Text>
                </TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  {amount(l.amount)}
                </TableCell>
              </TableRow>
            ))
          )}
          <TableRow>
            <TableCell colSpan={2}>
              <Text as="span" weight="semiBold">
                {totalLabel}
              </Text>
            </TableCell>
            <TableCell align="right" className="pxl-datatable__td--nowrap">
              <Text as="span" weight="semiBold">
                {amount(total)}
              </Text>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </section>
  );
}

/**
 * The crew detail's Payroll tab: one payslip at a time, picked by period.
 * The headline figures sit in one row (like the Attendance tab), then the
 * earnings and deductions as tables.
 */
export function CrewPayslipPanel({ employeeId, payslips }: { employeeId: string; payslips: PayslipWithDetail[] }) {
  const [selectedId, setSelectedId] = useState(payslips[0]?.id ?? "");
  const slip = payslips.find((p) => p.id === selectedId) ?? payslips[0];

  if (!slip) {
    return <EmptyState title="No payslips" description="Run payroll for a period to generate one." />;
  }

  const earnings = slip.lines.filter((l) => l.kind === "earning");
  const deductions = slip.lines.filter((l) => l.kind === "deduction");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {/* The period, and this period's payslip as a PDF. */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-3)" }}>
          <div style={{ width: "var(--mp-sizes-56)" }}>
            <Select
              aria-label="Payroll period"
              value={slip.id}
              onChange={(e) => setSelectedId(e.target.value)}
              options={payslips.map((p) => ({ value: p.id, label: periodLabel(p.run) }))}
              isFullWidth
            />
          </div>
          {/* A plain download link (not client-side navigation). */}
          <Button
            as="a"
            variant="secondary"
            href={`/hr/crew/${employeeId}/payslips/${slip.id}/pdf`}
            download
          >
            Download PDF
          </Button>
        </div>

        <div
          style={{
            display: "grid",
            // Day off is left out until the Time off module is reliable.
            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
            gap: "var(--mp-spacing-5)",
          }}
        >
          <Stat
            label="Take home pay"
            value={formatRp(slip.thp)}
            caption={`Payday ${longDate(slip.run.payday)}`}
          />
          <Stat label="Earnings" value={formatRp(slip.earnings_total)} />
          <Stat label="Deductions" value={slip.deductions_total ? `−${formatRp(slip.deductions_total)}` : formatRp(0)} />
          <Stat
            label="Present"
            value={`${slip.present_days}/${slip.working_days}`}
            caption={`${longDate(slip.run.period_start)} – ${longDate(slip.run.period_end)}`}
          />
          <Stat label="Overtime" value={`${slip.overtime_hours}h`} />
        </div>
      </div>

      <LinesTable title="Earnings" lines={earnings} total={slip.earnings_total} totalLabel="Total earnings" />
      <LinesTable
        title="Deductions"
        lines={deductions}
        total={slip.deductions_total}
        totalLabel="Total deductions"
        negative
      />
    </div>
  );
}
