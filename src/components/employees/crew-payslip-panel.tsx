"use client";

import { useState } from "react";
import { DetailBody, DetailSection, Divider, EmptyState, Select, Text } from "@/pixel";
import { formatRp, formatDate } from "@/lib/format";
import type { Payslip, PayslipLine, PayrollRun } from "@/lib/supabase/types";

type PayslipWithDetail = Payslip & { run: PayrollRun; lines: PayslipLine[] };

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function periodLabel(run: PayrollRun) {
  return `${MONTH[run.anchor_month]} ${run.anchor_year}`;
}

const secondary = { color: "var(--mp-colors-text-secondary)" };
const row = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-4)",
} as const;

function LineRows({ lines }: { lines: PayslipLine[] }) {
  if (lines.length === 0) return <Text style={secondary}>None</Text>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      {lines.map((l) => (
        <div key={l.id} style={row}>
          <div style={{ minWidth: 0 }}>
            <Text as="span" style={{ display: "block" }}>
              {l.label}
            </Text>
            {l.detail && (
              <Text as="span" size="body-small" style={{ display: "block", ...secondary }}>
                {l.detail}
              </Text>
            )}
          </div>
          <Text as="span">{formatRp(l.amount)}</Text>
        </div>
      ))}
    </div>
  );
}

/** The crew detail's Payroll tab: one payslip at a time, picked by period. */
export function CrewPayslipPanel({ payslips }: { payslips: PayslipWithDetail[] }) {
  const [selectedId, setSelectedId] = useState(payslips[0]?.id ?? "");
  const slip = payslips.find((p) => p.id === selectedId) ?? payslips[0];

  if (!slip) {
    return <EmptyState title="No payslips" description="Run payroll for a period to generate one." />;
  }

  const earnings = slip.lines.filter((l) => l.kind === "earning");
  const deductions = slip.lines.filter((l) => l.kind === "deduction");
  const facts = [
    { label: "Present", value: `${slip.present_days}/${slip.working_days}`, show: true },
    { label: "Absent", value: String(slip.absent_days), show: slip.absent_days > 0 },
    { label: "Day off", value: String(slip.day_off_days), show: slip.day_off_days > 0 },
    { label: "Overtime", value: `${slip.overtime_hours}h`, show: slip.overtime_hours > 0 },
  ].filter((f) => f.show);

  return (
    <div style={{ maxWidth: "var(--form-max-width)" }}>
      <DetailBody>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-3)" }}>
            <div style={{ width: "var(--mp-sizes-56)" }}>
              <Select
                aria-label="Payroll period"
                value={slip.id}
                onChange={(e) => setSelectedId(e.target.value)}
                options={payslips.map((p) => ({ value: p.id, label: periodLabel(p.run) }))}
                isFullWidth
              />
            </div>
            <Text size="body-small" style={secondary}>
              {formatDate(slip.run.period_start)} – {formatDate(slip.run.period_end)} · Payday {formatDate(slip.run.payday)}
            </Text>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--mp-spacing-2) var(--mp-spacing-6)" }}>
            {facts.map((f) => (
              <Text key={f.label} as="span">
                <span style={secondary}>{f.label}</span> {f.value}
              </Text>
            ))}
          </div>
        </div>

        <DetailSection title="Earnings" actions={<Text as="span">{formatRp(slip.earnings_total)}</Text>}>
          <LineRows lines={earnings} />
        </DetailSection>

        <DetailSection
          title="Deductions"
          actions={
            <Text as="span">{deductions.length ? `−${formatRp(slip.deductions_total)}` : formatRp(0)}</Text>
          }
        >
          <LineRows lines={deductions} />
        </DetailSection>

        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
          <Divider />
          <div style={{ ...row, alignItems: "center" }}>
            <Text as="span" size="h3" weight="semiBold">
              Take home pay
            </Text>
            <Text as="span" size="h3" weight="semiBold">
              {formatRp(slip.thp)}
            </Text>
          </div>
        </div>
      </DetailBody>
    </div>
  );
}
