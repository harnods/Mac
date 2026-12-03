// Two tenants on one database must never see or touch each other's data.
//
// Run on its own (`npm run test:tenants`): while it runs, the local database
// holds a second tenant, and the other DB tests assume a single one.
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminClient, anonKey, isLocal, stamp, TEST_PASSWORD, url } from "./hr/_db";

vi.mock("server-only", () => ({}));
import { scopeToTenant } from "@/lib/supabase/tenant";

const signedOut = { auth: { autoRefreshToken: false, persistSession: false } };

let admin: SupabaseClient;
let tenantA: string;
let tenantB: string;
let a: { id: string; client: SupabaseClient };
let b: { id: string; client: SupabaseClient };
const userIdsA: string[] = [];
let deptA: string;

async function makeAdmin(tenantId: string, label: string) {
  const email = `tenant-${label}-${stamp}@machimoto.test`;
  const { data, error } = await scopeToTenant(admin, tenantId).auth.admin.createUser({
    email, password: TEST_PASSWORD, email_confirm: true, user_metadata: { role: "crew" },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  const { data: placed } = await admin.from("profiles").select("role").eq("id", data.user.id).single();
  if (placed?.role !== "crew") throw new Error("a user created for a tenant should get the role asked for");
  const { error: roleErr } = await admin.from("profiles").update({ role: "admin" }).eq("id", data.user.id);
  if (roleErr) throw new Error(roleErr.message);
  const client = createClient(url, anonKey, signedOut);
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (signInErr) throw new Error(`sign-in failed: ${signInErr.message}`);
  return { id: data.user.id, client };
}

describe.skipIf(!isLocal)("tenant isolation", () => {
  beforeAll(async () => {
    admin = adminClient();
    const { data: tenants } = await admin.from("tenants").select("id").order("created_at");
    if (tenants?.length !== 1) throw new Error("Expected a single tenant before the test (is a previous run still cleaning up?)");
    tenantA = tenants[0].id;

    const { data: created, error } = await admin.rpc("create_tenant", { p_slug: `t-${stamp}`, p_name: "Tenant B" });
    if (error) throw new Error(`create_tenant failed: ${error.message}`);
    tenantB = created as string;

    a = await makeAdmin(tenantA, "a");
    userIdsA.push(a.id);
    b = await makeAdmin(tenantB, "b");

    const { data: dept, error: deptErr } = await a.client.from("departments").insert({ name: `Iso ${stamp}` }).select("id, tenant_id").single();
    if (deptErr || !dept) throw new Error(`insert department failed: ${deptErr?.message}`);
    expect(dept.tenant_id).toBe(tenantA);
    deptA = dept.id;
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    if (deptA) await admin.from("departments").delete().eq("id", deptA);
    if (tenantB) {
      const { error } = await admin.rpc("delete_tenant", { p_tenant: tenantB });
      if (error) console.error("delete_tenant failed:", error.message);
    }
    for (const id of userIdsA) await admin.auth.admin.deleteUser(id);
  }, 60_000);

  it("puts a new user in the tenant it was created for", async () => {
    const { data } = await admin.from("profiles").select("id, tenant_id").in("id", [a.id, b.id]);
    const byId = Object.fromEntries((data ?? []).map((p) => [p.id, p.tenant_id]));
    expect(byId[a.id]).toBe(tenantA);
    expect(byId[b.id]).toBe(tenantB);
  });

  it("refuses a new user with no tenant once there is more than one", async () => {
    const { data, error } = await admin.auth.admin.createUser({
      email: `tenant-none-${stamp}@machimoto.test`, password: TEST_PASSWORD, email_confirm: true,
    });
    if (data?.user) userIdsA.push(data.user.id);
    expect(error).not.toBeNull();
  });

  it("gives the new tenant its own starting data", async () => {
    const [{ data: roles }, { data: units }, { data: cats }, { data: settings }] = await Promise.all([
      b.client.from("roles").select("name"),
      b.client.from("units").select("code"),
      b.client.from("categories").select("id").eq("is_default", true),
      b.client.from("business_settings").select("name").eq("id", 1).maybeSingle(),
    ]);
    expect((roles ?? []).map((r) => r.name).sort()).toEqual(["admin", "crew"]);
    expect(units?.length).toBeGreaterThan(0);
    expect(cats?.length).toBeGreaterThan(0);
    expect(settings?.name).toBe("Tenant B");
  });

  it("hides one tenant's rows from the other", async () => {
    const tables = ["departments", "employees", "items", "attendance", "payslips", "profiles", "audit_log", "stock_ledger"];
    for (const table of tables) {
      const { data, error } = await b.client.from(table).select("tenant_id").neq("tenant_id", tenantB).limit(1);
      expect(error, table).toBeNull();
      expect(data, table).toEqual([]);
    }
    const { data: seen } = await b.client.from("departments").select("id").eq("id", deptA);
    expect(seen).toEqual([]);
    const { data: own } = await a.client.from("departments").select("id").eq("id", deptA);
    expect(own).toHaveLength(1);
    const { data: tenants } = await b.client.from("tenants").select("id");
    expect((tenants ?? []).map((t) => t.id)).toEqual([tenantB]);
  });

  it("blocks writes across tenants", async () => {
    const { data: updated } = await b.client.from("departments").update({ name: "hijacked" }).eq("id", deptA).select("id");
    expect(updated).toEqual([]);
    const { data: deleted } = await b.client.from("departments").delete().eq("id", deptA).select("id");
    expect(deleted).toEqual([]);
    const { error: planted } = await b.client.from("departments").insert({ name: `Planted ${stamp}`, tenant_id: tenantA });
    expect(planted).not.toBeNull();
    const { data: still } = await admin.from("departments").select("name").eq("id", deptA).single();
    expect(still?.name).toBe(`Iso ${stamp}`);
  });

  it("lets two tenants use the same name", async () => {
    const { data, error } = await b.client.from("departments").insert({ name: `Iso ${stamp}` }).select("tenant_id").single();
    expect(error).toBeNull();
    expect(data?.tenant_id).toBe(tenantB);
  });

  it("numbers records per tenant", async () => {
    const { data, error } = await b.client.rpc("next_stock_adjustment_number");
    expect(error).toBeNull();
    expect(Number(data)).toBe(10001);
  });

  it("keeps uploads inside the tenant's folder", async () => {
    const file = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
    const foreign = await b.client.storage.from("crew-photos").upload(`${tenantA}/iso-${stamp}.jpg`, file, { contentType: "image/jpeg" });
    expect(foreign.error).not.toBeNull();
    const bare = await b.client.storage.from("crew-photos").upload(`iso-${stamp}.jpg`, file, { contentType: "image/jpeg" });
    expect(bare.error).not.toBeNull();
    const ownPath = `${tenantB}/iso-${stamp}.jpg`;
    const own = await b.client.storage.from("crew-photos").upload(ownPath, file, { contentType: "image/jpeg" });
    expect(own.error).toBeNull();
    await admin.storage.from("crew-photos").remove([ownPath]);
  });

  it("pins the service-role client to one tenant", async () => {
    const scoped = scopeToTenant(admin, tenantB);
    const { data: depts } = await scoped.from("departments").select("tenant_id");
    expect((depts ?? []).every((d) => d.tenant_id === tenantB)).toBe(true);
    const { data: foreign } = await scoped.from("departments").select("id").eq("id", deptA);
    expect(foreign).toEqual([]);

    const { data: touched } = await scoped.from("departments").update({ name: "hijacked" }).eq("id", deptA).select("id");
    expect(touched).toEqual([]);

    const { data: inserted } = await scoped.from("job_levels").insert({ name: `Iso ${stamp}` }).select("tenant_id").single();
    expect(inserted?.tenant_id).toBe(tenantB);

    // A user of another tenant can't be changed or deleted through it.
    const upd = await scoped.auth.admin.updateUserById(a.id, { password: "hijacked-Password-1" });
    expect(upd.error).not.toBeNull();
    const del = await scoped.auth.admin.deleteUser(a.id);
    expect(del.error).not.toBeNull();
    const { error: stillSignsIn } = await createClient(url, anonKey, signedOut).auth.signInWithPassword({
      email: `tenant-a-${stamp}@machimoto.test`, password: TEST_PASSWORD,
    });
    expect(stillSignsIn).toBeNull();
  });

  it("gives a signed-out visitor nothing once there is more than one tenant", async () => {
    const anon = createClient(url, anonKey, signedOut);
    const { data } = await anon.from("tables").select("id").limit(1);
    expect(data ?? []).toEqual([]);
  });
});
