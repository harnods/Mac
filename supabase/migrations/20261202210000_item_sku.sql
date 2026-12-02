-- SKU: an optional stock-keeping code per item (shown first in Product info).
-- Unique (case-insensitive) among items that aren't deleted.
alter table public.items add column if not exists sku text;

create unique index if not exists items_sku_unique
  on public.items (lower(sku))
  where sku is not null and deleted_at is null;
