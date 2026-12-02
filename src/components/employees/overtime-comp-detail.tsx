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
} from "@/pixel";
import { overtimeHistory, activeOvertimeVersion, overtimeCapLabel } from "@/lib/overtime";
import { formatRp, formatDate } from "@/lib/format";
import type { OvertimeCompensation, OvertimeCompensationVersion } from "@/lib/supabase/types";

type Tab = "details" | "history";

export function OvertimeCompDetail({
  compensation,
  versions,
  criteria,
  crew,
  today,
}: {
  compensation: OvertimeCompensation;
  versions: OvertimeCompensationVersion[];
  /** Each criterion's value ("All …" when unused). */
  criteria: { label: string; value: string }[];
  /** Current crew who get this setting (after the most-specific-wins rule). */
  crew: { id: string; name: string }[];
  today: string;
}) {
  const [tab, setTab] = useState<Tab>("details");
  const current = activeOvertimeVersion(versions, today);
  const history = overtimeHistory(versions, today);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <PageTabs>
        <Tabs
          hasBorder={false}
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          items={[
            { value: "details", label: "Overtime compensation details" },
            { value: "history", label: "History" },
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
            <InfoList
              rows={[
                ...criteria,
                {
                  label: "Crew",
                  // Crew a more specific setting covers aren't counted here.
                  value: crew.length ? `${crew.length} crew: ${crew.map((c) => c.name).join(", ")}` : "No crew right now",
                },
              ]}
            />
          </DetailSection>
        </DetailBody>
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Effective date</TableHeaderCell>
              <TableHeaderCell align="right">Amount</TableHeaderCell>
              <TableHeaderCell>Max overtime</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {history.length === 0 && (
              <TableRow>
                <TableCell colSpan={4}>No history yet.</TableCell>
              </TableRow>
            )}
            {[...history].reverse().map((row) => (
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
      )}
    </div>
  );
}
