import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Revoked users are kept, not deleted: deleting the auth user cascaded to the
 * profile and cleared every "who" column (updated_by, created_by, …) that
 * pointed at it, wiping the person from history. Instead the auth user is
 * banned (no sign-in anywhere) and the profile is marked revoked_at.
 */
const BANNED = "876000h"; // ~100 years

/** Revoke a user's sign-in, keeping their profile (and so their name in history). */
export async function revokeLogin(admin: SupabaseClient, userId: string): Promise<{ error: string | null }> {
  const { error: banErr } = await admin.auth.admin.updateUserById(userId, { ban_duration: BANNED });
  if (banErr) return { error: banErr.message };
  const { error } = await admin.from("profiles").update({ revoked_at: new Date().toISOString() }).eq("id", userId);
  return { error: error?.message ?? null };
}

/** A revoked user with this email, if any: granting access again reuses them. */
export async function findRevokedByEmail(admin: SupabaseClient, email: string): Promise<{ id: string } | null> {
  const { data } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", email.trim())
    .not("revoked_at", "is", null)
    .maybeSingle();
  return (data as { id: string } | null) ?? null;
}

/** Give a revoked user access again: unban with a new password and clear revoked_at. */
export async function reactivateLogin(
  admin: SupabaseClient,
  userId: string,
  { password, profile }: { password: string; profile: Record<string, unknown> },
): Promise<{ error: string | null }> {
  const { error: authErr } = await admin.auth.admin.updateUserById(userId, { ban_duration: "none", password });
  if (authErr) return { error: authErr.message };
  const { error } = await admin.from("profiles").update({ ...profile, revoked_at: null }).eq("id", userId);
  return { error: error?.message ?? null };
}
