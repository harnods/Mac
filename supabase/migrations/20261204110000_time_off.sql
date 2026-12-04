-- Time off: policies (the kinds of leave a business gives) and requests (a
-- crew's leave for a date range, which HR approves).
--
-- Every tenant starts with two policies, Annual leave and Sick leave. Their
-- rules can be changed but they can't be renamed, deleted or switched off; a tenant adds its own
-- on top (marriage, maternity, bereavement, unpaid leave, ...).
--
-- A policy either gives a number of days every calendar year, tracked as a
-- balance (annual leave), or has no balance at all (sick leave). Its request
-- rules then say how a crew may ask: how far ahead, how many days at a time,
-- whether rostered days off are charged, and whether crew can ask themselves.
--
-- Balances are not stored. They are worked out from the policy and the crew's
-- requests (lib/time-off.ts), so changing a policy never leaves stale numbers.
-- Safe to run more than once.

-- ── 1. Policies ──────────────────────────────────────────────────────────────
create table if not exists public.time_off_policies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  name text not null,
  -- Short label for tight places (the schedule, exports): ANL, SCK.
  code text not null check (code ~ '^[A-Z0-9]{2,5}$'),
  -- Crew who join later are assigned to it automatically (see the trigger on
  -- employees below).
  default_for_new_crew boolean not null default false,
  is_default boolean not null default false,
  active boolean not null default true,
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint time_off_policies_name_key unique (tenant_id, name),
  constraint time_off_policies_code_key unique (tenant_id, code)
);
create index if not exists time_off_policies_tenant_id_idx on public.time_off_policies (tenant_id);

-- A policy's rules, effective dated (the same idea as overtime settings and
-- payroll components): changing the rules from a date adds a version, and the
-- earlier one stays as history. The version in effect on a leave's start date
-- decides how that leave is checked and paid.
create table if not exists public.time_off_policy_versions (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.time_off_policies(id) on delete cascade,
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  effective_date date not null,
  is_paid boolean not null default true,

  -- Balance
  allowance_type text not null default 'yearly' check (allowance_type in ('yearly', 'unlimited')),
  -- Days per calendar year. Null when unlimited.
  days numeric check (days is null or days > 0),
  -- Months of service before a crew can take it (annual leave: 12).
  min_service_months int not null default 0 check (min_service_months >= 0),
  -- First year: give only the share from the month the crew becomes eligible.
  prorate_first_year boolean not null default false,
  -- Unused days moved into the next year, at most this many. 0: none.
  carry_over_days int not null default 0 check (carry_over_days >= 0),
  -- Carried days lapse at the end of this month of the new year (3: 31 March).
  -- Null: they last the whole year.
  carry_over_expiry_months int check (carry_over_expiry_months between 1 and 12),

  -- Request rules
  -- Crew can ask for it in the crew app. Off: only HR records it.
  show_in_crew_app boolean not null default true,
  -- The most days one request may take (marriage leave: 3). Null: no cap.
  max_days_per_request int check (max_days_per_request is null or max_days_per_request > 0),
  -- How many days ahead a crew must ask, so the roster can be covered.
  min_notice_days int not null default 0 check (min_notice_days >= 0),
  -- Charge rostered days off inside the range too (maternity leave runs on
  -- calendar days). Off: only working days are charged.
  count_days_off boolean not null default false,
  -- Crew may ask for half a day (one date, charged as 0.5).
  allow_half_day boolean not null default false,

  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  constraint time_off_policy_versions_effective_key unique (policy_id, effective_date),
  constraint time_off_policy_versions_allowance_days_check check ((allowance_type = 'unlimited') = (days is null))
);
create index if not exists time_off_policy_versions_tenant_id_idx on public.time_off_policy_versions (tenant_id);

