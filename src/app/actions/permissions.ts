"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { getCurrentProfile } from "@/lib/auth";
import { findRevokedByEmail, reactivateLogin, revokeLogin } from "@/lib/user-access";
import { can, P, ALL_PERMISSION_KEYS, isSuperRole, DEFAULT_CREW_PASSWORD, withImpliedView } from "@/lib/permissions";
import { crewHasLeft, type CrewTenure } from "@/lib/crew-access";

type ActionResult = { ok: true } | { ok: false; error: string };

function serviceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

export type RoleWithPermissions = {
  id: string;
  name: string;
  description: string | null;
  is_system: boolean;
  /** Whether users with this role may use the back office (the crew app is for crew). */
  access_backoffice: boolean;
  permission_keys: string[];
};

export async function getRolesWithPermissions(): Promise<RoleWithPermissions[]> {
  const supabase = await createClient();
  const { data: roles } = await supabase
    .from("roles")
    .select("id,name,description,is_system,access_backoffice")
    .order("name");
  if (!roles) return [];
  const { data: rp } = await supabase.from("role_permissions").select("role_id,permission_key");
  const rpMap: Record<string, string[]> = {};
  for (const row of rp ?? []) {
    (rpMap[row.role_id] ??= []).push(row.permission_key);
  }
  return roles.map((r) => ({
    ...r,
    access_backoffice: isSuperRole(r.name) || !!r.access_backoffice,
    permission_keys: isSuperRole(r.name) ? [...ALL_PERMISSION_KEYS] : (rpMap[r.id] ?? []),
  }));
}

/** Turn back-office access on or off for everyone with this role. */
export async function setRoleBackofficeAccess(roleId: string, allowed: boolean): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data: role } = await supabase.from("roles").select("name").eq("id", roleId).maybeSingle();
  if (!role) return { ok: false, error: "Role not found" };
  if (isSuperRole(role.name)) return { ok: false, error: "The admin role always has back-office access." };
  // Don't let someone cut off their own way back into this page.
  if (!allowed && role.name === profile.role && !profile.is_owner)
    return { ok: false, error: "You can't turn off back-office access for your own role." };

  const { error } = await supabase.from("roles").update({ access_backoffice: allowed }).eq("id", roleId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr/settings", "layout");
  return { ok: true };
}

export async function setRolePermissions(roleId: string, requestedKeys: string[]): Promise<ActionResult> {
  // Edit / Delete / … imply View, whatever the client sent.
  const permissionKeys = withImpliedView(requestedKeys);
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  // The admin role is all-access and immutable.
  const { data: targetRole } = await supabase.from("roles").select("name").eq("id", roleId).maybeSingle();
  if (isSuperRole(targetRole?.name))
    return { ok: false, error: "The admin role always has all permissions and can't be changed." };

  // Validate every key against the catalog BEFORE any destructive write.
  // The delete + insert below are not a single transaction, so if the insert
  // failed (e.g. an unknown key hitting the FK constraint) the role would be
  // left with zero permissions — which can lock an admin out of this very page.
  if (permissionKeys.length > 0) {
    const { data: valid } = await supabase.from("permissions").select("key").in("key", permissionKeys);
    const validSet = new Set((valid ?? []).map((r) => r.key));
    const invalid = permissionKeys.filter((k) => !validSet.has(k));
    if (invalid.length > 0) return { ok: false, error: `Unknown permission(s): ${invalid.join(", ")}` };
  }

  // Delete existing
  await supabase.from("role_permissions").delete().eq("role_id", roleId);
  // Insert new
  if (permissionKeys.length > 0) {
    const { error } = await supabase.from("role_permissions").insert(
      permissionKeys.map((k) => ({ role_id: roleId, permission_key: k }))
    );
    if (error) return { ok: false, error: error.message };
  }
  updateTag("role-permissions"); // propagate to the per-role permission cache immediately
  revalidatePath("/settings", "layout");
  return { ok: true };
}

