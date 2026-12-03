import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Tenant scoping for the service-role client.
 *
 * The service role bypasses RLS, so the per-table `tenant_isolation` policy
 * does not protect its queries. Server code that needs the service role must
 * therefore go through `scopeToTenant` (or `tenantAdmin()` in lib/tenant.ts),
 * which pins every query, write and auth-admin call to one tenant:
 *
 *   - select / update / delete  → `.eq("tenant_id", tenantId)` is added
 *   - insert / upsert           → `tenant_id` is set on every row
 *   - auth.admin.createUser     → the tenant is noted in pending_user_tenants,
 *                                 which the new-user trigger reads to place
 *                                 the profile (and is the only way a new user
 *                                 gets a role other than "staff")
 *   - auth.admin.updateUserById / deleteUser → refused unless the user's
 *                                 profile belongs to the tenant
 *
 * Never hand an unscoped service client a user-supplied id.
 */

/** Tables shared by every tenant (no tenant_id column). */
const GLOBAL_TABLES = new Set(["tenants", "permissions", "rate_limits"]);

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyFn = (...args: any[]) => any;

function withTenant(row: unknown, tenantId: string) {
  return row && typeof row === "object" ? { ...(row as object), tenant_id: tenantId } : row;
}

export function scopeToTenant(client: SupabaseClient<any, any, any>, tenantId: string): SupabaseClient {
  if (!tenantId) throw new Error("scopeToTenant: missing tenant id");

  const userInTenant = async (userId: string) => {
    const { data } = await client.from("profiles").select("id").eq("id", userId).eq("tenant_id", tenantId).maybeSingle();
    return !!data;
  };
  const notFound = { data: { user: null }, error: Object.assign(new Error("User not found"), { status: 404 }) };

  const adminApi = new Proxy(client.auth.admin, {
    get(target, prop) {
      const value = Reflect.get(target, prop);
      if (prop === "createUser") {
        return async (attrs: Record<string, any>) => {
          const email = String(attrs?.email ?? "").trim().toLowerCase();
          if (!email) return target.createUser(attrs as any);
          const { error: noteErr } = await client
            .from("pending_user_tenants")
            .upsert({ email, tenant_id: tenantId }, { onConflict: "email" });
          if (noteErr) return { data: { user: null }, error: noteErr };
          const res = await target.createUser({
            ...attrs,
            app_metadata: { ...(attrs?.app_metadata ?? {}), tenant_id: tenantId },
          } as any);
          // The trigger consumes the note; clear it if the user was never created.
          if (res.error) await client.from("pending_user_tenants").delete().eq("email", email);
          return res;
        };
      }
      if (prop === "updateUserById") {
        return async (id: string, attrs: Record<string, any>) => {
          if (!(await userInTenant(id))) return notFound;
          // The tenant of an existing user is never changed from app code.
          const { app_metadata, ...rest } = attrs ?? {};
          const meta = app_metadata ? { ...app_metadata, tenant_id: tenantId } : undefined;
          return target.updateUserById(id, meta ? { ...rest, app_metadata: meta } : rest);
        };
      }
      if (prop === "deleteUser") {
        return async (id: string, ...rest: any[]) => {
          if (!(await userInTenant(id))) return notFound;
          return (target.deleteUser as AnyFn)(id, ...rest);
        };
      }
      if (prop === "listUsers" || prop === "generateLink" || prop === "inviteUserByEmail") {
        return () => {
          throw new Error(`auth.admin.${String(prop)} is not available on a tenant-scoped client`);
        };
      }
      return typeof value === "function" ? (value as AnyFn).bind(target) : value;
    },
  });

  const auth = new Proxy(client.auth, {
    get(target, prop) {
      if (prop === "admin") return adminApi;
      const value = Reflect.get(target, prop);
      return typeof value === "function" ? (value as AnyFn).bind(target) : value;
    },
  });

  return new Proxy(client, {
    get(target, prop) {
      if (prop === "auth") return auth;
      if (prop === "from") {
        return (table: string) => {
          const builder = target.from(table) as any;
          if (GLOBAL_TABLES.has(table)) return builder;
          return new Proxy(builder, {
            get(qb, method) {
              if (method === "select" || method === "update" || method === "delete") {
                return (...args: any[]) => qb[method](...args).eq("tenant_id", tenantId);
              }
              if (method === "insert" || method === "upsert") {
                return (rows: unknown, ...rest: any[]) =>
                  qb[method](
                    Array.isArray(rows) ? rows.map((r) => withTenant(r, tenantId)) : withTenant(rows, tenantId),
                    ...rest,
                  );
              }
              const value = qb[method];
              return typeof value === "function" ? value.bind(qb) : value;
            },
          });
        };
      }
      const value = Reflect.get(target, prop);
      return typeof value === "function" ? (value as AnyFn).bind(target) : value;
    },
  }) as SupabaseClient;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** A fresh, session-less service-role client. Unscoped: see the warning above. */
export function rawServiceClient(): SupabaseClient {
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** `<tenant id>/<path>`: where a tenant's files live in every storage bucket. */
export function tenantPath(tenantId: string, path: string): string {
  return `${tenantId}/${path.replace(/^\/+/, "")}`;
}
