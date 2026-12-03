-- The rest of the HR tables were still readable by every signed-in user.
-- After 20261203180000 (salaries, payslips, candidates), this closes them too:
--   * attendance, schedules, overtime requests: HR, or your own rows;
--   * HR master data and settings the crew app needs (shifts, attendance and
--     payroll settings, overtime settings, payroll components, departments,
--     job positions/levels, employment types): HR, or any crew;
--   * payroll runs: HR, or a crew for confirmed runs (their payslip's period);
--   * schedule patterns, schedule/pattern logs, job openings: HR only.
-- A login that is neither HR nor crew (e.g. a bar or kitchen admin account)
-- reads none of it. Safe to run more than once.

create or replace function public.is_crew_or_hr()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.can_read_hr() or public.my_employee_id() is not null;
$$;

grant execute on function public.is_crew_or_hr() to authenticated;

do $$
declare
  t text;
  p record;
  own_rows text[] := array['attendance', 'schedules', 'overtime_requests'];
  crew_or_hr text[] := array[
    'shifts', 'attendance_settings', 'overtime_compensations', 'overtime_compensation_versions',
    'payroll_settings', 'payroll_settings_versions', 'payroll_component_versions', 'allowances',
    'departments', 'job_positions', 'job_levels', 'employment_statuses'
  ];
  hr_only text[] := array['roster_patterns', 'roster_shifts', 'roster_pattern_logs', 'schedule_logs', 'job_openings'];
begin
  -- Drop every existing read policy on these tables (the old "using (true)"
  -- ones, and this migration's own from an earlier run).
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and cmd = 'SELECT'
      and tablename = any (own_rows || crew_or_hr || hr_only || array['payroll_runs'])
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;

  foreach t in array own_rows loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select public.can_read_hr()) or employee_id = (select public.my_employee_id()))',
      t || ' read hr or own', t);
  end loop;

  foreach t in array crew_or_hr loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select public.is_crew_or_hr()))',
      t || ' read hr or crew', t);
  end loop;

  foreach t in array hr_only loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select public.can_read_hr()))',
      t || ' read hr', t);
  end loop;
end $$;

create policy "payroll_runs read hr or confirmed for crew" on public.payroll_runs
  for select to authenticated
  using ((select public.can_read_hr()) or (status = 'finalized' and (select public.my_employee_id()) is not null));

-- These write policies are "for all", so they are also checked on every read.
-- They called is_admin() / has_permission() once per ROW; with reads no longer
-- open to everyone that made a crew's own schedule query scan slowly. Same
-- rule, worked out once per query.
do $$
declare
  p record;
begin
  for p in
    select * from (values
      ('schedules', 'schedules write'),
      ('roster_patterns', 'roster_patterns write'),
      ('roster_shifts', 'roster_shifts write'),
      ('roster_pattern_logs', 'rpl write'),
      ('schedule_logs', 'sl write'),
      ('payroll_adjustments', 'payroll_adjustments write'),
      ('job_openings', 'job_openings staff write'),
      ('candidates', 'candidates staff write'),
      ('candidate_comments', 'candidate_comments staff write'),
      ('candidate_events', 'candidate_events staff write')
    ) as v(tbl, pol)
  loop
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = p.tbl and policyname = p.pol) then
      execute format(
        'alter policy %I on public.%I using ((select public.is_admin()) or (select public.has_permission(''employees:write''))) with check ((select public.is_admin()) or (select public.has_permission(''employees:write'')))',
        p.pol, p.tbl);
    end if;
  end loop;
end $$;