export async function createRole(input: unknown): Promise<ActionResult & { id?: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const parsed = z
    .object({
      name: z.string().trim().min(1).max(40),
      description: z.string().trim().max(200).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("roles")
    .insert({ name: parsed.data.name, description: parsed.data.description ?? null })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings", "layout");
  return { ok: true, id: data.id };
}

/**
 * Rename a custom role. Users hold a role by NAME (profiles.role), so their
 * rows move with it. Default roles keep their names: the code relies on them.
 */
export async function renameRole(
  id: string,
  rawName: unknown,
): Promise<{ ok: true } | { ok: false; error: string; field?: "name" }> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const parsed = z.string().trim().min(1, "You must fill in role name").max(40).safeParse(rawName);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, field: "name" };
  const name = parsed.data;

  const supabase = await createClient();
  const { data: role } = await supabase.from("roles").select("name,is_system").eq("id", id).maybeSingle();
  if (!role) return { ok: false, error: "Role not found" };
  if (role.is_system) return { ok: false, error: "Default roles can't be renamed." };
  if (name === role.name) return { ok: true };

  const { data: taken } = await supabase.from("roles").select("id").ilike("name", name).neq("id", id).maybeSingle();
  if (taken) return { ok: false, error: "Another role already has this name", field: "name" };

  const { error } = await supabase.from("roles").update({ name }).eq("id", id);
  if (error) return { ok: false, error: error.message };

  // Move the users holding it; put the old name back if that fails.
  const { error: usersError } = await serviceClient().from("profiles").update({ role: name }).eq("role", role.name);
  if (usersError) {
    await supabase.from("roles").update({ name: role.name }).eq("id", id);
    return { ok: false, error: usersError.message };
  }

  updateTag("role-permissions"); // the per-role permission cache is keyed by name
  revalidatePath("/hr/settings", "layout");
  return { ok: true };
}

export async function deleteRole(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data: role } = await supabase.from("roles").select("is_system,name").eq("id", id).maybeSingle();
  if (role?.is_system) return { ok: false, error: "Super admin and Crew are default roles and can't be deleted." };

  if (role) {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", role.name);
    if ((count ?? 0) > 0) return { ok: false, error: "Role is in use — reassign users first" };
  }

  const { error } = await supabase.from("roles").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings", "layout");
  return { ok: true };
}

export type UserWithRole = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_owner: boolean;
  /** Last sign-in or session refresh, whichever is later. */
  last_active_at: string | null;
  /** The crew record this user is, if any (users need not be crew). */
  crew: { id: string; name: string; left: boolean } | null;
};

export async function getUsersWithRoles(): Promise<UserWithRole[]> {
  const profile = await getCurrentProfile();
  if (!can(profile, P.SETTINGS_ROLES)) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id,email,full_name,role,is_owner")
    // Revoked users are kept for history but aren't users any more.
    .is("revoked_at", null)
    .order("full_name");
  const profiles = (data ?? []) as Omit<UserWithRole, "last_active_at" | "crew">[];

  // Which users are crew (an employees row linked to the login).
  const { data: crewRows } = await supabase
    .from("employees")
    .select("id,name,user_id,active,inactive_date,termination_date,last_day")
    .not("user_id", "is", null)
    .is("deleted_at", null);
  const crewByUser: Record<string, UserWithRole["crew"]> = {};
  for (const c of (crewRows ?? []) as (CrewTenure & { id: string; name: string; user_id: string })[]) {
    crewByUser[c.user_id] = { id: c.id, name: c.name, left: crewHasLeft(c) };
  }

  // Last active = the later of the last password sign-in and the last session
  // refresh (users_last_active, migration 20261202150000). The crew app keeps
  // people signed in, so the sign-in time alone goes stale for daily users.
  const lastActive: Record<string, string | null> = {};
  const { data: activity, error: activityError } = await supabase.rpc("users_last_active");
  if (!activityError) {
    for (const a of (activity ?? []) as { user_id: string; last_active: string | null }[]) {
      lastActive[a.user_id] = a.last_active;
    }
  } else {
    // Function not deployed yet (e.g. production before the migration): fall
    // back to the last password sign-in.
    try {
      const { data: list } = await serviceClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
      for (const u of list?.users ?? []) lastActive[u.id] = u.last_sign_in_at ?? null;
    } catch {
      // No service role either: leave it empty.
    }
  }

  return profiles.map((p) => {
    const crew = crewByUser[p.id] ?? null;
    return { ...p, last_active_at: lastActive[p.id] ?? null, crew };
  });
}

