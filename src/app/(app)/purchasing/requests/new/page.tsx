import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Page } from "@/pixel";
import { PurchaseRequestForm } from "@/components/purchasing/purchase-request-form";

export const dynamic = "force-dynamic";

export default async function NewPurchaseRequestPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const { data } = await supabase
    .from("items")
    .select("id, name, unit, on_hand, reserved, type, purchase_unit, item_unit_conversions(from_unit, factor, to_unit)")
    .in("type", ["ingredient", "supply"])
    .is("deleted_at", null)
    .order("type")
    .order("name");

  return (
    <Page
      title="New purchase request"
      breadcrumb={[{ label: "Purchase requests", href: "/purchasing/requests" }]}
    >
      <PurchaseRequestForm items={data ?? []} />
    </Page>
  );
}
