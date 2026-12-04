import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getMyOvertime, type MyOvertime } from "@/app/actions/crew-self";
import { formatWeekdayDate } from "@/lib/format";
import { formatMinutes, formatTime } from "@/lib/attendance";
import { Badge, Text, badgeColor } from "@/pixel";
import { CrewEmpty, CrewList, CrewListItem, CrewPage, CrewPageTitle, mutedText } from "@/components/crew/crew-ui";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<MyOvertime["status"], string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export default async function MeOvertimePage() {
  const profile = await getCurrentProfile();
  if (profile?.must_change_password) redirect("/me/change-password");

  const rows = await getMyOvertime();

  return (
    <CrewPage>
      <CrewPageTitle>Overtime</CrewPageTitle>
      {rows.length === 0 ? (
        <CrewEmpty title="No overtime" description="Your overtime will appear here." />
      ) : (
        <CrewList>
          {rows.map((r) => (
            <CrewListItem key={r.id}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "var(--mp-spacing-2)",
                }}
              >
                <Text as="p" size="body" weight="semiBold">
                  {formatWeekdayDate(r.work_date)}
                </Text>
                <Badge color={badgeColor(r.status)}>{STATUS_LABEL[r.status]}</Badge>
              </div>
              <Text as="p" size="body" style={{ ...mutedText, fontVariantNumeric: "tabular-nums" }}>
                {r.clock_in ? `${formatTime(r.clock_in)}–${r.clock_out ? formatTime(r.clock_out) : "…"}` : ""}
                {r.hours ? ` · ${formatMinutes(Math.round(r.hours * 60))}` : ""}
              </Text>
              {(r.reason_in || r.reason) && (
                <Text as="p" size="body" style={mutedText}>
                  In: {r.reason_in || r.reason}
                </Text>
              )}
              {r.reason_out && (
                <Text as="p" size="body" style={mutedText}>
                  Out: {r.reason_out}
                </Text>
              )}
            </CrewListItem>
          ))}
        </CrewList>
      )}
    </CrewPage>
  );
}