const newUserSchema = z.object({
  full_name: z.string().trim().min(1, "You must fill in name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(160),
  role: z.string().trim().min(1, "You must select role"),
});

/**
 * Create a user who is not crew (e.g. "Admin bar", "Admin kitchen"): a login
 * with back-office access only. They never appear in the crew directory,
 * payroll, attendance or schedules. First password is the default, changed on
 * first sign-in.
 */
export async function createUser(
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string; field?: "full_name" | "email" | "role" }> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const parsed = newUserSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: issue.path[0] as "full_name" | "email" | "role" };
  }
  const { full_name, email, role } = parsed.data;

  const supabase = await createClient();
  const { data: roleRow } = await supabase.from("roles").select("name").eq("name", role).maybeSingle();
  if (!roleRow) return { ok: false, error: "Role not found", field: "role" };

  const admin = serviceClient();
  // A revoked user with this email gets their login back (same person, same history).
  const revoked = await findRevokedByEmail(admin, email);
  if (revoked) {
    const { error: reErr } = await reactivateLogin(admin, revoked.id, {
      password: DEFAULT_CREW_PASSWORD,
      profile: { full_name, role, must_change_password: true },
    });
    if (reErr) return { ok: false, error: reErr };
    revalidatePath("/hr/settings", "layout");
    return { ok: true };
  }
  const { data: taken } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (taken) return { ok: false, error: "That email is already in use", field: "email" };

  const { data: authUser, error } = await admin.auth.admin.createUser({
    email,
    password: DEFAULT_CREW_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name, role },
  });
  if (error || !authUser.user) return { ok: false, error: error?.message ?? "Could not create the user" };

  const { error: profErr } = await admin.from("profiles").upsert(
    { id: authUser.user.id, email, full_name, role, must_change_password: true },
    { onConflict: "id" },
  );
  if (profErr) {
    await admin.auth.admin.deleteUser(authUser.user.id);
    return { ok: false, error: profErr.message };
  }

  revalidatePath("/hr/settings", "layout");
  return { ok: true };
}

/**
 * Reset a user's password back to the default (`crew-2026`).
 * When [forceChange] is true the user must set their own password on their next
 * login (must_change_password); when false they keep signing in with the
 * default password. Crew can change their own password anytime in me.machimoto.
 */
export async function resetUserPassword(
  userId: string,
  forceChange: boolean,
): Promise<ActionResult & { password?: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("is_owner")
    .eq("id", userId)
    .maybeSingle();
  if (!target) return { ok: false, error: "User not found" };
  if (target.is_owner)
    return { ok: false, error: "Cannot reset the account owner's password" };

  const admin = serviceClient();
  const { error } = await admin.auth.admin.updateUserById(userId, {
    password: DEFAULT_CREW_PASSWORD,
  });
  if (error) return { ok: false, error: error.message };

  await admin
    .from("profiles")
    .update({ must_change_password: forceChange })
    .eq("id", userId);

  revalidatePath("/settings", "layout");
  return { ok: true, password: DEFAULT_CREW_PASSWORD };
}

export async function setUserRole(userId: string, role: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  // Guard: account owner role cannot be changed
  const { data: target } = await supabase.from("profiles").select("is_owner").eq("id", userId).maybeSingle();
  if (target?.is_owner) return { ok: false, error: "Cannot change the role of the account owner" };

  // Verify role exists
  const { data: roleData } = await supabase.from("roles").select("name").eq("name", role).maybeSingle();
  if (!roleData) return { ok: false, error: "Role not found" };

  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings", "layout");
  return { ok: true };
}

/**
 * Revoke a user's system access: their login is banned and marked revoked, so
 * they can no longer sign in to either app. The user, and the employee record,
 * are kept, so history still names them.
 */
export async function revokeUserAccess(userId: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SETTINGS_ROLES)) return { ok: false, error: "No permission" };
  if (userId === profile.id) return { ok: false, error: "You can't revoke your own access" };

  const supabase = await createClient();

  const { data: target } = await supabase.from("profiles").select("is_owner").eq("id", userId).maybeSingle();
  if (!target) return { ok: false, error: "User not found" };
  if (target.is_owner) return { ok: false, error: "Cannot revoke the account owner" };

  // Unlink any employee pointing at this login, then revoke it. The user is
  // kept (banned, marked revoked) so their name stays on everything they
  // recorded; deleting them used to clear it everywhere (lib/user-access).
  await supabase.from("employees").update({ user_id: null, updated_by: profile.id }).eq("user_id", userId);

  const admin = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { error } = await revokeLogin(admin, userId);
  if (error) return { ok: false, error };

  revalidatePath("/settings", "layout");
  revalidatePath("/hr", "layout");
  return { ok: true };
}
