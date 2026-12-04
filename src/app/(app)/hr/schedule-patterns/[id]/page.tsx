import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { getRosterPattern } from "@/app/actions/schedule";
import { Page } from "@/pixel";
import { RosterBuilder } from "@/components/employees/roster-builder";

export const dynamic = "force-dynamic";

export default async function EditSchedulePatternPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!can(profile, P.EMPLOYEES_EDIT)) redirect("/hr/schedule-patterns");

  const detail = await getRosterPattern(id);
  if (!detail) notFound();

  const supabase = await createClient();

  // Only currently-active crew (not resigned / inactive).
  const crewQuery = supabase
    .from("employees")
    .select("id,name,photo_url")
    .is("deleted_at", null)
    .is("termination_date", null)
    .eq("active", true)
    .order("name");

  const [{ data: crewData }, { data: shiftRows }] = await Promise.all([
    crewQuery,
    supabase.from("shifts").select("id,name,start_time,end_time,active,color").order("start_time", { nullsFirst: true }),
  ]);

  const crew = (crewData ?? []) as { id: string; name: string; photo_url: string | null }[];
  const shifts = (shiftRows ?? []) as { id: string; name: string; start_time: string | null; end_time: string | null; active: boolean }[];

  const initialCells: Record<string, string> = {};
  for (const c of detail.cells) {
    if (c.shiftId) initialCells[`${c.employeeId}|${c.weekday}`] = c.shiftId;
  }

  return (
    <Page title="Edit shift schedule" breadcrumb={[{ label: "Schedule patterns", href: "/hr/schedule-patterns" }]}>
      <RosterBuilder
        crew={crew}
        shifts={shifts}
        patternId={detail.id}
        initialName={detail.name ?? ""}
        initialEffective={detail.effective_date}
        initialCells={initialCells}
      />
    </Page>
  );
}
