"use server";

import { getRealProfile } from "@/lib/auth";

const NO_LONGER_ACTIVE = "This account is no longer active. Ask an admin if you think this is a mistake.";

/**
 * Right after sign-in: is this account still allowed in? A crew who has left
 * (resigned past their last day, or inactive) is no longer a user.
 */
export async function signInBlockedReason(): Promise<string | null> {
  const profile = await getRealProfile();
  if (profile?.crewLeft || profile?.revoked_at) return NO_LONGER_ACTIVE;
  return null;
}

/**
 * The signed-in user's effective app access (lib/auth): back office from their
 * role, crew app for crew. Used by the login page to pick where to land.
 */
export async function signInAccess(): Promise<{ backoffice: boolean; crew: boolean; mustChangePassword: boolean }> {
  const profile = await getRealProfile();
  return {
    backoffice: !!profile?.access_backoffice,
    crew: !!profile?.access_crew,
    mustChangePassword: !!profile?.must_change_password,
  };
}

/** The sign-in error to show: a revoked (banned) login reads as no longer active. */
export async function signInErrorMessage(message: string): Promise<string> {
  return /banned/i.test(message) ? NO_LONGER_ACTIVE : message;
}

