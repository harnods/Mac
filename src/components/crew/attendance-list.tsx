import {
  attendanceStatuses,
  workDurationMinutes,
  formatMinutes,
  formatTime,
  type AttendanceGrace,
  type AttendanceStatus,
} from "@/lib/attendance";
import { formatWeekdayDate } from "@/lib/format";
import { Badge, Text, badgeColor } from "@/pixel";
import { CrewEmpty, CrewList, CrewListItem, mutedText } from "@/components/crew/crew-ui";
import type { AttendanceWithRelations } from "@/lib/supabase/types";

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  late: "Late",
  "early-leave": "Early leave",
};

/** Minutes between two "HH:MM[:SS]" times (handles a break crossing midnight). */
function breakDuration(b: { start: string; end: string }): number {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  let d = toMin(b.end) - toMin(b.start);
  if (d < 0) d += 24 * 60;
  return d;
}

const tabular = { fontVariantNumeric: "tabular-nums" } as const;

export function AttendanceList({
  records,
  grace,
}: {
  records: AttendanceWithRelations[];
  grace: AttendanceGrace;
}) {
  if (records.length === 0) {
    return <CrewEmpty title="No attendance" description="Your attendance will appear here." />;
  }
  return (
    <CrewList>
      {records.map((r) => {
        const dayOff = !!r.shifts && !r.shifts.start_time && !r.shifts.end_time;
        const statuses = attendanceStatuses(r, grace);
        const dur = workDurationMinutes(r);
        const breaks = Array.isArray(r.breaks) ? r.breaks : [];
        return (
          <CrewListItem key={r.id}>
            <Text as="p" size="body" weight="semiBold">
              {formatWeekdayDate(r.work_date)}
            </Text>
            <Text
              as="p"
              size="body"
              style={dayOff ? { color: "var(--mp-colors-text-danger)" } : mutedText}
            >
              {r.shifts?.name ?? "—"}
            </Text>
            {r.clock_in && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "var(--mp-spacing-2)",
                }}
              >
                <Text as="span" size="body" style={{ ...mutedText, ...tabular }}>
                  {formatTime(r.clock_in)}
                  {r.clock_out ? ` - ${formatTime(r.clock_out)}` : ""}
                  {dur != null ? ` (${formatMinutes(dur)})` : ""}
                </Text>
                {statuses.map((s) => (
                  <Badge key={s} color={badgeColor(s)}>
                    {STATUS_LABEL[s]}
                  </Badge>
                ))}
              </div>
            )}
            {breaks.length > 0
              ? breaks.map((b, i) => (
                  <Text key={i} as="p" size="body-small" style={{ ...mutedText, ...tabular }}>
                    Break {i + 1}: {formatTime(b.start)} - {formatTime(b.end)} ({formatMinutes(breakDuration(b))})
                  </Text>
                ))
              : r.break_minutes > 0 && (
                  <Text as="p" size="body-small" style={mutedText}>
                    Break {formatMinutes(r.break_minutes)}
                  </Text>
                )}
          </CrewListItem>
        );
      })}
    </CrewList>
  );
}
