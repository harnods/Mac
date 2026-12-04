"use client";

import { useState } from "react";
import {
  Autocomplete,
  Badge,
  EmptyState,
  FilterBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  badgeColor,
  useLocalPagedRows,
} from "@/pixel";
import { Stat } from "@/components/shared/stat";
import {
  TIME_OFF_STATUS_LABEL,
  allowanceLabel,
  balanceFor,
  balanceMovements,
  dayCount,
  eligibleFrom,
  formatDays,
  policyApplies,
  type CrewFacts,
} from "@/lib/time-off";
import { formatDate } from "@/lib/format";
import { timeOffDates } from "@/components/employees/time-off-manager";
import type { TimeOffAdjustment, TimeOffPolicy, TimeOffStatus } from "@/lib/supabase/types";

export type CrewTimeOffRow = {
  id: string;
  policy_id: string;
  start_date: string;
  end_date: string;
  days: number;
  half_day: boolean;
  reason: string | null;
  status: TimeOffStatus;
};

type View = "requests" | "movement";

/** "+12" / "-2": a change to a balance, signed. */
const signed = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "-" : ""}${formatDays(Math.abs(n))}`;

/** The crew detail's Time off tab: this year's balance per policy, then the crew's requests or how a balance moved. */
export function CrewTimeOffPanel({
  timeOff,
  adjustments = [],
  policies,
  crew,
  today,
}: {
  timeOff: CrewTimeOffRow[];
  /** This crew's manual balance adjustments. */
  adjustments?: TimeOffAdjustment[];
  policies: TimeOffPolicy[];
  crew: CrewFacts;
  /** The Jakarta date, YYYY-MM-DD. */
  today: string;
}) {
  const year = Number(today.slice(0, 4));
  const [view, setView] = useState<View>("requests");
  const { pageRows, pagination } = useLocalPagedRows(timeOff);
  const policyName = new Map(policies.map((p) => [p.id, p.name]));

  // Policies this crew can take, plus any they have already used.
  const balances = policies
    .filter((p) => policyApplies(p, crew))
    .map((p) => ({
      policy: p,
      balance: balanceFor(
        p,
        crew,
        timeOff.filter((r) => r.policy_id === p.id),
        year,
        today,
        adjustments.filter((a) => a.policy_id === p.id),
      ),
      from: eligibleFrom(p, crew),
    }))
    .filter(
      (b) => b.policy.active || b.balance.used > 0 || b.balance.pending > 0,
    )
    .sort(
      (a, b) =>
        Number(b.policy.is_default) - Number(a.policy.is_default) ||
        a.policy.name.localeCompare(b.policy.name),
    );

  // Balance movement: one policy with a balance, one year at a time.
  const withBalance = balances
    .filter((b) => b.balance.remaining !== null)
    .map((b) => b.policy);
  const [movementPolicyId, setMovementPolicyId] = useState<string | null>(null);
  const [movementYear, setMovementYear] = useState<string | null>(null);
  const movementPolicy =
    withBalance.find((p) => p.id === movementPolicyId) ?? withBalance[0];
  const shownYear = Number(movementYear) || year;
  // Whether carried days have lapsed: judged today, or at the end of a past year.
  const asOf =
    shownYear === year
      ? today
      : shownYear < year
        ? `${shownYear}-12-31`
        : `${shownYear}-01-01`;
  const movements = movementPolicy
    ? balanceMovements(
        movementPolicy,
        crew,
        timeOff.filter((r) => r.policy_id === movementPolicy.id),
        shownYear,
        asOf,
        adjustments.filter((a) => a.policy_id === movementPolicy.id),
      ).reverse()
    : [];
  const movementRows = useLocalPagedRows(movements);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-6)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "var(--mp-spacing-8)",
        }}
      >
        {balances.map(({ policy, balance, from }) => (
          <Stat
            key={policy.id}
            label={`${policy.name} ${year}`}
            value={
              balance.remaining === null
                ? `${dayCount(balance.used)} taken`
                : `${dayCount(Math.max(0, balance.remaining))} left`
            }
            caption={
              from && from > `${year}-12-31`
                ? `Available from ${formatDate(from)}`
                : [
                    allowanceLabel(policy),
                    balance.carried
                      ? `${formatDays(balance.carried)} carried over`
                      : null,
                    balance.adjusted ? `${balance.adjusted > 0 ? "+" : "-"}${formatDays(Math.abs(balance.adjusted))} adjusted` : null,
                    balance.remaining !== null && balance.used
                      ? `${formatDays(balance.used)} taken`
                      : null,
                    balance.pending
                      ? `${formatDays(balance.pending)} pending`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
            }
          />
        ))}
      </div>

      <Tabs
        items={[
          { value: "requests", label: "Requests" },
          { value: "movement", label: "Balance movement" },
        ]}
        value={view}
        onChange={(v) => setView(v as View)}
      />

      {view === "movement" ? (
        !movementPolicy ? (
          <EmptyState
            inline
            title="No balance"
            description="This crew has no time off policy with a balance."
          />
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--mp-spacing-5)",
            }}
          >
            <FilterBar
              left={
                <>
                  <Autocomplete
                    placeholder="Policy"
                    value={movementPolicy.id}
                    onChange={(v) => setMovementPolicyId(v)}
                    isSearchable={false}
                    options={withBalance.map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                  />
                  <Autocomplete
                    placeholder={String(year)}
                    value={movementYear}
                    onChange={setMovementYear}
                    isSearchable={false}
                    isClearable
                    options={[year - 1, year + 1].map((y) => ({
                      value: String(y),
                      label: String(y),
                    }))}
                  />
                </>
              }
            />
            {movements.length === 0 ? (
              <EmptyState
                inline
                title="No balance movement"
                description={`Nothing moved on ${movementPolicy.name} in ${shownYear}.`}
              />
            ) : (
              <div>
                <Table packed>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Date</TableHeaderCell>
                      <TableHeaderCell>Description</TableHeaderCell>
                      <TableHeaderCell align="right">Change</TableHeaderCell>
                      <TableHeaderCell align="right">Balance</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {movementRows.pageRows.map((m, i) => (
                      <TableRow key={`${m.date}|${m.kind}|${i}`}>
                        <TableCell className="pxl-datatable__td--nowrap">
                          {formatDate(m.date)}
                        </TableCell>
                        <TableCell className="pxl-datatable__td--nowrap">
                          {m.label}
                        </TableCell>
                        <TableCell align="right">{signed(m.change)}</TableCell>
                        <TableCell align="right">
                          {formatDays(m.balance)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {movementRows.pagination}
              </div>
            )}
          </div>
        )
      ) : timeOff.length === 0 ? (
        <EmptyState
          inline
          title="No time off"
          description="Time off will appear here."
        />
      ) : (
        <div>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Policy</TableHeaderCell>
                <TableHeaderCell>Dates</TableHeaderCell>
                <TableHeaderCell align="right">Days</TableHeaderCell>
                <TableHeaderCell>Reason</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {policyName.get(r.policy_id) ?? "—"}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {timeOffDates(r.start_date, r.end_date, r.half_day)}
                  </TableCell>
                  <TableCell align="right">{formatDays(r.days)}</TableCell>
                  <TableCell>{r.reason || "—"}</TableCell>
                  <TableCell>
                    <Badge color={badgeColor(r.status)}>
                      {TIME_OFF_STATUS_LABEL[r.status]}
                    </Badge>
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
