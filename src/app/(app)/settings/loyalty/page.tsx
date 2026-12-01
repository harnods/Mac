import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getLoyaltySettings } from "@/app/actions/loyalty";
import { Page } from "@/pixel";
import { LoyaltySettingsForm } from "@/components/settings/loyalty-settings-form";

export const dynamic = "force-dynamic";

export default async function LoyaltySettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/settings");

  const { rpPerPoint } = await getLoyaltySettings();

  return (
    <Page title="Loyalty points">
      <LoyaltySettingsForm rpPerPoint={rpPerPoint} />
    </Page>
  );
}
