-- Daily stock count formula (Settings > Daily stock count), versioned by
-- effective date like payroll / overtime settings.
--
--   expected closing = opening − sold ± each attribute
--   variance         = counted − expected closing
--
-- Opening and Sold are built in. Attributes (Purchase, R&D, Waste, ...) are
-- set per version, each one adding to or subtracting from the expected
-- closing. A count uses the version in effect on its count date (stored on the
-- count when it is created). Attribute quantities live in
-- daily_stock_count_items.adjustments as { key: qty }.

create table if not exists public.daily_count_formulas (
  id uuid primary key default gen_random_uuid(),
  effective_date date not null unique,
  -- [{ "key": "purchase", "label": "Purchase", "sign": "add" | "subtract" }]
  attributes jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.daily_count_formulas enable row level security;
drop policy if exists "daily_count_formulas read" on public.daily_count_formulas;
create policy "daily_count_formulas read" on public.daily_count_formulas
  for select to authenticated using (true);
drop policy if exists "daily_count_formulas write" on public.daily_count_formulas;
create policy "daily_count_formulas write" on public.daily_count_formulas
  for all to authenticated
  using (public.is_admin() or public.has_permission('daily_stock_counts:edit'))
  with check (public.is_admin() or public.has_permission('daily_stock_counts:edit'));

alter table public.daily_stock_counts
  add column if not exists formula_id uuid references public.daily_count_formulas(id);
alter table public.daily_stock_count_items
  add column if not exists adjustments jsonb not null default '{}'::jsonb;

-- The formula the counts have used so far: Purchase (the old "Received"),
-- R&D and Waste.
-- Effective from the first daily count (or today when there is none).
insert into public.daily_count_formulas (effective_date, attributes)
select coalesce((select min(count_date) from public.daily_stock_counts), current_date),
       '[{"key":"received","label":"Purchase","sign":"add"},
         {"key":"rnd","label":"R&D","sign":"subtract"},
         {"key":"waste","label":"Waste","sign":"subtract"}]'::jsonb
 where not exists (select 1 from public.daily_count_formulas);

update public.daily_stock_counts
   set formula_id = (select id from public.daily_count_formulas order by effective_date limit 1)
 where formula_id is null;

-- Existing quantities move into adjustments (the old columns stay, unused).
update public.daily_stock_count_items
   set adjustments = jsonb_strip_nulls(jsonb_build_object(
         'received', received_qty,
         'rnd', rnd_qty,
         'waste', waste_qty))
 where adjustments = '{}'::jsonb
   and (received_qty is not null or rnd_qty is not null or waste_qty is not null);
