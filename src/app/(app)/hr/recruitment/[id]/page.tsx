import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Page } from "@/pixel";
import { getPositionDetail, getHireComponents } from "@/app/actions/recruitment";
import { HiringPipeline } from "@/components/recruitment/hiring-pipeline";

export const dynamic = "force-dynamic";

export default async function RecruitmentPositionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  if (!perms.view && perms.create) redirect("/hr/recruitment");

  const [data, hireComponents] = await Promise.all([getPositionDetail(id), getHireComponents()]);
  if (!data) notFound();
  const { position, candidates } = data;

  return (
    <Page title={position.name} breadcrumb={[{ label: "Recruitment", href: "/hr/recruitment" }]}>
      <HiringPipeline
        candidates={candidates}
        canCreate={perms.create}
        canEdit={perms.edit}
        openingId={position.id}
        hireComponents={hireComponents}
        summary={`${position.department ?? "—"} · ${candidates.length} candidate${candidates.length === 1 ? "" : "s"}`}
      />
    </Page>
  );
}
