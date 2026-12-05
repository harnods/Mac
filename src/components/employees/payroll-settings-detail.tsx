"use client";

import { useState, type ReactNode } from "react";
import {
  Badge,
  InfoList,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  PageTabs,
  Tabs,
  Text,
  badgeColor,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { settingsHistory, activeSettingsVersion, ordinal } from "@/lib/payroll-settings";
import { formatDate } from "@/lib/format";
import { AbsenceFormula } from "@/components/employees/absence-formula";
import type { PayrollSettingsVersion } from "@/lib/supabase/types";

type Tab = "details" | "history";

const hintStyle = { display: "block", color: "var(--mp-colors-text-secondary)" } as const;

/** A value with a supporting note beneath it (small, secondary). */
function WithHint({ value, hint }: { value: ReactNode; hint?: string }) {
  return (
    <>
      <Text as="span" style={{ display: "block" }}>
        {value}
      </Text>
      {hint && (
        <Text as="span" size="body-small" style={hintStyle}>
          {hint}
        </Text>
      )}
    </>
  );
}

export function PayrollSettingsDetail({
  versions,
  today,
}: {
  versions: PayrollSettingsVersion[];
  today: string;
}) {
  const [tab, setTab] = useState<Tab>("details");

  const current = activeSettingsVersion(versions, today);
  const history = settingsHistory(versions, today);
  const newestFirst = [...history].reverse();
  const { rows: sorted, sortHead } = useTableSort(newestFirst, {
    effective: { type: "date", value: (r) => r.start },
    cutoff: { type: "number", value: (r) => r.version.cutoff_start_day },
    payday: { type: "number", value: (r) => r.version.payday },
    absence: { type: "text", value: (r) => (r.version.deduct_absence_from_salary ? "On" : "Off") },
    status: { type: "text", value: (r) => (r.active ? "Active" : "Inactive") },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <PageTabs>
        <Tabs
          hasBorder={false}
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          items={[
            { value: "details", label: "Payroll settings details" },
            { value: "history", label: "Changelog" },
          ]}
        />
      </PageTabs>

      {tab === "details" ? (
        <InfoList
          rows={[
            {
              label: "Cutoff start day",
              value: current ? (
                <WithHint
                  value={ordinal(current.cutoff_start_day)}
                  hint={`Each period runs from the ${ordinal(current.cutoff_start_day)} to the ${ordinal(current.cutoff_end_day)} of the next month.`}
                />
              ) : null,
            },
            {
              label: "Payday",
              value: current ? (
                <WithHint
                  value={`${ordinal(current.payday)} of every month`}
                  hint="When salaries are paid out. If a month has fewer days, it falls on the last day."
                />
              ) : null,
            },
            {
              label: "Absence deduction",
              value: current ? (
                <>
                  <WithHint
                    value={current.deduct_absence_from_salary ? "On" : "Off"}
                    hint={
                      current.deduct_absence_from_salary
                        ? "Each absent working day (permit, sick, or no show) is deducted from basic salary. Day offs don't count."
                        : "Absent days are not deducted from basic salary."
                    }
                  />
                  {current.deduct_absence_from_salary && (
                    <div style={{ marginTop: "var(--mp-spacing-2)", maxWidth: "480px" }}>
                      <AbsenceFormula />
                    </div>
                  )}
                </>
              ) : null,
            },
            { label: "Effective date", value: current ? formatDate(current.effective_date) : null },
          ]}
        />
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("effective", "Effective date")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("cutoff", "Cutoff start day")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("payday", "Payday")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("absence", "Absence deduction")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {history.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5}>No settings saved yet.</TableCell>
                </TableRow>
              )}
              {pageRows.map((row) => (
                <TableRow key={row.version.id}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {row.end ? `${formatDate(row.start)} – ${formatDate(row.end)}` : formatDate(row.start)}
                  </TableCell>
                  <TableCell>
                    {ordinal(row.version.cutoff_start_day)}
                  </TableCell>
                  <TableCell>{ordinal(row.version.payday)}</TableCell>
                  <TableCell>{row.version.deduct_absence_from_salary ? "On" : "Off"}</TableCell>
                  <TableCell>
                    {row.active ? (
                      <Badge color={badgeColor("active")}>Active</Badge>
                    ) : (
                      <Badge color={badgeColor("inactive")}>Inactive</Badge>
                    )}
                  </TableCell>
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
