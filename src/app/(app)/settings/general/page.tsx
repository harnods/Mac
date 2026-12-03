import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getBusinessSettings } from "@/app/actions/business-settings";
import { Page } from "@/pixel";
import { GeneralSettingsForm } from "@/components/settings/general-settings-form";

export const dynamic = "force-dynamic";

export default async function GeneralSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/settings");

  const settings = await getBusinessSettings();

  return (
    <Page title="General">
      <GeneralSettingsForm settings={settings} />
    </Page>
  );
}
