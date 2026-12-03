import { notFound } from "next/navigation";
import { isPlatformAdmin } from "@/lib/platform";

export const dynamic = "force-dynamic";

/** The platform console exists only for platform admins; everyone else gets a 404. */
export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  if (!(await isPlatformAdmin())) notFound();
  return <>{children}</>;
}
