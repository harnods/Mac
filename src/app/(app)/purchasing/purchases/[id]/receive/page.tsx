import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { formatNo } from "@/lib/format";
import { todayJakarta } from "@/lib/reports";
import { ReceiveForm, type ReceiveLine } from "@/components/purchasing/receive-form";

export const dynamic = "force-dynamic";

/** Receive an ordered purchase order: what came in and its cost; the stock goes up. */
export default async function ReceivePurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const detail = `/purchasing/purchases/${id}`;
  if (!can(profile, P.PURCHASING_PURCHASE)) redirect(detail);
  const supabase = await createClient();
  const { data } = await supabase
    .from("purchases")
    .select("id, number, status, note, purchase_items(id, qty_ordered, unit, created_at, item:items(name))")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const po = data as unknown as {
    id: string;
    number: number;
    status: string;
    note: string | null;
    purchase_items: { id: string; qty_ordered: number | null; unit: string; created_at: string; item: { name: string } | null }[];
  };
  if (po.status !== "ordered") redirect(detail);
  const lines: ReceiveLine[] = [...po.purchase_items]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((l) => ({ id: l.id, name: l.item?.name ?? "Deleted item", qty_ordered: l.qty_ordered, unit: l.unit }));

  return (
    <Page
      title={`Receive purchase order ${formatNo(po.number)}`}
      breadcrumb={[
        { label: "Purchase orders", href: "/purchasing/purchases" },
        { label: formatNo(po.number), href: detail },
      ]}
    >
      <ReceiveForm id={po.id} lines={lines} initialNote={po.note ?? ""} today={todayJakarta()} />
    </Page>
  );
}
