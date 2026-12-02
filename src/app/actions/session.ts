"use server";

import { getRealProfile } from "@/lib/auth";

/**
 * Right after sign-in: is this account still allowed in? A crew who has left
 * (resigned past their last day, or inactive) is no longer a user.
 */
export async function signInBlockedReason(): Promise<string | null> {
  const profile = await getRealProfile();
  if (profile?.crewLeft) return "This account is no longer active. Ask an admin if you think this is a mistake.";
  return null;
}
