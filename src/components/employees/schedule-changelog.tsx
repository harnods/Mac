"use client";

import { Accordion, Text } from "@/pixel";
import { formatDateTime, formatWeekdayDate, updaterName } from "@/lib/format";
import type { ScheduleLog } from "@/app/actions/schedule";

const secondary = { color: "var(--mp-colors-text-secondary)" };

/** Manual per-day schedule edits, newest first, folded under one Accordion item. */
export function ScheduleChangelog({ logs }: { logs: ScheduleLog[] }) {
  return (
    <Accordion
      headingLevel={2}
      items={[
        {
          value: "changelog",
          title: `Change log (${logs.length})`,
          content:
            logs.length === 0 ? (
              <Text style={secondary}>No manual schedule edits yet.</Text>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
                {logs.map((l) => (
                  <div key={l.id}>
                    <Text as="span" style={{ display: "block" }}>
                      {l.employeeName ?? "Crew"} <span style={secondary}>· {formatWeekdayDate(l.work_date)}</span>
                    </Text>
                    <Text as="span" style={{ display: "block" }}>
                      <span style={secondary}>{l.from_shift ?? "None"} →</span> {l.to_shift ?? "None"}
                    </Text>
                    <Text as="span" size="body-small" style={{ display: "block", ...secondary }}>
                      by {updaterName(l.actor)} · {formatDateTime(l.created_at)}
                    </Text>
                  </div>
                ))}
              </div>
            ),
        },
      ]}
    />
  );
}
