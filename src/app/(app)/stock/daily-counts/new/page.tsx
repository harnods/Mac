import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { DailyCountForm } from "@/components/stock/daily-count-form";
import { getDailyCountOptions, getDailyCountTemplates } from "@/app/actions/daily-stock";

export const dynamic = "force-dynamic";

export default async function NewDailyStockCountPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, P.DAILY_STOCK_COUNTS_CREATE)) redirect("/stock/daily-counts");

  const [options, templates] = await Promise.all([getDailyCountOptions(), getDailyCountTemplates()]);
  if (!options.ok) redirect("/stock/daily-counts");

  return (
    <Page title="New daily stock count" breadcrumb={[{ label: "Daily stock count", href: "/stock/daily-counts" }]}>
      <DailyCountForm
        items={options.items}
        categories={options.categories}
        templates={templates}
        canManageTemplates={can(profile, P.DAILY_STOCK_COUNTS_EDIT)}
      />
    </Page>
  );
}
