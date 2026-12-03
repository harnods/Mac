import "server-only";
import { rawServiceClient, scopeToTenant } from "@/lib/supabase/tenant";
import { DEFAULT_MODULES } from "@/lib/modules";

/** Whether new cafes can sign themselves up on this deployment (SIGNUP_ENABLED=true). */
export const signupEnabled = () => process.env.SIGNUP_ENABLED === "true";

/** A short name from a business name: lowercase letters, numbers and hyphens. */
export function slugify(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
  return slug.length >= 3 ? slug : `cafe-${slug}`.replace(/-$/, "");
}

export type ProvisionResult =
  | { ok: true; tenantId: string }
  | { ok: false; error: string; field?: "slug" | "ownerEmail" };

/**
 * Create a tenant with its starting data and its owner's login (role admin,
 * account owner). If the login can't be created the tenant is removed again.
 * `slug: null` picks a free one from the name. Callers do their own
 * permission and rate-limit checks.
 */
export async function provisionTenant(input: {
  name: string;
  slug: string | null;
  ownerName: string;
  ownerEmail: string;
  password: string;
  mustChangePassword: boolean;
}): Promise<ProvisionResult> {
  const db = rawServiceClient();
  const email = input.ownerEmail.trim().toLowerCase();

  const { data: taken } = await db.from("profiles").select("id").ilike("email", email).maybeSingle();
  if (taken) return { ok: false, error: "That email already has a login", field: "ownerEmail" };

  let tenantId: string | null = null;
  const base = input.slug ?? slugify(input.name);
  // A chosen slug is tried once; a generated one gets a number until it is free.
  for (let n = 1; n <= (input.slug ? 1 : 20) && !tenantId; n++) {
    const slug = n === 1 ? base : `${base.slice(0, 36)}-${n}`;
    const { data, error } = await db.rpc("create_tenant", { p_slug: slug, p_name: input.name, p_modules: DEFAULT_MODULES });
    if (data) tenantId = data as string;
    else if (error?.code !== "23505") return { ok: false, error: error?.message ?? "Could not create the tenant" };
  }
  if (!tenantId) return { ok: false, error: "That short name is already taken", field: "slug" };

  const scoped = scopeToTenant(db, tenantId);
  const { data: created, error: userErr } = await scoped.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.ownerName, role: "admin" },
  });
  if (userErr || !created.user) {
    await db.rpc("delete_tenant", { p_tenant: tenantId });
    return { ok: false, error: userErr?.message ?? "Could not create the owner's login" };
  }
  await scoped
    .from("profiles")
    .update({ full_name: input.ownerName, role: "admin", is_owner: true, must_change_password: input.mustChangePassword })
    .eq("id", created.user.id);
  return { ok: true, tenantId };
}
