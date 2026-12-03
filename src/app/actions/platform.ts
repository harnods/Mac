"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isPlatformAdmin } from "@/lib/platform";
import { rawServiceClient } from "@/lib/supabase/tenant";
import { isModuleKey } from "@/lib/modules";
import { provisionTenant } from "@/lib/provision-tenant";

// Everything here crosses tenants on purpose, with the unscoped service role:
// every export must start with the platform-admin check.

export type PlatformTenant = {
  id: string;
  slug: string;
  name: string;
  modules: string[];
  created_at: string;
  userCount: number;
};

export type PlatformUser = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_owner: boolean;
  revoked_at: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  tenant_id: string;
  tenantName: string;
};

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; field?: string };

async function allUsers(): Promise<Omit<PlatformUser, "tenantName">[]> {
  const { data } = await rawServiceClient().rpc("platform_users");
  return (data ?? []) as Omit<PlatformUser, "tenantName">[];
}

export async function getPlatformTenants(): Promise<PlatformTenant[]> {
  if (!(await isPlatformAdmin())) return [];
  const [{ data: tenants }, users] = await Promise.all([
    rawServiceClient().from("tenants").select("id, slug, name, modules, created_at").order("created_at"),
    allUsers(),
  ]);
  const counts = new Map<string, number>();
  for (const u of users) if (!u.revoked_at) counts.set(u.tenant_id, (counts.get(u.tenant_id) ?? 0) + 1);
  return ((tenants ?? []) as Omit<PlatformTenant, "userCount">[]).map((t) => ({ ...t, userCount: counts.get(t.id) ?? 0 }));
}

export async function getPlatformUsers(tenantId?: string): Promise<PlatformUser[]> {
  if (!(await isPlatformAdmin())) return [];
  const [{ data: tenants }, users] = await Promise.all([
    rawServiceClient().from("tenants").select("id, name"),
    allUsers(),
  ]);
  const names = new Map(((tenants ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
  return users
    .filter((u) => !tenantId || u.tenant_id === tenantId)
    .map((u) => ({ ...u, tenantName: names.get(u.tenant_id) ?? "" }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Switch one module on or off for a tenant. */
export async function setTenantModule(tenantId: string, module: string, enabled: boolean): Promise<Result<{ modules: string[] }>> {
  if (!(await isPlatformAdmin())) return { ok: false, error: "No permission" };
  if (!isModuleKey(module)) return { ok: false, error: "Unknown module" };
  const db = rawServiceClient();
  const { data: tenant } = await db.from("tenants").select("modules").eq("id", tenantId).maybeSingle();
  if (!tenant) return { ok: false, error: "Tenant not found" };
  const current = new Set((tenant.modules as string[]) ?? []);
  if (enabled) current.add(module);
  else current.delete(module);
  const modules = [...current].sort();
  const { error } = await db.from("tenants").update({ modules }).eq("id", tenantId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, modules };
}

const newTenantSchema = z.object({
  name: z.string().trim().min(1, "You must fill in business name").max(60, "Business name cannot exceed 60 characters"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Use at least 3 characters")
    .max(40, "Use at most 40 characters")
    .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/, "Use lowercase letters, numbers and hyphens only"),
  ownerName: z.string().trim().min(1, "You must fill in owner name").max(120),
  ownerEmail: z.string().trim().toLowerCase().email("Enter a valid email").max(160),
});

/**
 * Create a tenant with its starting data and its owner's login. Returns the
 * owner's first password once; they change it on first sign-in.
 */
export async function createTenant(input: unknown): Promise<Result<{ id: string; email: string; password: string }>> {
  if (!(await isPlatformAdmin())) return { ok: false, error: "No permission" };
  const parsed = newTenantSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: String(issue.path[0] ?? "") };
  }
  const v = parsed.data;

  const password = randomBytes(9).toString("base64url");
  const res = await provisionTenant({
    name: v.name,
    slug: v.slug,
    ownerName: v.ownerName,
    ownerEmail: v.ownerEmail,
    password,
    mustChangePassword: true,
  });
  if (!res.ok) return res;
  const tenantId = res.tenantId;

  revalidatePath("/platform", "layout");
  return { ok: true, id: tenantId, email: v.ownerEmail, password };
}
