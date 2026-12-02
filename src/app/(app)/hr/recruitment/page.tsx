import { Page } from "@/pixel";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { getPositions } from "@/app/actions/recruitment";
import { hireBaseUrl } from "@/lib/recruitment";
import { RecruitmentBrowser } from "@/components/recruitment/recruitment-browser";

export const dynamic = "force-dynamic";

export default async function RecruitmentPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  // Add without View: candidates apply through the public link, so there is nothing to add here.
  if (!perms.view) {
    return (
      <Page title="Recruitment">
        <NoViewState />
      </Page>
    );
  }
  const positions = await getPositions();
  return (
    <Page title="Recruitment">
      <RecruitmentBrowser positions={positions} hireBase={hireBaseUrl()} canEdit={perms.edit} />
    </Page>
  );
}
