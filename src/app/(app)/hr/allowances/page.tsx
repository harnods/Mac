import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, FilterBar, Page, UrlSearchInput } from "@/pixel";
import { AllowancesManager, type ComponentRow } from "@/components/employees/allowances-manager";
import { AddPayrollComponentButton } from "@/components/employees/add-payroll-component-button";
import type { Allowance, PayrollComponentVersion } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function PayrollComponentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Payroll components" actions={perms.create ? <AddPayrollComponentButton today={today} /> : undefined}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  const [{ data: comps }, { data: vers }] = await Promise.all([
    supabase.from("allowances").select("id,name,type,is_default,updated_by,updated_at").order("is_default", { ascending: false }).order("name"),
    supabase.from("payroll_component_versions").select("id,component_id,effective_date,amount,rate_unit,formula_basis,formula_rate,created_by,created_at").order("effective_date", { ascending: true }),
  ]);

  const components = (comps ?? []) as Allowance[];
  const versions = (vers ?? []) as PayrollComponentVersion[];
  const all: ComponentRow[] = components.map((component) => ({
    component,
    versions: versions.filter((v) => v.component_id === component.id),
  }));
  const needle = q.trim().toLowerCase();
  const items = needle ? all.filter((r) => r.component.name.toLowerCase().includes(needle)) : all;

  return (
    <Page
      title="Payroll components"
      actions={perms.create ? <AddPayrollComponentButton today={today} /> : undefined}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {all.length === 0 ? (
          <EmptyState
            title="No payroll components"
            description="Payroll components will appear here."
            action={perms.create ? <AddPayrollComponentButton today={today} variant="secondary" /> : undefined}
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <FilterBar right={<UrlSearchInput label="Search payroll components" />} />
            </Suspense>
            {items.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/hr/allowances">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <AllowancesManager items={items} canEdit={perms.edit} canDelete={perms.delete} today={today} />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