-- Who can take a policy: the crew assigned to it. HR assigns crew on the
-- policy form; a policy that is the default for new crew also picks up every
-- crew created after that.
create table if not exists public.time_off_policy_assignments (
  policy_id uuid not null references public.time_off_policies(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  created_at timestamptz not null default now(),
  primary key (policy_id, employee_id)
);
create index if not exists time_off_policy_assignments_tenant_id_idx on public.time_off_policy_assignments (tenant_id);
create index if not exists time_off_policy_assignments_employee_idx on public.time_off_policy_assignments (employee_id);

-- ── 2. Requests ──────────────────────────────────────────────────────────────
create table if not exists public.time_off_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  employee_id uuid not null references public.employees(id) on delete cascade,
  policy_id uuid not null references public.time_off_policies(id),
  start_date date not null,
  end_date date not null,
  -- Days charged, fixed when the request is saved: the range, minus the crew's
  -- rostered days off unless the policy counts them.
  days numeric not null default 0 check (days >= 0),
  -- Half of one day: start and end are the same date, charged as 0.5.
  half_day boolean not null default false,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  review_note text,
  requested_by uuid references public.profiles(id),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint time_off_requests_range_check check (end_date >= start_date),
  constraint time_off_requests_half_day_check check (not half_day or end_date = start_date)
);
create index if not exists time_off_requests_tenant_id_idx on public.time_off_requests (tenant_id);
create index if not exists time_off_requests_employee_idx on public.time_off_requests (employee_id, start_date);
create index if not exists time_off_requests_dates_idx on public.time_off_requests (start_date, end_date);
create index if not exists time_off_requests_policy_idx on public.time_off_requests (policy_id);

-- A manual change to one crew's balance on one policy: days added (opening
-- balance when a business starts using Superp mid-year, a reward) or taken
-- off (a correction). It counts in the calendar year of its date.
create table if not exists public.time_off_adjustments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  employee_id uuid not null references public.employees(id) on delete cascade,
  policy_id uuid not null references public.time_off_policies(id) on delete cascade,
  adjustment_date date not null,
  -- Positive adds to the balance, negative takes off.
  days numeric not null check (days <> 0),
  note text not null,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists time_off_adjustments_tenant_id_idx on public.time_off_adjustments (tenant_id);
create index if not exists time_off_adjustments_employee_idx on public.time_off_adjustments (employee_id, policy_id);

-- ── 3. Row level security ────────────────────────────────────────────────────
-- Same rules as the other HR tables (20261203190000): policies are read by HR
-- and by any crew; requests by HR, or by the crew they belong to. Writes need
-- an employees permission. The crew app writes a crew's own requests through
-- the service role, after its own checks (actions/crew-self.ts).
alter table public.time_off_policies enable row level security;
alter table public.time_off_requests enable row level security;
alter table public.time_off_policy_assignments enable row level security;
alter table public.time_off_policy_versions enable row level security;
alter table public.time_off_adjustments enable row level security;

drop policy if exists tenant_isolation on public.time_off_adjustments;
create policy tenant_isolation on public.time_off_adjustments as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));

drop policy if exists "time_off_adjustments read hr or own" on public.time_off_adjustments;
create policy "time_off_adjustments read hr or own" on public.time_off_adjustments
  for select to authenticated
  using ((select public.can_read_hr()) or employee_id = (select public.my_employee_id()));

drop policy if exists "time_off_adjustments write" on public.time_off_adjustments;
create policy "time_off_adjustments write" on public.time_off_adjustments
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('employees:write')))
  with check ((select public.is_admin()) or (select public.has_permission('employees:write')));

drop policy if exists tenant_isolation on public.time_off_policy_versions;
create policy tenant_isolation on public.time_off_policy_versions as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));

drop policy if exists "time_off_policy_versions read hr or crew" on public.time_off_policy_versions;
create policy "time_off_policy_versions read hr or crew" on public.time_off_policy_versions
  for select to authenticated using ((select public.is_crew_or_hr()));

drop policy if exists "time_off_policy_versions write" on public.time_off_policy_versions;
create policy "time_off_policy_versions write" on public.time_off_policy_versions
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('employees:write')))
  with check ((select public.is_admin()) or (select public.has_permission('employees:write')));

drop policy if exists tenant_isolation on public.time_off_policy_assignments;
create policy tenant_isolation on public.time_off_policy_assignments as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));

drop policy if exists "time_off_policy_assignments read hr or crew" on public.time_off_policy_assignments;
create policy "time_off_policy_assignments read hr or crew" on public.time_off_policy_assignments
  for select to authenticated using ((select public.is_crew_or_hr()));

