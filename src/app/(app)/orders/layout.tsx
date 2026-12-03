import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";

/** The Orders app is only there for tenants that have it. */
export default async function OrdersLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login?next=/orders");
  if (!hasModule(profile.modules, "orders")) notFound();
  return <>{children}</>;
}
