import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Where the signed-in user's tenant keeps its files: every upload path starts
 * with the tenant id (storage RLS enforces it once there is more than one
 * tenant). For browser uploads; server code uses tenantPath() in ./tenant.
 */
export async function tenantUploadPath(supabase: SupabaseClient, path: string): Promise<string> {
  const { data, error } = await supabase.rpc("current_tenant_id");
  if (error || !data) throw new Error("Could not work out where to store the file");
  return `${data as string}/${path.replace(/^\/+/, "")}`;
}
