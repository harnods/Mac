-- Import sales from any POS export (owner, 2026-12-06). Each POS's file has
-- its own columns, so the store maps them once and the app keeps the mapping
-- as a named format: which column holds the receipt number, date, product,
-- qty, price…; which POS product is which Machimoto product (and variant);
-- what each modifier means (an add-on, a variant, or nothing); which POS
-- payment name is which payment method. The next file with the same columns
-- is recognised and imports straight away.
--
-- Every receipt imported is recorded by its key (receipt number, date, time),
-- so a file uploaded again, or a full-day file after a part-day one, adds
-- only the receipts not yet in. Receipts of one day go into one sales entry
-- per format, added to as more come in. Imports never deduct stock.

create table if not exists public.pos_import_formats (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  name text not null check (length(trim(name)) > 0),
  -- { field: header }, e.g. { "receipt": "Receipt No", "qty": "Product qty" }.
  columns jsonb not null default '{}'::jsonb,
  -- { dateFormat, statuses: [values imported], once: [amount fields repeated on every row] }.
  options jsonb not null default '{}'::jsonb,
  -- { "POS product name": { "productId": uuid | null (skipped), "variantId": uuid | null } }.
  products jsonb not null default '{}'::jsonb,
  -- { "modifier": { "kind": "ignore" | "addon" | "variant", "productId"?: uuid, "value"?: text } }.
  modifiers jsonb not null default '{}'::jsonb,
  -- { "POS payment name": "payment method name" | null (no payment, complimentary) }.
  payments jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pos_import_formats_name_key unique (tenant_id, name)
);
create index if not exists pos_import_formats_tenant_id_idx on public.pos_import_formats (tenant_id);

create table if not exists public.pos_import_receipts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  format_id uuid not null references public.pos_import_formats(id) on delete cascade,
  -- Receipt number | date | time (and #2… when a number repeats in one file).
  receipt_key text not null,
  receipt_date date not null,
  -- Deleting the sales entry frees its receipts to be imported again.
  entry_id uuid references public.sales_entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint pos_import_receipts_key unique (tenant_id, format_id, receipt_key)
);
create index if not exists pos_import_receipts_tenant_id_idx on public.pos_import_receipts (tenant_id);
create index if not exists pos_import_receipts_day_idx on public.pos_import_receipts (format_id, receipt_date);
create index if not exists pos_import_receipts_entry_idx on public.pos_import_receipts (entry_id);

alter table public.pos_import_formats enable row level security;
alter table public.pos_import_receipts enable row level security;

drop policy if exists tenant_isolation on public.pos_import_formats;
create policy tenant_isolation on public.pos_import_formats as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));
drop policy if exists tenant_isolation on public.pos_import_receipts;
create policy tenant_isolation on public.pos_import_receipts as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));

drop policy if exists "pos_import_formats read" on public.pos_import_formats;
create policy "pos_import_formats read" on public.pos_import_formats
  for select to authenticated using (true);
drop policy if exists "pos_import_formats write" on public.pos_import_formats;
create policy "pos_import_formats write" on public.pos_import_formats
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('sales:create')))
  with check ((select public.is_admin()) or (select public.has_permission('sales:create')));

drop policy if exists "pos_import_receipts read" on public.pos_import_receipts;
create policy "pos_import_receipts read" on public.pos_import_receipts
  for select to authenticated using (true);
drop policy if exists "pos_import_receipts write" on public.pos_import_receipts;
create policy "pos_import_receipts write" on public.pos_import_receipts
  for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('sales:create')))
  with check ((select public.is_admin()) or (select public.has_permission('sales:create')));

-- Editing a sales entry (date, shift, discount, notes) never saved: the table
-- had no update policy, so the update matched no row and said nothing.
drop policy if exists "sales_entries update" on public.sales_entries;
create policy "sales_entries update" on public.sales_entries
  for update to authenticated
  using ((select public.is_admin()) or (select public.has_permission('sales:edit')))
  with check ((select public.is_admin()) or (select public.has_permission('sales:edit')));

-- Add receipts to the sales, in one transaction. p_receipts is an array of
--   { key, date, discount, sc, tax, method (null: no payment), lines: [{ p, v, u, q }] }
-- (p product, v variant or null, u unit price, q qty), already resolved by the
-- app. Receipts already imported for this format are skipped here, so two
-- uploads at once can't both add the same receipt. Per day: the day's entry
-- for this format is found (or created) and gets the new lines (merged with a
-- line of the same product, variant and price), amounts and payments.
drop function if exists public.import_pos_receipts(uuid, jsonb, uuid);
create or replace function public.import_pos_receipts(
  p_format uuid,
  p_receipts jsonb
)
returns jsonb
language plpgsql
-- Definer: an import adds to a day's entry (an update), which a role that may
-- only create sales can't do by itself. So it checks the permission, keeps to
-- the caller's tenant, and only takes the caller's own products.
security definer
set search_path = public
as $$
declare
  tid uuid := public.current_tenant_id();
  bad int;
  fmt_name text;
  d date;
  e uuid;
  created int := 0;
  updated int := 0;
  added int := 0;
  total int;
