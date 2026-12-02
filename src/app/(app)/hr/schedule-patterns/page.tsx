import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { updaterName } from "@/lib/format";
import { Button, Page } from "@/pixel";
import { Plus } from "@/pixel/icons";
import type { Updater } from "@/lib/supabase/types";
import { SchedulePatternsManager, type PatternRow, type PatternLog } from "@/components/employees/schedule-patterns-manager";

export const dynamic = "force-dynamic";

export default async function SchedulePatternsPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const newButton = perms.create ? (
    <Button href="/hr/schedule/new" leftIcon={<Plus size={20} aria-hidden="true" />}>
      New shift schedule
    </Button>
  ) : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Schedule patterns" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  const [{ data: patternData }, { data: logData }] = await Promise.all([
    supabase
      .from("roster_patterns")
      .select("id,name,effective_date,updated_at,updater:profiles!updated_by(full_name,email)")
      .order("effective_date", { ascending: false }),
    supabase
      .from("roster_pattern_logs")
      .select("id,pattern_id,action,changes,created_at,actor:profiles!actor_id(full_name,email)")
      .order("created_at", { ascending: false }),
  ]);

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  // The active pattern is the latest one whose effective date is on/before today.
  const activeId = ((patternData ?? []) as { id: string; effective_date: string }[])
    .filter((p) => p.effective_date <= today)
    .sort((a, b) => b.effective_date.localeCompare(a.effective_date))[0]?.id ?? null;

  const patterns: PatternRow[] = ((patternData ?? []) as unknown as {
    id: string; name: string | null; effective_date: string; updated_at: string | null; updater: Updater | null;
  }[]).map((p) => ({
    id: p.id,
    name: p.name,
    effective_date: p.effective_date,
    updatedAt: p.updated_at,
    updatedBy: p.updater ? updaterName(p.updater) : null,
    active: p.id === activeId,
  }));

  const logsByPattern: Record<string, PatternLog[]> = {};
  for (const l of (logData ?? []) as unknown as {
    id: string; pattern_id: string; action: string; changes: { label: string; from: string; to: string }[]; created_at: string; actor: Updater | null;
  }[]) {
    (logsByPattern[l.pattern_id] ??= []).push({
      id: l.id,
      action: l.action,
      changes: Array.isArray(l.changes) ? l.changes : [],
      createdAt: l.created_at,
      actor: l.actor ? updaterName(l.actor) : null,
    });
  }

  return (
    <Page title="Schedule patterns" actions={newButton}>
      <SchedulePatternsManager
        patterns={patterns}
        logsByPattern={logsByPattern}
        canCreate={perms.create}
        canEdit={perms.edit}
        canDelete={perms.delete}
      />
    </Page>
  );
}
