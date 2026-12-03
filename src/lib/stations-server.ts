import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Station } from "@/lib/stations";

/** All stations, by name. */
export async function getStations(): Promise<Station[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("stations").select("id, name, code").order("name");
  return (data ?? []) as Station[];
}
