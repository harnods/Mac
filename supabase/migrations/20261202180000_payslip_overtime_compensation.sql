-- Which overtime setting (rate per job level) a payslip's overtime was paid
-- from. Set by Run payroll when the payslip has overtime. An overtime setting
-- that a payroll run has used can't be deleted (on delete restrict).
alter table public.payslips
  add column if not exists overtime_compensation_id uuid
    references public.overtime_compensations(id) on delete restrict;

create index if not exists payslips_overtime_compensation_id_idx
  on public.payslips (overtime_compensation_id);

-- Backfill existing payslips with overtime: the setting for the crew's job
-- level (runs didn't record it before).
update public.payslips ps
set overtime_compensation_id = oc.id
from public.employees e
join public.overtime_compensations oc on oc.job_level_id = e.job_level_id
where ps.employee_id = e.id
  and ps.overtime_hours > 0
  and ps.overtime_compensation_id is null;
