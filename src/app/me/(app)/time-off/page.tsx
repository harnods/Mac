import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getMyTimeOff } from "@/app/actions/crew-self";
import { CrewEmpty, CrewPage, CrewPageTitle } from "@/components/crew/crew-ui";
import { CrewTabs } from "@/components/crew/crew-tabs";
import { scheduleTabs } from "@/components/crew/crew-ui";
import { hasModule } from "@/lib/modules";
import { TimeOffView } from "@/components/crew/time-off-view";

export const dynamic = "force-dynamic";

export default async function MeTimeOffPage() {
  const profile = await getCurrentProfile();
  if (profile?.must_change_password) redirect("/me/change-password");
  if (!hasModule(profile?.modules, "time_off")) notFound();

  const data = await getMyTimeOff();

  return (
    <CrewPage>
      <CrewPageTitle>Schedule</CrewPageTitle>
      <CrewTabs items={scheduleTabs(true)} value="/me/time-off" />
      {data ? (
        <TimeOffView data={data} />
      ) : (
        <CrewEmpty title="No crew profile" description="This account isn't linked to a crew profile. Ask an admin to set it up." />
      )}
    </CrewPage>
  );
}
