import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { OpsResult } from "./stock-adjustment";

/*
 * Fill counted quantities into an existing daily stock count — the bot's
 * "hitung almond 2 kg". Only `counted_qty` is written, so other columns
 * (received, waste, R&D, notes) entered in the web app are left untouched.
 * A pending count is started first, mirroring startDailyStockCount.
 * Finishing the count (stock adjustment) stays in the web app.
 */

export type CountedEntry = { item_id: string; counted_qty: number };

export async function setDailyCountedQty(
  supabase: SupabaseClient,
  profileId: string,
  countId: string,
  entries: CountedEntry[],
): Promise<OpsResult> {
  const { data: count } = await supabase
    .from("daily_stock_counts")
    .select("id, status")
    .eq("id", countId)
    .maybeSingle();
  if (!count) return { ok: false, error: "Daily stock count not found" };
  if (count.status === "completed") return { ok: false, error: "Hitungan harian ini sudah selesai (completed)" };

  if (count.status !== "counting") {
    const { error } = await supabase
      .from("daily_stock_counts")
      .update({ status: "counting", started_at: new Date().toISOString(), started_by: profileId })
      .eq("id", countId);
    if (error) return { ok: false, error: error.message };
  }

  for (const e of entries) {
    if (!Number.isFinite(e.counted_qty) || e.counted_qty < 0) return { ok: false, error: "Jumlah hitung tidak valid" };
    const { data, error } = await supabase
      .from("daily_stock_count_items")
      .update({ counted_qty: e.counted_qty })
      .eq("count_id", countId)
      .eq("item_id", e.item_id)
      .select("id");
    if (error) return { ok: false, error: error.message };
    if (!data || data.length === 0) return { ok: false, error: "Item tidak ada di hitungan harian ini" };
  }
  return { ok: true, id: countId };
}
