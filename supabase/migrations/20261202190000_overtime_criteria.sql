-- Overtime settings apply by criteria: department, job position, job level and
-- employment type, each optional (none = all crew). A crew gets the matching
-- setting with the most criteria (ties: position, level, department, type).
alter table public.overtime_compensations
  add column if not exists department_id uuid references public.departments(id) on delete restrict,
  add column if not exists job_position_id uuid references public.job_positions(id) on delete restrict,
  add column if not exists employment_status_id uuid references public.employment_statuses(id) on delete restrict;

-- No two settings with exactly the same criteria.
create unique index if not exists overtime_compensations_criteria_key
  on public.overtime_compensations (
    coalesce(department_id, '00000000-0000-0000-0000-000000000000'),
    coalesce(job_position_id, '00000000-0000-0000-0000-000000000000'),
    coalesce(job_level_id, '00000000-0000-0000-0000-000000000000'),
    coalesce(employment_status_id, '00000000-0000-0000-0000-000000000000')
  );
