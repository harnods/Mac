import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getMyProfile } from "@/app/actions/crew-self";
import { formatDate } from "@/lib/format";
import { CrewLogoutButton } from "@/components/crew/crew-logout-button";
import { TelegramLinkButton } from "@/components/telegram/telegram-link-button";
import { createClient } from "@/lib/supabase/server";
import { can, P } from "@/lib/permissions";
import { Button, ButtonGroup, DetailSection, InfoList, Text, TextLink } from "@/pixel";
import { CrewEmpty, CrewPage, CrewPageTitle, mutedText } from "@/components/crew/crew-ui";

export const dynamic = "force-dynamic";

function cap(s: string | null) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : null;
}

export default async function MeProfilePage() {
  const profile = await getCurrentProfile();
  if (profile?.must_change_password) redirect("/me/change-password");

  const p = await getMyProfile();
  if (!p) {
    return <CrewEmpty title="No crew profile" description="This account isn't linked to a crew profile." />;
  }

  const waDigits = p.phone?.replace(/\D/g, "");

  // Telegram purchasing bot — only for people who can create purchase requests.
  const canUseBot = can(profile, P.PURCHASING_REQUEST);
  let telegramLabel: string | null = null;
  if (canUseBot && profile) {
    const supabase = await createClient();
    const { data: tgAcct } = await supabase
      .from("telegram_accounts")
      .select("telegram_username, telegram_name")
      .eq("profile_id", profile.id)
      .maybeSingle();
    if (tgAcct) telegramLabel = tgAcct.telegram_username ? `@${tgAcct.telegram_username}` : (tgAcct.telegram_name ?? "Telegram");
  }

  return (
    <CrewPage gap="var(--mp-spacing-8)">
      <CrewPageTitle>Profile</CrewPageTitle>

      <DetailSection title="Employee info">
        <InfoList
          rows={[
            { label: "Name", value: p.name },
            { label: "Email", value: p.email },
            {
              label: "WhatsApp",
              value: p.phone ? (
                <TextLink href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">
                  {p.phone}
                </TextLink>
              ) : null,
            },
            { label: "Birthdate", value: p.birthdate ? formatDate(p.birthdate) : null },
            { label: "NIK", value: p.nik },
            { label: "Gender", value: cap(p.gender) },
            { label: "Address", value: p.address },
          ]}
        />
      </DetailSection>

      {canUseBot && (
        <DetailSection title="Telegram">
          <Text as="p" size="body" style={mutedText}>
            Hubungkan Telegram supaya bisa membuat purchase request di grup Telegram Purchase Requests.
          </Text>
          <div>
            <TelegramLinkButton linkedAs={telegramLabel} />
          </div>
        </DetailSection>
      )}

      <DetailSection title="Employment info">
        <InfoList
          rows={[
            { label: "Department", value: p.department },
            { label: "Job position", value: p.job_position },
            { label: "Job level", value: p.job_level },
            { label: "Employment type", value: p.employment_status },
            { label: "Join date", value: p.join_date ? formatDate(p.join_date) : null },
            { label: "Termination date", value: p.termination_date ? formatDate(p.termination_date) : null, hidden: !p.termination_date },
            { label: "Last day", value: p.last_day ? formatDate(p.last_day) : null, hidden: !p.last_day },
          ]}
        />
      </DetailSection>

      <DetailSection title="Bank info">
        <InfoList
          rows={[
            { label: "Bank name", value: p.bank_name },
            { label: "Account number", value: p.bank_account_no },
            { label: "Account holder", value: p.account_holder_name },
          ]}
        />
      </DetailSection>

      <DetailSection title="Security">
        <div>
          <Button variant="secondary" href="/me/change-password">
            Change password
          </Button>
        </div>
      </DetailSection>

      <ButtonGroup footer>
        <CrewLogoutButton />
      </ButtonGroup>
    </CrewPage>
  );
}