begin
  if not ((select public.is_admin()) or (select public.has_permission('sales:create'))) then
    raise exception 'No permission to import sales';
  end if;
  if tid is null then raise exception 'No tenant'; end if;
  select name into fmt_name from public.pos_import_formats where id = p_format and tenant_id = tid;
  if fmt_name is null then raise exception 'Import format not found'; end if;

  -- Work tables (dropped first, in case of a second call in one transaction).
  drop table if exists _pos_r, _pos_new, _pos_l;
  create temp table _pos_r on commit drop as
    select * from jsonb_to_recordset(p_receipts)
      as x(key text, date date, discount numeric, sc numeric, tax numeric, method text, lines jsonb);
  total := (select count(*) from _pos_r);

  -- Claim the receipts; the ones already there are dropped.
  create temp table _pos_new on commit drop as
    with ins as (
      insert into public.pos_import_receipts (tenant_id, format_id, receipt_key, receipt_date)
      select tid, p_format, key, date from _pos_r
      on conflict (tenant_id, format_id, receipt_key) do nothing
      returning receipt_key
    )
    select receipt_key from ins;
  delete from _pos_r where key not in (select receipt_key from _pos_new);
  added := (select count(*) from _pos_r);

  create temp table _pos_l on commit drop as
    select r.key, r.date, (x->>'p')::uuid as p, nullif(x->>'v', '')::uuid as v,
           (x->>'u')::numeric as u, (x->>'q')::numeric as q
      from _pos_r r, jsonb_array_elements(r.lines) x
     where (x->>'q')::numeric > 0;

  -- Every product (and variant, of that product) is the tenant's own.
  select count(*) into bad from _pos_l l
   where not exists (select 1 from public.items i where i.id = l.p and i.tenant_id = tid and i.type = 'product')
      or (l.v is not null and not exists (select 1 from public.product_variants v where v.id = l.v and v.product_id = l.p and v.tenant_id = tid));
  if bad > 0 then raise exception '% line(s) name a product or variant that is not on this account', bad; end if;

  for d in select distinct date from _pos_r order by 1 loop
    select pr.entry_id into e
      from public.pos_import_receipts pr
     where pr.tenant_id = tid and pr.format_id = p_format and pr.receipt_date = d and pr.entry_id is not null
     limit 1;
    if e is null then
      insert into public.sales_entries
        (tenant_id, entry_date, shift, notes, gross_sales, total_discount, service_charge, tax_total, net_sales, created_by)
      values (tid, d, 'Full day', null, 0, 0, 0, 0, 0, auth.uid())
      returning id into e;
      created := created + 1;
    else
      updated := updated + 1;
    end if;

    update public.pos_import_receipts set entry_id = e
     where tenant_id = tid and format_id = p_format and receipt_date = d
       and receipt_key in (select key from _pos_r where date = d);

    -- Lines: add to a line of the same product, variant and price, else a new one.
    with agg as (
      select p, v, u, sum(q) as q from _pos_l where date = d group by p, v, u
    ), upd as (
      update public.sales_entry_items si set qty = si.qty + agg.q
        from agg
       where si.entry_id = e and si.product_id = agg.p
         and si.variant_id is not distinct from agg.v and si.unit_price = agg.u
      returning si.product_id, si.variant_id, si.unit_price
    )
    insert into public.sales_entry_items (tenant_id, entry_id, product_id, variant_id, qty, unit, unit_price)
    select tid, e, agg.p, agg.v, agg.q, coalesce(i.unit, 'pcs'), agg.u
      from agg join public.items i on i.id = agg.p
     where not exists (
       select 1 from upd where upd.product_id = agg.p
         and upd.variant_id is not distinct from agg.v and upd.unit_price = agg.u
     );

    -- Amounts: gross from the lines; net = gross - discount + service charge + tax.
    with r as (
      select r.key, r.discount, r.sc, r.tax, r.method,
             coalesce((select sum(l.q * l.u) from _pos_l l where l.key = r.key), 0) as gross
        from _pos_r r where r.date = d
    ), s as (
      select sum(gross) g, sum(discount) di, sum(sc) sc, sum(tax) t from r
    )
    update public.sales_entries se set
      gross_sales = se.gross_sales + s.g,
      total_discount = se.total_discount + s.di,
      service_charge = se.service_charge + s.sc,
      tax_total = se.tax_total + s.t,
      net_sales = se.net_sales + s.g - s.di + s.sc + s.t
      from s
     where se.id = e;

    -- Payments: what each receipt took, by method (none for a complimentary one).
    with pay as (
      select r.method, sum(
               coalesce((select sum(l.q * l.u) from _pos_l l where l.key = r.key), 0)
               - r.discount + r.sc + r.tax) as amount
        from _pos_r r
       where r.date = d and r.method is not null
       group by r.method
    ), upd as (
      update public.sales_entry_payments sp set amount = sp.amount + pay.amount
        from pay
       where sp.entry_id = e and sp.method = pay.method
      returning sp.method
    )
    insert into public.sales_entry_payments (tenant_id, entry_id, method, amount)
    select tid, e, pay.method, pay.amount from pay
     where pay.amount > 0 and pay.method not in (select method from upd);

    update public.sales_entries set notes = format('Imported from %s: %s receipts', fmt_name,
      (select count(*) from public.pos_import_receipts where entry_id = e))
     where id = e;
    e := null;
  end loop;

  return jsonb_build_object(
    'receipts_added', added,
    'receipts_skipped', total - added,
    'entries_created', created,
    'entries_updated', updated
  );
end
$$;

revoke execute on function public.import_pos_receipts(uuid, jsonb) from public, anon;
grant execute on function public.import_pos_receipts(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
