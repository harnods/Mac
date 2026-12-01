import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { PurchaseRequestForm } from "@/components/purchasing/purchase-request-form";

export const dynamic = "force-dynamic";

export default async function EditPurchaseRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();

  const [{ data: req }, { data: itemsData }] = await Promise.all([
    supabase
      .from("purchase_requests")
      .select("id, status, note, created_by, purchase_request_items(item_id, qty, unit)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("items")
      .select("id, name, unit, on_hand, reserved, type, purchase_unit, item_unit_conversions(from_unit, factor, to_unit)")
      .in("type", ["ingredient", "supply"])
      .is("deleted_at", null)
      .order("type")
      .order("name"),
  ]);

  if (!req) notFound();
  if (req.status !== "draft") redirect(`/purchasing/requests/${id}`);
  if (req.created_by !== profile.id && !can(profile, P.PURCHASING_APPROVE))
    redirect(`/purchasing/requests/${id}`);

  const initialRows = (req.purchase_request_items ?? []).map((ri: { item_id: string; qty: number; unit: string }) => ({
    item_id: ri.item_id,
    qty: String(ri.qty),
    unit: ri.unit,
  }));

  return (
    <Page
      title="Edit purchase request"
      breadcrumb={[{ label: "Purchase requests", href: "/purchasing/requests" }]}
    >
      <PurchaseRequestForm
        items={itemsData ?? []}
        requestId={id}
        initialNote={req.note ?? ""}
        initialRows={initialRows}
      />
    </Page>
  );
}
