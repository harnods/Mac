"use client";

import { useState } from "react";
import {
  Badge,
  DetailBody,
  DetailSection,
  InfoList,
  PageTabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  badgeColor,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { overtimeHistory, activeOvertimeVersion, overtimeCapLabel } from "@/lib/overtime";
import { formatRp, formatDate } from "@/lib/format";
import type { OvertimeCompensation, OvertimeCompensationVersion } from "@/lib/supabase/types";

type Tab = "details" | "history";

export function OvertimeCompDetail({
  compensation,
  versions,
  criteria,
  today,
}: {
  compensation: OvertimeCompensation;
  versions: OvertimeCompensationVersion[];
  /** Each criterion's value ("All …" when unused). */
  criteria: { label: string; value: string }[];
  today: string;
}) {
  const [tab, setTab] = useState<Tab>("details");
  const current = activeOvertimeVersion(versions, today);
  const history = overtimeHistory(versions, today);
  const newestFirst = [...history].reverse();
  const { rows: sorted, sortHead } = useTableSort(newestFirst, {
    effective: { type: "date", value: (r) => r.start },
    amount: { type: "number", value: (r) => r.version.amount_per_hour },
    // Hours per day when capped; no cap sorts last.
    maxOvertime: { type: "number", value: (r) => (r.version.cap_hours ? r.version.max_hours_per_day : null) },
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
            { value: "details", label: "Overtime compensation details" },
            { value: "history", label: "Changelog" },
          ]}
        />
      </PageTabs>

      {tab === "details" ? (
        <DetailBody>
          <DetailSection title="Compensation">
            <InfoList
              rows={[
                { label: "Name", value: compensation.name },
                { label: "Amount", value: current ? `${formatRp(current.amount_per_hour)} /hour` : null },
                { label: "Max overtime", value: current ? overtimeCapLabel(current) : null },
                { label: "Effective date", value: current ? formatDate(current.effective_date) : null },
              ]}
            />
          </DetailSection>
          <DetailSection title="Applies to">
            <InfoList rows={criteria} />
          </DetailSection>
        </DetailBody>
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("effective", "Effective date")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("amount", "Amount")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("maxOvertime", "Max overtime")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {history.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4}>No history yet.</TableCell>
                </TableRow>
              )}
              {pageRows.map((row) => (
                <TableRow key={row.version.id}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {row.end ? `${formatDate(row.start)} – ${formatDate(row.end)}` : formatDate(row.start)}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {formatRp(row.version.amount_per_hour)} /hour
                  </TableCell>
                  <TableCell>{overtimeCapLabel(row.version)}</TableCell>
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
