import "server-only";
import { cache } from "react";
import { getRealProfile } from "@/lib/auth";
import { rawServiceClient } from "@/lib/supabase/tenant";

/**
 * Whether the signed-in user operates the whole installation (a row in
 * platform_admins, added by hand in SQL). Platform admins see every tenant;
 * the check always uses the real profile, never a "view as" preview.
 */
export const isPlatformAdmin = cache(async (): Promise<boolean> => {
  const profile = await getRealProfile();
  if (!profile || profile.revoked_at) return false;
  const { data } = await rawServiceClient()
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", profile.id)
    .maybeSingle();
  return !!data;
});
