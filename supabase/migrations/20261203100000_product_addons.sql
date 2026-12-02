-- Which products an add-on can be added to, and for how much (+price per
-- product). Replaces "every add-on on every product at its own price".
create table if not exists public.product_addons (
  addon_id uuid not null references public.items(id) on delete cascade,
  product_id uuid not null references public.items(id) on delete cascade,
  price numeric not null default 0 check (price >= 0),
  created_at timestamptz not null default now(),
  primary key (addon_id, product_id),
  check (addon_id <> product_id)
);
create index if not exists product_addons_product_idx on public.product_addons (product_id);

alter table public.product_addons enable row level security;
drop policy if exists "product_addons read" on public.product_addons;
create policy "product_addons read" on public.product_addons for select to authenticated using (true);
drop policy if exists "product_addons write" on public.product_addons;
create policy "product_addons write" on public.product_addons for all to authenticated
  using (is_admin() or has_permission('products:create') or has_permission('products:edit'))
  with check (is_admin() or has_permission('products:create') or has_permission('products:edit'));

-- Order lines for an add-on remember the product it was added to.
alter table public.order_items add column if not exists addon_for_item_id uuid references public.items(id) on delete set null;
