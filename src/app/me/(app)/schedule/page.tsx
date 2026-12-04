import { Suspense, type CSSProperties, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getMySchedule, getAllSchedule } from "@/app/actions/crew-self";
import { AttendanceDateBar } from "@/components/employees/attendance-date-bar";
import { Tag, Text } from "@/pixel";
import { CrewEmpty, CrewList, CrewListItem, CrewPage, CrewPageTitle, mutedText } from "@/components/crew/crew-ui";
import { CrewTabs } from "@/components/crew/crew-tabs";
import { scheduleTabs } from "@/components/crew/crew-ui";
import { hasModule } from "@/lib/modules";

export const dynamic = "force-dynamic";

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];


const row: CSSProperties = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--mp-spacing-3)",
  padding: "var(--mp-spacing-3)",
};
const tabular: CSSProperties = { fontVariantNumeric: "tabular-nums" };

function pad(n: number) { return String(n).padStart(2, "0"); }
function toISO(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

export default async function MeSchedulePage({ searchParams }: { searchParams: Promise<{ tab?: string; date?: string }> }) {
  const profile = await getCurrentProfile();
  if (profile?.must_change_password) redirect("/me/change-password");

  const TABS = scheduleTabs(hasModule(profile?.modules, "time_off"));
  const { tab, date } = await searchParams;
  const isAll = tab === "all";

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const [ty, tm, td] = today.split("-").map(Number);

  return (
    <CrewPage>
      <CrewPageTitle>Schedule</CrewPageTitle>

      <CrewTabs items={TABS} value={isAll ? TABS[1].href : TABS[0].href} />

      {isAll ? (
        <AllSchedule today={today} date={date} />
      ) : (
        <MySchedule today={today} ty={ty} tm={tm} td={td} />
      )}
    </CrewPage>
  );
}

/** A shift's name over its hours, right-aligned; a day off shows only its name. */
function ShiftCell({
  shift,
  fallback,
}: {
  shift: { name: string; start_time: string | null; end_time: string | null } | null | undefined;
  fallback: ReactNode;
}) {
  const working = !!shift?.start_time && !!shift?.end_time;
  return (
    <div style={{ textAlign: "right" }}>
      {working ? (
        <>
          <Text as="p" size="body" weight="semiBold">
            {shift!.name}
          </Text>
          <Text as="p" size="body-small" style={{ ...mutedText, ...tabular }}>
            {shift!.start_time!.slice(0, 5)}–{shift!.end_time!.slice(0, 5)}
          </Text>
        </>
      ) : (
        <Text as="p" size="body" style={mutedText}>
          {shift?.name ?? fallback}
        </Text>
      )}
    </div>
  );
}

async function MySchedule({ today, ty, tm, td }: { today: string; ty: number; tm: number; td: number }) {
  const end = new Date(ty, tm - 1, td + 20); // ~3 weeks ahead
  const rows = await getMySchedule(today, toISO(end));
  const byDate = new Map(rows.map((r) => [r.work_date, r.shift]));

  const days: { iso: string; d: Date }[] = [];
  for (let i = 0; i <= 20; i++) {
    const d = new Date(ty, tm - 1, td + i);
    days.push({ iso: toISO(d), d });
  }

  return (
    <CrewList>
      {days.map(({ iso, d }) => {
        const shift = byDate.get(iso);
        const isToday = iso === today;
        return (
          <CrewListItem
            key={iso}
            style={{
              ...row,
              background: isToday ? "var(--mp-colors-background-neutral-subtle)" : undefined,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
              <Text as="span" size="body" style={{ ...mutedText, width: "var(--mp-sizes-10)" }}>
                {WD[d.getDay()]}
              </Text>
              <Text as="span" size="body" weight="semiBold" style={tabular}>
                {d.getDate()} {MONTH[d.getMonth()]}
              </Text>
              {isToday && <Tag size="sm">Today</Tag>}
            </div>
            <ShiftCell shift={shift} fallback="—" />
          </CrewListItem>
        );
      })}
    </CrewList>
  );
}

async function AllSchedule({ today, date }: { today: string; date?: string }) {
  const selected = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today;
  const crew = await getAllSchedule(selected);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
      <Suspense fallback={null}>
        <AttendanceDateBar selectedDate={selected} today={today} />
      </Suspense>

      {crew.length === 0 ? (
        <CrewEmpty title="No crew scheduled" description="No crew is scheduled for this date." />
      ) : (
        <CrewList>
          {crew.map((c) => (
            <CrewListItem key={c.employee_id} style={row}>
              <Text as="span" size="body" weight="semiBold">
                {c.name}
              </Text>
              <ShiftCell shift={c.shift} fallback="Off" />
            </CrewListItem>
          ))}
        </CrewList>
      )}
    </div>
  );
}
