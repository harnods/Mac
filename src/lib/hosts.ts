/**
 * The back office and the crew app are one deployment on two subdomains:
 * admin.<domain> and me.<domain> (Machimoto) or crew.<domain> (superp.app).
 * Set CREW_APP_URL / ADMIN_APP_URL per deployment to say where the other app
 * lives; without them the paths on the current host are used.
 */
export function isCrewHost(host: string): boolean {
  return host.startsWith("me.") || host.startsWith("crew.");
}

/** Where the crew app is, seen from `host`. */
export function crewAppUrl(host: string): string {
  if (isCrewHost(host)) return "/";
  if (process.env.CREW_APP_URL) return process.env.CREW_APP_URL;
  if (host.endsWith("machimoto.cafe")) return "https://me.machimoto.cafe"; // before the env var existed
  return "/me";
}

/** Where the back office is, seen from `host`. */
export function adminAppUrl(host: string): string {
  if (!isCrewHost(host)) return "/";
  return process.env.ADMIN_APP_URL ?? `https://admin.${host.split(".").slice(1).join(".")}`;
}
