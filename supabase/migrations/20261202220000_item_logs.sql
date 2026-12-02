-- Activity log per item (products, ingredients, assets, prep items): who
-- created or changed what, field by field. Written by a trigger on items, so
-- every path (forms, bulk edits, imports, the Telegram bot) is covered. Stock
-- figures (on_hand, reserved, costs from purchases) aren't logged here: the
-- stock ledger already tracks them.

create table if not exists public.item_logs (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  action text not null check (action in ('created', 'updated', 'deleted', 'restored')),
  -- { field: [old, new] } for the fields that changed.
  changes jsonb not null default '{}'::jsonb,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists item_logs_item_idx on public.item_logs (item_id, created_at desc);

alter table public.item_logs enable row level security;
drop policy if exists "item_logs read" on public.item_logs;
create policy "item_logs read" on public.item_logs for select to authenticated using (true);

create or replace function public.log_item_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  tracked text[] := array[
    'name', 'sku', 'description', 'brand', 'category_id', 'location_id', 'unit', 'status',
    'product_kind', 'is_sellable', 'sell_price', 'is_addon', 'station', 'image_url',
    'purchase_unit', 'purchase_unit_qty', 'default_purchase_cost', 'default_purchase_cost_unit'
  ];
  f text;
  o jsonb;
  n jsonb;
  diff jsonb := '{}'::jsonb;
  act text;
begin
  if tg_op = 'INSERT' then
    insert into public.item_logs (item_id, action, actor_id)
    values (new.id, 'created', coalesce(new.updated_by, new.created_by));
    return new;
  end if;

  o := to_jsonb(old);
  n := to_jsonb(new);
  foreach f in array tracked loop
    if (o -> f) is distinct from (n -> f) then
      diff := diff || jsonb_build_object(f, jsonb_build_array(o -> f, n -> f));
    end if;
  end loop;

  if old.deleted_at is null and new.deleted_at is not null then
    act := 'deleted';
  elsif old.deleted_at is not null and new.deleted_at is null then
    act := 'restored';
  elsif diff <> '{}'::jsonb then
    act := 'updated';
  else
    return new; -- nothing worth logging (stock, costs, audit columns)
  end if;

  insert into public.item_logs (item_id, action, changes, actor_id)
  values (new.id, act, diff, new.updated_by);
  return new;
end
$$;

drop trigger if exists items_log on public.items;
create trigger items_log
  after insert or update on public.items
  for each row execute function public.log_item_change();
