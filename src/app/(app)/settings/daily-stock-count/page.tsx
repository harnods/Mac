import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Page } from "@/pixel";
import { getDailyCountFormulas } from "@/app/actions/daily-count-formula";
import { formulaOn } from "@/lib/daily-count";
import {
  DailyCountFormulaSettings,
  EditDailyCountFormulaButton,
} from "@/components/stock/daily-count-formula-settings";

export const dynamic = "force-dynamic";

/** Settings > Daily count formula: the expected-closing formula, versioned by effective date. */
export default async function DailyCountFormulaPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "daily_stock_counts");
  if (!perms.view) {
    return (
      <Page title="Daily count formula">
        <NoViewState />
      </Page>
    );
  }
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const formulas = await getDailyCountFormulas();
  const current = formulaOn(formulas, today);

  return (
    <Page
      title="Daily count formula"
      actions={perms.edit ? <EditDailyCountFormulaButton current={current} today={today} /> : undefined}
    >
      <DailyCountFormulaSettings formulas={formulas} today={today} canEdit={perms.edit} />
    </Page>
  );
}
