import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getRealProfile } from "@/lib/auth";
import { rawServiceClient, scopeToTenant } from "@/lib/supabase/tenant";

export type Tenant = { id: string; slug: string; name: string; modules: string[] };

/**
 * The only tenant, when the database holds exactly one (the single-tenant
 * deployment). Null on a multi-tenant database: there, a request without a
 * signed-in user has no tenant unless the page works one out itself (e.g. from
 * a public code in the URL).
 */
export const getSoleTenantId = cache(async (): Promise<string | null> => {
  const { data } = await rawServiceClient().from("tenants").select("id").limit(2);
  return data?.length === 1 ? (data[0].id as string) : null;
});

/** A tenant's row (slug, name, modules). */
export const getTenant = cache(async (tenantId: string): Promise<Tenant | null> => {
  const { data } = await rawServiceClient().from("tenants").select("id, slug, name, modules").eq("id", tenantId).maybeSingle();
  return (data as Tenant | null) ?? null;
});

/** The signed-in user's tenant, else the sole tenant, else null. */
export const getTenantId = cache(async (): Promise<string | null> => {
  const profile = await getRealProfile();
  return profile?.tenant_id ?? (await getSoleTenantId());
});

/** Like getTenantId, but throws when there is none. */
export async function requireTenantId(): Promise<string> {
  const id = await getTenantId();
  if (!id) throw new Error("No tenant for this request");
  return id;
}

/**
 * Service-role client pinned to the current tenant. Use this instead of a bare
 * service client everywhere a request acts for a signed-in user.
 */
export async function tenantAdmin(): Promise<SupabaseClient> {
  return scopeToTenant(rawServiceClient(), await requireTenantId());
}

/** Service-role client pinned to a tenant the caller resolved itself. */
export function tenantAdminFor(tenantId: string): SupabaseClient {
  return scopeToTenant(rawServiceClient(), tenantId);
}
