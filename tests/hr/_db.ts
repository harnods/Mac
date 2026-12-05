// Shared setup for the HR tests that talk to the local Supabase stack.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import ws from "ws";
import { readFileSync } from "fs";
import { resolve } from "path";
import { scopeToTenant } from "@/lib/supabase/tenant";

// Load .env.local manually (same pattern as the other DB tests).
try {
  for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf-8").split("\n")) {
    const [key, ...rest] = line.split("=");
    if (key?.trim() && rest.length && !key.trim().startsWith("#")) process.env[key.trim()] ??= rest.join("=").trim();
  }
} catch {
  /* env vars must be set externally (CI) */
}

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// These tests create and delete rows. Never let them near a hosted database.
export const isLocal = !!url && /\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rt = { realtime: { transport: ws as any }, auth: { autoRefreshToken: false, persistSession: false } };

export const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
export const TEST_PASSWORD = "test-Password-123";

export function adminClient(): SupabaseClient {
  if (!isLocal) throw new Error(`HR DB tests only run against local Supabase, not ${url}`);
  if (!serviceKey || !anonKey) throw new Error("Missing SUPABASE env vars in .env.local");
  return createClient(url, serviceKey, rt);
}

/**
 * The tenant the DB tests run in: the oldest one (Machimoto locally). The
 * local database holds several tenants, so rows and users need one.
 */
export async function testTenantId(): Promise<string> {
  const { data, error } = await adminClient().from("tenants").select("id").order("created_at").limit(1).single();
  if (error || !data) throw new Error(`no tenant to test in: ${error?.message}`);
  return data.id as string;
}

/** The service client pinned to the test tenant (rows, reads and new users), as server code uses it. */
export async function tenantAdminClient(): Promise<SupabaseClient> {
  return scopeToTenant(adminClient(), await testTenantId());
}

export const anonClient = (): SupabaseClient => createClient(url, anonKey, rt);

/** Everything a test file created, removed again by `cleanup`. */
export type Created = { userIds: string[]; roleNames: string[]; rows: [table: string, id: string][] };
export const newCreated = (): Created => ({ userIds: [], roleNames: [], rows: [] });

/** A throwaway role holding exactly these permissions. */
export async function makeRole(admin: SupabaseClient, created: Created, label: string, permissions: string[], accessBackoffice = true) {
  const name = `hrtest-${label}-${stamp}`;
  const { data, error } = await admin.from("roles").insert({ name, is_system: false, access_backoffice: accessBackoffice }).select("id").single();
  if (error || !data) throw new Error(`create role failed: ${error?.message}`);
  created.roleNames.push(name);
  if (permissions.length) {
    const { error: permErr } = await admin.from("role_permissions").insert(permissions.map((permission_key) => ({ role_id: data.id, permission_key })));
    if (permErr) throw new Error(`grant permissions failed: ${permErr.message}`);
  }
  return name;
}

/** A throwaway user with this role, and a client signed in as them. */
export async function makeUser(admin: SupabaseClient, created: Created, role: string) {
  const email = `hrtest-${stamp}-${Math.floor(Math.random() * 1e6)}@machimoto.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: TEST_PASSWORD, email_confirm: true });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  created.userIds.push(data.user.id);
  const { error: upErr } = await admin.from("profiles").update({ role, must_change_password: false }).eq("id", data.user.id);
  if (upErr) throw new Error(`set role failed: ${upErr.message}`);
  const client = anonClient();
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (signInErr) throw new Error(`sign-in failed: ${signInErr.message}`);
  return { id: data.user.id, email, client };
}

/** Insert a row as admin and remember it for cleanup. */
export async function seed<T extends Record<string, unknown>>(admin: SupabaseClient, created: Created, table: string, row: T): Promise<string> {
  const { data, error } = await admin.from(table).insert(row).select("id").single();
  if (error || !data) throw new Error(`seed ${table} failed: ${error?.message}`);
  created.rows.push([table, data.id]);
  return data.id as string;
}

export async function cleanup(admin: SupabaseClient, created: Created) {
  for (const [table, id] of [...created.rows].reverse()) await admin.from(table).delete().eq("id", id);
  for (const id of created.userIds) await admin.auth.admin.deleteUser(id);
  for (const name of created.roleNames) await admin.from("roles").delete().eq("name", name);
}
