-- Purchase orders. A purchase is now a purchase order to one supplier: made
-- from the approved items of purchase requests (one order per supplier) or by
-- hand, ordered first and received later. Receiving records what came in and
-- its cost, and only then adds the stock. Purchases recorded before this were
-- bought and stocked at once, so they are received orders.

alter table public.purchases
  add column if not exists status text not null default 'received',
  add column if not exists received_on date,
  add column if not exists received_by uuid references public.profiles(id) on delete set null;

alter table public.purchases drop constraint if exists purchases_status_check;
alter table public.purchases
  add constraint purchases_status_check check (status in ('ordered', 'received', 'cancelled'));

update public.purchases set received_on = transaction_date where status = 'received' and received_on is null;

-- The qty ordered, and the qty received (null until the order is received).
alter table public.purchase_items
  add column if not exists qty_ordered numeric,
  add column if not exists request_item_id uuid references public.purchase_request_items(id) on delete set null;

update public.purchase_items set qty_ordered = qty_purchased where qty_ordered is null;

alter table public.purchase_items alter column qty_purchased drop not null;
alter table public.purchase_items drop constraint if exists purchase_items_qty_purchased_check;
alter table public.purchase_items
  add constraint purchase_items_qty_purchased_check check (qty_purchased is null or qty_purchased >= 0);
alter table public.purchase_items drop constraint if exists purchase_items_qty_ordered_check;
alter table public.purchase_items
  add constraint purchase_items_qty_ordered_check check (qty_ordered is null or qty_ordered > 0);

create index if not exists purchase_items_request_item_idx on public.purchase_items (request_item_id);
create index if not exists purchases_status_idx on public.purchases (tenant_id, status);
