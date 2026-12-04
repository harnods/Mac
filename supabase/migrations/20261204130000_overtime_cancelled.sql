-- Overtime requests are decided once (owner, 2026-12-04): pending can be
-- approved or rejected, an approved one can only be cancelled, and rejected
-- or cancelled is final. "cancelled" is the new status for an approved
-- request that is called off; payroll counts only approved hours.

alter table public.overtime_requests drop constraint if exists overtime_requests_status_check;
alter table public.overtime_requests add constraint overtime_requests_status_check
  check (status in ('pending', 'approved', 'rejected', 'cancelled'));