drop policy if exists "time_off_policy_assignments write" on public.time_off_policy_assignments;
create policy "time_off_policy_assignments write" on public.time_off_policy_assignments
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('employees:write')))
  with check ((select public.is_admin()) or (select public.has_permission('employees:write')));

drop policy if exists tenant_isolation on public.time_off_policies;
create policy tenant_isolation on public.time_off_policies as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));
drop policy if exists tenant_isolation on public.time_off_requests;
create policy tenant_isolation on public.time_off_requests as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));

drop policy if exists "time_off_policies read hr or crew" on public.time_off_policies;
create policy "time_off_policies read hr or crew" on public.time_off_policies
  for select to authenticated using ((select public.is_crew_or_hr()));

drop policy if exists "time_off_requests read hr or own" on public.time_off_requests;
create policy "time_off_requests read hr or own" on public.time_off_requests
  for select to authenticated
  using ((select public.can_read_hr()) or employee_id = (select public.my_employee_id()));

drop policy if exists "time_off_policies write" on public.time_off_policies;
create policy "time_off_policies write" on public.time_off_policies
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('employees:write')))
  with check ((select public.is_admin()) or (select public.has_permission('employees:write')));

drop policy if exists "time_off_requests write" on public.time_off_requests;
create policy "time_off_requests write" on public.time_off_requests
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('employees:write')))
  with check ((select public.is_admin()) or (select public.has_permission('employees:write')));

-- ── 4. Default policies for every tenant ─────────────────────────────────────
-- Annual leave: 12 days a year after 12 months of service (the statutory
-- minimum), asked a week ahead so the roster can be covered. Sick leave: paid,
-- no cap, no notice. Both go to every crew the tenant has and to crew who join
-- later. Never touches a policy the tenant already has.
create or replace function public.seed_time_off_policies(p_tenant uuid)
returns void
language sql security definer
set search_path to 'public'
as $$
  with created as (
    insert into time_off_policies (tenant_id, name, code, default_for_new_crew, is_default)
    values
      (p_tenant, 'Annual leave', 'ANL', true, true),
      (p_tenant, 'Sick leave', 'SCK', true, true)
    on conflict (tenant_id, name) do nothing
    returning id, name
  ), versions as (
    -- In effect from the start of this year, so this year's leave can be recorded.
    insert into time_off_policy_versions
      (policy_id, tenant_id, effective_date, is_paid, allowance_type, days, min_service_months, min_notice_days)
    select c.id, p_tenant, date_trunc('year', current_date)::date, true,
           case c.name when 'Annual leave' then 'yearly' else 'unlimited' end,
           case c.name when 'Annual leave' then 12 end,
           case c.name when 'Annual leave' then 12 else 0 end,
           case c.name when 'Annual leave' then 7 else 0 end
      from created c
  )
  insert into time_off_policy_assignments (policy_id, employee_id, tenant_id)
  select c.id, e.id, p_tenant
    from created c
    join employees e on e.tenant_id = p_tenant and e.deleted_at is null
  on conflict do nothing;

  update time_off_policies set is_default = true
   where tenant_id = p_tenant and name in ('Annual leave', 'Sick leave') and not is_default;
$$;
revoke all on function public.seed_time_off_policies(uuid) from public, anon, authenticated;
grant execute on function public.seed_time_off_policies(uuid) to service_role;

-- A new tenant gets them the moment it is created (create_tenant, sign-up).
create or replace function public.tenants_seed_time_off()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
begin
  perform seed_time_off_policies(new.id);
  return new;
end $$;

drop trigger if exists tenants_seed_time_off on public.tenants;
create trigger tenants_seed_time_off after insert on public.tenants
  for each row execute function public.tenants_seed_time_off();

-- A new crew is assigned to every policy that is the default for new crew.
create or replace function public.employees_assign_default_time_off()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
begin
  insert into time_off_policy_assignments (policy_id, employee_id, tenant_id)
  select p.id, new.id, new.tenant_id
    from time_off_policies p
   where p.tenant_id = new.tenant_id and p.default_for_new_crew
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists employees_assign_default_time_off on public.employees;
create trigger employees_assign_default_time_off after insert on public.employees
  for each row execute function public.employees_assign_default_time_off();

-- Tenants that already exist.
select public.seed_time_off_policies(id) from public.tenants;
