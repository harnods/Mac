-- Short running numbers for records (Stock count #10090 instead of the
-- long #E7B6-DFAE taken from the uuid). One sequence per record type, from
-- 10001; existing rows are numbered in the order they were created.

-- stock_counts
create sequence if not exists public.stock_counts_number_seq start 10001;
alter table public.stock_counts add column if not exists number bigint;
update public.stock_counts r set number = n.num
from (select id, 10000 + row_number() over (order by created_at, id) as num from public.stock_counts) n
where r.id = n.id and r.number is null;
select setval('public.stock_counts_number_seq', greatest(coalesce((select max(number) from public.stock_counts), 10000), 10000) + 1, false);
alter table public.stock_counts
  alter column number set default nextval('public.stock_counts_number_seq'),
  alter column number set not null;
alter sequence public.stock_counts_number_seq owned by public.stock_counts.number;
create unique index if not exists stock_counts_number_key on public.stock_counts (number);

-- daily_stock_counts
create sequence if not exists public.daily_stock_counts_number_seq start 10001;
alter table public.daily_stock_counts add column if not exists number bigint;
update public.daily_stock_counts r set number = n.num
from (select id, 10000 + row_number() over (order by created_at, id) as num from public.daily_stock_counts) n
where r.id = n.id and r.number is null;
select setval('public.daily_stock_counts_number_seq', greatest(coalesce((select max(number) from public.daily_stock_counts), 10000), 10000) + 1, false);
alter table public.daily_stock_counts
  alter column number set default nextval('public.daily_stock_counts_number_seq'),
  alter column number set not null;
alter sequence public.daily_stock_counts_number_seq owned by public.daily_stock_counts.number;
create unique index if not exists daily_stock_counts_number_key on public.daily_stock_counts (number);

-- prep_orders
create sequence if not exists public.prep_orders_number_seq start 10001;
alter table public.prep_orders add column if not exists number bigint;
update public.prep_orders r set number = n.num
from (select id, 10000 + row_number() over (order by created_at, id) as num from public.prep_orders) n
where r.id = n.id and r.number is null;
select setval('public.prep_orders_number_seq', greatest(coalesce((select max(number) from public.prep_orders), 10000), 10000) + 1, false);
alter table public.prep_orders
  alter column number set default nextval('public.prep_orders_number_seq'),
  alter column number set not null;
alter sequence public.prep_orders_number_seq owned by public.prep_orders.number;
create unique index if not exists prep_orders_number_key on public.prep_orders (number);

-- sales_entries
create sequence if not exists public.sales_entries_number_seq start 10001;
alter table public.sales_entries add column if not exists number bigint;
update public.sales_entries r set number = n.num
from (select id, 10000 + row_number() over (order by created_at, id) as num from public.sales_entries) n
where r.id = n.id and r.number is null;
select setval('public.sales_entries_number_seq', greatest(coalesce((select max(number) from public.sales_entries), 10000), 10000) + 1, false);
alter table public.sales_entries
  alter column number set default nextval('public.sales_entries_number_seq'),
  alter column number set not null;
alter sequence public.sales_entries_number_seq owned by public.sales_entries.number;
create unique index if not exists sales_entries_number_key on public.sales_entries (number);

-- purchases
create sequence if not exists public.purchases_number_seq start 10001;
alter table public.purchases add column if not exists number bigint;
update public.purchases r set number = n.num
from (select id, 10000 + row_number() over (order by created_at, id) as num from public.purchases) n
where r.id = n.id and r.number is null;
select setval('public.purchases_number_seq', greatest(coalesce((select max(number) from public.purchases), 10000), 10000) + 1, false);
alter table public.purchases
  alter column number set default nextval('public.purchases_number_seq'),
  alter column number set not null;
alter sequence public.purchases_number_seq owned by public.purchases.number;
create unique index if not exists purchases_number_key on public.purchases (number);

-- purchase_requests
create sequence if not exists public.purchase_requests_number_seq start 10001;
alter table public.purchase_requests add column if not exists number bigint;
update public.purchase_requests r set number = n.num
from (select id, 10000 + row_number() over (order by created_at, id) as num from public.purchase_requests) n
where r.id = n.id and r.number is null;
select setval('public.purchase_requests_number_seq', greatest(coalesce((select max(number) from public.purchase_requests), 10000), 10000) + 1, false);
alter table public.purchase_requests
  alter column number set default nextval('public.purchase_requests_number_seq'),
  alter column number set not null;
alter sequence public.purchase_requests_number_seq owned by public.purchase_requests.number;
create unique index if not exists purchase_requests_number_key on public.purchase_requests (number);

-- stock_adjustments: one number per adjustment (its rows share a batch_id).
create sequence if not exists public.stock_adjustments_number_seq start 10001;
alter table public.stock_adjustments add column if not exists number bigint;
update public.stock_adjustments r set number = n.num
from (
  select batch_id, 10000 + row_number() over (order by min(created_at), batch_id) as num
  from public.stock_adjustments group by batch_id
) n
where r.batch_id = n.batch_id and r.number is null;
select setval('public.stock_adjustments_number_seq', greatest(coalesce((select max(number) from public.stock_adjustments), 10000), 10000) + 1, false);
alter table public.stock_adjustments alter column number set not null;
alter sequence public.stock_adjustments_number_seq owned by public.stock_adjustments.number;
create index if not exists stock_adjustments_number_idx on public.stock_adjustments (number);

-- The next adjustment number (the app takes one per save for all its rows).
create or replace function public.next_stock_adjustment_number()
returns bigint
language sql
security definer
set search_path = public
as $$ select nextval('public.stock_adjustments_number_seq') $$;
revoke all on function public.next_stock_adjustment_number() from public;
grant execute on function public.next_stock_adjustment_number() to authenticated;
