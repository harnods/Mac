-- Sales per variant (owner, 2026-12-05; variants step 4). A sales entry line
-- names the variant it sold (Americano - Iced) and keeps the price it sold
-- for, so the sales report shows each variant and the revenue at the price of
-- the day, not today's selling price.
--
--   * variant_id: null for a product without variants (and for lines recorded
--     before variants). A deleted variant leaves the line on its product.
--   * unit_price: the selling price per unit at the time; null on older lines,
--     which the report prices at the product's current selling price.

alter table public.sales_entry_items
  add column if not exists variant_id uuid references public.product_variants(id) on delete set null,
  add column if not exists unit_price numeric(14, 2) check (unit_price is null or unit_price >= 0);

create index if not exists sales_entry_items_variant_idx on public.sales_entry_items (variant_id);

notify pgrst, 'reload schema';
