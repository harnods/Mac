-- Crew left out of one payroll period (owner, 2026-12-05): before confirming,
-- an admin can remove a crew from the run (and add them back). A removed crew
-- gets no payslip for that period; a re-run keeps them out.
create table if not exists public.payroll_exclusions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  anchor_year int not null,
  anchor_month int not null, -- 0-11
  employee_id uuid not null references public.employees(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint payroll_exclusions_period_crew_key unique (tenant_id, anchor_year, anchor_month, employee_id)
);
create index if not exists payroll_exclusions_tenant_id_idx on public.payroll_exclusions (tenant_id);

alter table public.payroll_exclusions enable row level security;

drop policy if exists tenant_isolation on public.payroll_exclusions;
create policy tenant_isolation on public.payroll_exclusions as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));

drop policy if exists "payroll_exclusions read hr" on public.payroll_exclusions;
create policy "payroll_exclusions read hr" on public.payroll_exclusions
  for select to authenticated using ((select public.can_read_hr()));

drop policy if exists "payroll_exclusions write" on public.payroll_exclusions;
create policy "payroll_exclusions write" on public.payroll_exclusions
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('employees:write')))
  with check ((select public.is_admin()) or (select public.has_permission('employees:write')));

notify pgrst, 'reload schema';
