-- Shift colour: each shift with hours gets one of six categorical colours, so
-- a schedule reads at a glance (owner, 2026-12-04). The app maps each key to a
-- Pixel chart category token (src/lib/shift-color.ts). Red and gray are left
-- out: red already means Day off, gray means no shift.
--
-- Day off / Unpaid / No schedule (no hours) keep no colour.

alter table public.shifts add column if not exists color text;

alter table public.shifts drop constraint if exists shifts_color_check;
alter table public.shifts add constraint shifts_color_check
  check (color is null or color in ('blue', 'teal', 'violet', 'orange', 'lime', 'pink'));

-- Existing shifts: cycle the colours per tenant, earliest start first.
with ranked as (
  select id, row_number() over (partition by tenant_id order by start_time, name) - 1 as n
  from public.shifts
  where start_time is not null and color is null
)
update public.shifts s
set color = (array['blue', 'teal', 'violet', 'orange', 'lime', 'pink'])[(r.n % 6) + 1]
from ranked r
where s.id = r.id;

-- A new shift with hours and no colour picked (the quick add in the schedule
-- builder, a new tenant's starter shifts) gets its tenant's least-used colour.
create or replace function public.shifts_default_color()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.color is null and new.start_time is not null then
    select p.c into new.color
    from unnest(array['blue', 'teal', 'violet', 'orange', 'lime', 'pink']) with ordinality as p(c, i)
    left join public.shifts s on s.tenant_id = new.tenant_id and s.color = p.c
    group by p.c, p.i
    order by count(s.id), p.i
    limit 1;
  end if;
  return new;
end;
$$;

drop trigger if exists shifts_default_color on public.shifts;
create trigger shifts_default_color
  before insert on public.shifts
  for each row execute function public.shifts_default_color();
