import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getMyContext, getMyAttendance } from "@/app/actions/crew-self";
import { getAttendanceSettings } from "@/app/actions/attendance";
import { Button, Text } from "@/pixel";
import { ClockCard } from "@/components/crew/clock-card";
import { AttendanceList } from "@/components/crew/attendance-list";
import { CrewEmpty, CrewPage } from "@/components/crew/crew-ui";

export const dynamic = "force-dynamic";

export default async function MeAttendancePage() {
  const profile = await getCurrentProfile();
  if (profile?.must_change_password) redirect("/me/change-password");

  const context = await getMyContext();
  if (!context?.employee) {
    return (
      <CrewEmpty
        title="No crew profile"
        description="This account isn't linked to a crew profile. Ask an admin to set it up."
      />
    );
  }

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const [ty, tm, tdd] = today.split("-").map(Number);
  const startD = new Date(ty, tm - 1, tdd - 59);
  const p = (n: number) => String(n).padStart(2, "0");
  const start = `${startD.getFullYear()}-${p(startD.getMonth() + 1)}-${p(startD.getDate())}`;

  const [records, settings] = await Promise.all([getMyAttendance(start, today), getAttendanceSettings()]);
  const grace = {
    lateGraceMinutes: settings?.late_grace_minutes ?? 0,
    lateToleranceDirection: settings?.late_tolerance_direction ?? ("after" as const),
    earlyLeaveGraceMinutes: settings?.early_leave_grace_minutes ?? 0,
  };

  return (
    <CrewPage gap="var(--mp-spacing-6)">
      <ClockCard context={context} />
      <section>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--mp-spacing-3)",
            marginBottom: "var(--mp-spacing-3)",
          }}
        >
          <Text as="h2" size="h3" weight="semiBold">
            History
          </Text>
          <Button variant="textLink" href="/me/attendance">
            View all
          </Button>
        </div>
        <AttendanceList records={records} grace={grace} />
      </section>
    </CrewPage>
  );
}
