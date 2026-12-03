import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Page } from "@/pixel";
import { getStations } from "@/lib/stations-server";
import { OrdersBoard, type Order } from "./orders-board";
import { PipelineTabs } from "./pipeline-tabs";

/** One station's order pipeline, with a tab per station (Settings > Stations). */
export async function OrdersPipelinePage({ station }: { station: string }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const stations = await getStations();
  const current = stations.find((s) => s.code === station);
  if (!current) redirect(`/orders/pipeline/${stations[0]?.code ?? "bar"}`);

  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, customer_name, customer_phone, table_name_snapshot, total, notes, printed_at, created_at, order_items(id, name_snapshot, qty, line_total, note, item:items!item_id(id, name, station, categories(name)))",
    )
    .in("status", ["new", "preparing", "ready"])
    .order("created_at", { ascending: true });

  const orders = (data ?? []) as unknown as Order[];

  return (
    <Page title="Pipeline">
      <PipelineTabs stations={stations.map((s) => ({ code: s.code, name: s.name }))} current={station} />
      <OrdersBoard initialOrders={orders} view={station} />
    </Page>
  );
}
