"server only";

import { cache } from "react";
import { cookies } from "next/headers";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/supabase/types";
import { ALL_PERMISSION_KEYS, isSuperRole } from "@/lib/permissions";
import { crewHasLeft, type CrewTenure } from "@/lib/crew-access";

export type ProfileWithPermissions = Profile & {
  permissions: string[];
  /** The user is a crew who has left (resigned / inactive): no app access any more. */
  crewLeft?: boolean;
  /** Non-null when a Super admin is previewing the app as another role. */
  viewingAsRole?: string | null;
  /** Apps the user's tenant can use (see components/shell/apps.ts). */
  modules: string[];
};

// Cookie holding the role a Super admin is currently previewing the app as.
export const VIEW_AS_COOKIE = "view_as_role";

// Permissions are a pure function of the tenant's role (see get_my_permissions
// SQL: profiles.role -> roles.name -> role_permissions; a role name exists once
// per tenant). Cache per tenant + role in the Next
// Data Cache (shared across all users/requests) so we don't run the RPC on
// every navigation. A short TTL means a role's permission changes propagate
// within ~60s automatically — acceptable for a rarely-edited admin setting.
// Uses the cookie-less admin client because unstable_cache forbids cookies().
const getPermissionsForRole = unstable_cache(
  async (tenantId: string, role: string): Promise<string[]> => {
    // The admin role always has every permission, regardless of DB rows.
    if (isSuperRole(role)) return [...ALL_PERMISSION_KEYS];
    const admin = createAdminClient();
    const { data } = await admin
      .from("role_permissions")
      .select("permission_key, roles!inner(name, tenant_id)")
      .eq("roles.name", role)
      .eq("roles.tenant_id", tenantId);
    return ((data ?? []) as { permission_key: string }[]).map((r) => r.permission_key);
  },
  ["role-permissions"],
  { tags: ["role-permissions"], revalidate: 60 },
);

/**
 * Permissions for a role, for callers without a web session (e.g. the Telegram
 * bot, which resolves the Telegram user → profile → role itself).
 */
export async function permissionsForRole(tenantId: string, role: string): Promise<string[]> {
  return getPermissionsForRole(tenantId, role);
}

// The signed-in user's real profile, ignoring any "view as" preview.
export const getRealProfile = cache(async (): Promise<ProfileWithPermissions | null> => {
  const supabase = await createClient();

  // getClaims() verifies the session JWT locally (asymmetric ES256 keys +
  // globally-cached JWKS) — no network round-trip to the Auth server on every
  // navigation, unlike getUser().
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub as string | undefined;
  if (!userId) return null;

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*, tenant:tenants(modules)")
    .eq("id", userId)
    .maybeSingle();
  if (!profileData) return null;

  const { tenant, ...profileRow } = profileData as Profile & { tenant: { modules: string[] } | null };
  const profile = { ...(profileRow as Profile), modules: tenant?.modules ?? [] };
  const permissions = await getPermissionsForRole(profile.tenant_id, profile.role);

  const [{ data: crew }, { data: roleRow }] = await Promise.all([
    supabase
      .from("employees")
      .select("active,inactive_date,termination_date,last_day")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase.from("roles").select("access_backoffice").eq("name", profile.role).maybeSingle(),
  ]);

  // A revoked user is kept for history but has no access at all (their login
  // is banned too; this covers a session that was still open).
  if (profile.revoked_at) {
    return { ...profile, permissions: [], access_backoffice: false, access_crew: false };
  }

  // A crew who has left stays in the crew directory but is no longer a user:
  // drop both apps so every layout shows the no-access screen (lib/crew-access).
  if (!profile.is_owner && crew && crewHasLeft(crew as CrewTenure)) {
    return { ...profile, permissions: [], access_backoffice: false, access_crew: false, crewLeft: true };
  }

  // App access is derived, not stored per user:
  // - back office: set on the ROLE (Roles & permissions); the owner and the
  //   admin role always have it;
  // - crew app: every crew (a non-deleted crew record) has it.
  return {
    ...profile,
    permissions,
    access_backoffice: profile.is_owner || isSuperRole(profile.role) || !!roleRow?.access_backoffice,
    // The crew app is part of the HR app.
    access_crew: !!crew && profile.modules.includes("hr"),
  };
});

export const getCurrentProfile = cache(async (): Promise<ProfileWithPermissions | null> => {
  const real = await getRealProfile();
  if (!real) return null;

  // A Super admin can preview the app as another role to see what that role can
  // access. We swap in the target role's permissions and drop owner/super
  // privileges, but keep back-office access so they stay in the app to preview.
  if (isSuperRole(real.role)) {
    const viewAs = (await cookies()).get(VIEW_AS_COOKIE)?.value;
    if (viewAs && !isSuperRole(viewAs)) {
      const permissions = await getPermissionsForRole(real.tenant_id, viewAs);
      return {
        ...real,
        role: viewAs,
        permissions,
        is_owner: false,
        access_backoffice: true,
        access_crew: false,
        viewingAsRole: viewAs,
      };
    }
  }

  return { ...real, viewingAsRole: null };
});
