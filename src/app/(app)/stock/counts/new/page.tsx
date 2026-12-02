import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { CountForm } from "@/components/stock/count-form";
import { getStockCountOptions } from "@/app/actions/stock";

export const dynamic = "force-dynamic";

export default async function NewStockCountPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, P.STOCK_COUNTS_CREATE)) redirect("/stock/counts");

  const options = await getStockCountOptions();
  if (!options.ok) redirect("/stock/counts");

  return (
    <Page title="New cycle count" breadcrumb={[{ label: "Stock counts", href: "/stock/counts" }]}>
      <CountForm items={options.items} categories={options.categories} />
    </Page>
  );
}
