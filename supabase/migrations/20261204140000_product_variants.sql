-- Product variants (owner, 2026-12-04): a product can have up to three
-- attributes (Temperature: Hot / Iced, Size: Small / Large), and every
-- combination of their options is a variant (Hot Small, Hot Large, Iced
-- Small, Iced Large), so one product is sold in many ways without separate
-- SKUs. All of it is optional per product:
--
--   * price: one price for every variant (the product's selling price), or a
--     price per variant (items.variant_price_each);
--   * a variant can be switched off (Hot Kids is not sold);
--   * a variant's own recipe comes later (recipes.variant_id); without one it
--     uses the product's recipe.
--
-- A product without options sells exactly as before.

create table if not exists public.product_options (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  product_id uuid not null references public.items(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists product_options_tenant_id_idx on public.product_options (tenant_id);
create index if not exists product_options_product_idx on public.product_options (product_id);

create table if not exists public.product_option_values (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  option_id uuid not null references public.product_options(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists product_option_values_tenant_id_idx on public.product_option_values (tenant_id);
create index if not exists product_option_values_option_idx on public.product_option_values (option_id);

-- One row per combination: the value ids, sorted, one per option.
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  product_id uuid not null references public.items(id) on delete cascade,
  value_ids uuid[] not null check (cardinality(value_ids) between 1 and 3),
  -- Its own price, used when the product prices per variant.
  price numeric(14, 2) check (price is null or price >= 0),
  is_active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_variants_combination_key unique (product_id, value_ids)
);
create index if not exists product_variants_tenant_id_idx on public.product_variants (tenant_id);

-- One price for every variant (false), or a price per variant (true).
alter table public.items add column if not exists variant_price_each boolean not null default false;

alter table public.product_options enable row level security;
alter table public.product_option_values enable row level security;
alter table public.product_variants enable row level security;

do $$
declare t text;
begin
  foreach t in array array['product_options', 'product_option_values', 'product_variants'] loop
    execute format('drop policy if exists tenant_isolation on public.%I', t);
    execute format(
      'create policy tenant_isolation on public.%I as restrictive for all to public '
      'using (tenant_id = (select public.current_tenant_id())) '
      'with check (tenant_id = (select public.current_tenant_id()))', t);
    execute format('drop policy if exists "%s read" on public.%I', t, t);
    execute format('create policy "%s read" on public.%I for select to authenticated using (true)', t, t);
    execute format('drop policy if exists "%s write" on public.%I', t, t);
    execute format(
      'create policy "%s write" on public.%I for all to authenticated '
      'using (is_admin() or has_permission(''products:create'') or has_permission(''products:edit'')) '
      'with check (is_admin() or has_permission(''products:create'') or has_permission(''products:edit''))', t, t);
  end loop;
end $$;
