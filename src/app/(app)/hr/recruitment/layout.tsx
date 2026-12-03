import { notFound } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";

/** Recruitment is a module a tenant may not have. */
export default async function RecruitmentLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "recruitment")) notFound();
  return <>{children}</>;
}
