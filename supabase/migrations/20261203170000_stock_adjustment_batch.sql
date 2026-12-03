-- Stock adjustments: one adjustment = everything saved together. Each item
-- is still its own row (it moves on hand on its own), but the rows of one
-- save share a batch_id, and the list / detail page show one adjustment per
-- batch. Old rows (saved before this) are grouped by who saved them, the
-- same direction, reason, note and date, each within 2 minutes of the last.
alter table public.stock_adjustments
  add column if not exists batch_id uuid;

with ordered as (
  select id, created_at,
         created_by, direction, reason, coalesce(note, '') as note, adjustment_date,
         lag(created_at) over w as prev_at
  from public.stock_adjustments
  where batch_id is null
  window w as (partition by created_by, direction, reason, coalesce(note, ''), adjustment_date order by created_at, id)
), marked as (
  select *, case when prev_at is null or created_at - prev_at > interval '2 minutes' then 1 else 0 end as starts
  from ordered
), grouped as (
  select *, sum(starts) over (partition by created_by, direction, reason, note, adjustment_date order by created_at, id) as grp
  from marked
), firsts as (
  select id, first_value(id) over (partition by created_by, direction, reason, note, adjustment_date, grp order by created_at, id) as batch
  from grouped
)
update public.stock_adjustments a
set batch_id = f.batch
from firsts f
where a.id = f.id;

alter table public.stock_adjustments
  alter column batch_id set default gen_random_uuid(),
  alter column batch_id set not null;

create index if not exists stock_adjustments_batch_idx on public.stock_adjustments (batch_id);
