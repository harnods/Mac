import { notFound } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";

/** The Telegram purchasing bot is a module a tenant may not have. */
export default async function TelegramLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "telegram")) notFound();
  return <>{children}</>;
}
