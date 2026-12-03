-- HR data was readable by every signed-in user ("select using true"): a crew
-- login with no HR permission could pull everyone's salary, bank account,
-- national ID, payslips and all job candidates straight from the API, even
-- though the back office hides those pages. Reads now need an HR permission,
-- except that a crew still reads their own record and their own confirmed
-- payslips (the crew app).
--
-- Also: a few value checks that only the app enforced.
-- Safe to run more than once.
--
-- The permission functions are called as "(select fn())" in every policy so
-- Postgres works them out once per query, not once per row.

-- Who may read HR records: admin, the owner, anyone with an employees
-- permission, and whoever manages users (the Users page shows who is crew).
create or replace function public.can_read_hr()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.is_admin()
      or exists (select 1 from public.profiles where id = auth.uid() and is_owner)
      or public.has_permission('employees:read')
      or public.has_permission('employees:write')
      or public.has_permission('employees:access')
      or public.has_permission('employees:compensation')
      or public.has_permission('settings:roles');
$$;

-- The signed-in user's own crew record, if they are crew. Security definer so
-- policies on other tables can use it without reading employees through RLS.
create or replace function public.my_employee_id()
returns uuid
language sql
stable
security definer
set search_path to 'public'
as $$
  select id from public.employees where user_id = auth.uid() and deleted_at is null limit 1;
$$;

grant execute on function public.can_read_hr() to authenticated;
grant execute on function public.my_employee_id() to authenticated;

-- Crew records: HR, or your own.
drop policy if exists "employees read authenticated" on public.employees;
drop policy if exists "employees read hr or self" on public.employees;
create policy "employees read hr or self" on public.employees
  for select to authenticated
  using ((select public.can_read_hr()) or user_id = auth.uid());

-- Payslips: HR, or your own once the run is confirmed.
drop policy if exists "ps read authenticated" on public.payslips;
drop policy if exists "payslips read hr or own confirmed" on public.payslips;
create policy "payslips read hr or own confirmed" on public.payslips
  for select to authenticated
  using (
    (select public.can_read_hr())
    or (
      employee_id = (select public.my_employee_id())
      and exists (select 1 from public.payroll_runs r where r.id = run_id and r.status = 'finalized')
    )
  );

drop policy if exists "psl read authenticated" on public.payslip_lines;
drop policy if exists "payslip_lines read hr or own confirmed" on public.payslip_lines;
create policy "payslip_lines read hr or own confirmed" on public.payslip_lines
  for select to authenticated
  using (
    (select public.can_read_hr())
    or exists (
      select 1
      from public.payslips p
      join public.payroll_runs r on r.id = p.run_id
      where p.id = payslip_id
        and p.employee_id = (select public.my_employee_id())
        and r.status = 'finalized'
    )
  );

-- One-time payroll adjustments and recruitment: HR only.
drop policy if exists "payroll_adjustments read" on public.payroll_adjustments;
drop policy if exists "payroll_adjustments read hr" on public.payroll_adjustments;
create policy "payroll_adjustments read hr" on public.payroll_adjustments
  for select to authenticated using ((select public.can_read_hr()));

drop policy if exists "candidates staff read" on public.candidates;
drop policy if exists "candidates read hr" on public.candidates;
create policy "candidates read hr" on public.candidates
  for select to authenticated using ((select public.can_read_hr()));

drop policy if exists "candidate_comments staff read" on public.candidate_comments;
drop policy if exists "candidate_comments read hr" on public.candidate_comments;
create policy "candidate_comments read hr" on public.candidate_comments
  for select to authenticated using ((select public.can_read_hr()));

drop policy if exists "candidate_events staff read" on public.candidate_events;
drop policy if exists "candidate_events read hr" on public.candidate_events;
create policy "candidate_events read hr" on public.candidate_events
  for select to authenticated using ((select public.can_read_hr()));

-- Value checks. NOT VALID: new and changed rows are checked, existing rows are
-- left as they are, so this cannot fail on old data.
alter table public.overtime_requests drop constraint if exists overtime_requests_hours_nonnegative;
alter table public.overtime_requests add constraint overtime_requests_hours_nonnegative check (hours >= 0) not valid;

alter table public.attendance drop constraint if exists attendance_break_minutes_nonnegative;
alter table public.attendance add constraint attendance_break_minutes_nonnegative check (break_minutes >= 0) not valid;

alter table public.employees drop constraint if exists employees_basic_salary_nonnegative;
alter table public.employees add constraint employees_basic_salary_nonnegative check (basic_salary is null or basic_salary >= 0) not valid;

alter table public.payroll_settings_versions drop constraint if exists payroll_settings_versions_days_check;
alter table public.payroll_settings_versions add constraint payroll_settings_versions_days_check
  check (cutoff_start_day between 1 and 31 and cutoff_end_day between 1 and 31 and payday between 1 and 31) not valid;
