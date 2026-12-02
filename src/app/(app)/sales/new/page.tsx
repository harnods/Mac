import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { SalesForm } from "@/components/sales/sales-form";

export const dynamic = "force-dynamic";

export default async function NewSalesEntryPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, P.SALES_CREATE)) redirect("/sales");

  const supabase = await createClient();

  const { data } = await supabase
    .from("items")
    .select("id, name, unit, sell_price")
    .eq("type", "product")
    .is("deleted_at", null)
    .neq("status", "archived")
    .order("name");

  const products = (data ?? []) as { id: string; name: string; unit: string; sell_price: number | null }[];

  const { data: pmData } = await supabase.from("payment_methods").select("name").order("name");
  const paymentMethods = (pmData ?? []).map((m: { name: string }) => m.name);

  return (
    <Page title="New sales entry" breadcrumb={[{ label: "Sales", href: "/sales" }]}>
      <SalesForm products={products} paymentMethods={paymentMethods} />
    </Page>
  );
}
