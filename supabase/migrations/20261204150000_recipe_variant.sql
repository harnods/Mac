-- Recipe per variant (owner, 2026-12-04): a product variant (Iced, Large) can
-- have its own recipe. A variant without one uses the product's recipe.
-- A product still has at most one product recipe (variant_id null), and a
-- variant at most one recipe.

alter table public.recipes
  add column if not exists variant_id uuid references public.product_variants(id) on delete cascade;

alter table public.recipes drop constraint if exists recipes_product_id_unique;
create unique index if not exists recipes_product_id_unique
  on public.recipes (product_id) where variant_id is null;
create unique index if not exists recipes_variant_id_unique
  on public.recipes (variant_id) where variant_id is not null;
