import "server-only";
import { createClient } from "@/lib/supabase/server";
import { updaterName } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";
import type { ItemLogRow } from "@/components/inventory/product-detail-tabs";

/**
 * An item's changelog (item_logs, written by a trigger for every item type)
 * and the names its changes refer to: categories and stations by id, stations
 * by code.
 */
export async function loadItemChangelog(itemId: string): Promise<{ logs: ItemLogRow[]; names: Record<string, string> }> {
  const supabase = await createClient();
  const [{ data: logData }, { data: cats }, { data: stations }] = await Promise.all([
    supabase
      .from("item_logs")
      .select("id, action, changes, created_at, actor:profiles!actor_id(full_name,email)")
      .eq("item_id", itemId)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("categories").select("id,name"),
    supabase.from("stations").select("id,name,code"),
  ]);
  const logs = ((logData ?? []) as unknown as {
    id: string; action: ItemLogRow["action"]; changes: ItemLogRow["changes"]; created_at: string; actor: Updater | null;
  }[]).map((l) => ({ id: l.id, action: l.action, changes: l.changes ?? {}, actorName: l.actor ? updaterName(l.actor) : null, createdAt: l.created_at }));
  const names: Record<string, string> = Object.fromEntries([
    ...((cats ?? []) as { id: string; name: string }[]).map((r) => [r.id, r.name]),
    ...((stations ?? []) as { id: string; name: string; code: string }[]).flatMap((r) => [[r.id, r.name], [r.code, r.name]]),
  ]);
  return { logs, names };
}
