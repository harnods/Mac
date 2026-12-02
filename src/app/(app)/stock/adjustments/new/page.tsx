import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { AdjustmentForm } from "@/components/stock/adjustment-form";

export const dynamic = "force-dynamic";

export default async function NewStockAdjustmentPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, P.STOCK_ADJUSTMENTS_CREATE)) redirect("/stock/adjustments");

  const supabase = await createClient();

  const { data: items } = await supabase
    .from("items")
    .select("id, name, brand, unit, type, on_hand, purchase_unit, purchase_unit_qty, item_unit_conversions(from_unit, factor, to_unit)")
    .is("deleted_at", null)
    .in("type", ["ingredient", "supply"])
    .order("name");

  return (
    <Page title="New stock adjustment" breadcrumb={[{ label: "Stock adjustments", href: "/stock/adjustments" }]}>
      <AdjustmentForm items={items ?? []} />
    </Page>
  );
}
