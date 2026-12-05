"use client";

import { useState } from "react";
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
  Tag,
  badgeColor,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { componentHistory, activeVersion, FORMULA_BASIS_LABEL } from "@/lib/payroll-component";
import { formatDate, formatRp } from "@/lib/format";
import type { Allowance, PayrollComponentVersion } from "@/lib/supabase/types";

type Tab = "details" | "history";

export function PayrollComponentDetail({
  component,
  versions,
  today,
}: {
  component: Allowance;
  versions: PayrollComponentVersion[];
  today: string;
}) {
  const [tab, setTab] = useState<Tab>("details");

  const current = activeVersion(versions, today);
  const history = componentHistory(versions, today);
  const newestFirst = [...history].reverse();
  const { rows: sorted, sortHead } = useTableSort(newestFirst, {
    effective: { type: "date", value: (r) => r.start },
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
            { value: "details", label: "Payroll component details" },
            { value: "history", label: "Changelog" },
          ]}
        />
      </PageTabs>

      {tab === "details" ? (
        <InfoList
          rows={[
            { label: "Name", value: component.name },
            { label: "Type", value: <Tag>{component.type === "earning" ? "Earning" : "Deduction"}</Tag> },
            // Default is shown here, not as a badge in the page title (owner).
            ...(component.is_default ? [{ label: "Default", value: "Yes" }] : []),
            {
              label: "Formula",
              value: current?.formula_basis
                ? `${formatRp(current.formula_rate ?? 0)} × ${FORMULA_BASIS_LABEL[current.formula_basis]}`
                : "Fixed amount",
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
                <TableHeaderCell>{sortHead("status", "Status")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {history.length === 0 && (
                <TableRow>
                  <TableCell colSpan={2}>No history yet.</TableCell>
                </TableRow>
              )}
              {pageRows.map((row) => (
                <TableRow key={row.version.id}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {row.end ? `${formatDate(row.start)} – ${formatDate(row.end)}` : formatDate(row.start)}
                  </TableCell>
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
