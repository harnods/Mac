-- Bookings (owner, 2026-12-06). A customer calls; an admin records the
-- booking (a table/group reservation, or a private event that takes the place
-- for its hours) and sends the customer a short link (/b/K7Q2) where they pick
-- what they'll eat and see an estimate. The pre-order is saved on the booking,
-- so on the day the kitchen knows what to make and which ingredients it needs.
-- The calendar shows bookings side by side, so none clash: a private event
-- can't overlap anything, and reservations can't go over the cafe's capacity.

create sequence if not exists public.bookings_number_seq start 10001;

-- The link's code: 4 characters, no look-alikes (0/O, 1/I/L), unique across
-- every tenant because the link carries no tenant.
create or replace function public.new_booking_code()
returns text
language plpgsql
volatile
-- Definer: it must see every tenant's codes, which a user's RLS hides.
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := '';
    for i in 1..4 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.bookings b where b.code = v_code);
  end loop;
  return v_code;
end
$$;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  number bigint not null default nextval('public.bookings_number_seq'),
  code text not null,
  -- What the booking is, at a glance (Rina's birthday, Office lunch).
  title text not null check (length(trim(title)) > 0),
  kind text not null default 'reservation' check (kind in ('reservation', 'event')),
  customer_name text not null check (length(trim(customer_name)) > 0),
  customer_phone text not null default '',
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  pax int not null check (pax > 0),
  notes text,
  -- Who pays: each guest (guest), the organizer (organizer), or the organizer
  -- up to budget_per_guest, service and tax included, the guest the rest
  -- (budget). budget_hard_limit: guests can't order past the budget.
  pay_mode text not null default 'guest' check (pay_mode in ('guest', 'organizer', 'budget')),
  budget_per_guest numeric(14, 2) check (budget_per_guest is null or budget_per_guest > 0),
  budget_hard_limit boolean not null default false,
  -- Down payment: none, a fixed amount (dp_value rupiah) or a percent of the
  -- estimate (dp_value %), by dp_due_date. A cancelled booking keeps its DP
  -- unless dp_refunded.
  dp_mode text not null default 'none' check (dp_mode in ('none', 'fixed', 'percent')),
  dp_value numeric(14, 2) check (dp_value is null or dp_value > 0),
  dp_due_date date,
  dp_refunded boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_time_order check (end_time > start_time),
  constraint bookings_budget_set check (pay_mode <> 'budget' or budget_per_guest is not null),
  constraint bookings_dp_set check (dp_mode = 'none' or dp_value is not null),
  constraint bookings_dp_percent check (dp_mode <> 'percent' or dp_value <= 100)
);
alter sequence public.bookings_number_seq owned by public.bookings.number;
create unique index if not exists bookings_number_key on public.bookings (number);
create unique index if not exists bookings_code_key on public.bookings (code);
create index if not exists bookings_tenant_id_idx on public.bookings (tenant_id);
create index if not exists bookings_date_idx on public.bookings (tenant_id, booking_date);

create or replace function public.bookings_set_code()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.code is null or new.code = '' then new.code := public.new_booking_code(); end if;
  return new;
end
$$;
drop trigger if exists bookings_code on public.bookings;
create trigger bookings_code before insert on public.bookings
  for each row execute function public.bookings_set_code();

-- One guest's order on a booking. Guests add theirs through the link; the
-- token lets the phone that saved an order change it later (the link alone
-- doesn't). An admin can add or change any of them.
create table if not exists public.booking_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  guest_name text not null check (length(trim(guest_name)) > 0),
  note text,
  edit_token text not null default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists booking_orders_booking_idx on public.booking_orders (booking_id);
create index if not exists booking_orders_tenant_id_idx on public.booking_orders (tenant_id);

-- What each guest ordered, at the price of the day it was ordered.
create table if not exists public.booking_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  order_id uuid not null references public.booking_orders(id) on delete cascade,
  product_id uuid not null references public.items(id),
  variant_id uuid references public.product_variants(id) on delete set null,
  qty numeric not null check (qty > 0),
  unit_price numeric(14, 2) not null default 0 check (unit_price >= 0),
  created_at timestamptz not null default now()
);
create index if not exists booking_items_booking_idx on public.booking_items (booking_id);
create index if not exists booking_items_order_idx on public.booking_items (order_id);
create index if not exists booking_items_tenant_id_idx on public.booking_items (tenant_id);

-- Down payments received, recorded by the back office, each with an optional
-- photo of the transfer in the private booking-payments bucket.
create table if not exists public.booking_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  paid_on date not null,
  amount numeric(14, 2) not null check (amount > 0),
  method text not null default 'transfer' check (method in ('transfer', 'cash', 'qris')),
  note text,
  proof_path text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists booking_payments_booking_idx on public.booking_payments (booking_id);
create index if not exists booking_payments_tenant_id_idx on public.booking_payments (tenant_id);

-- Where guests transfer a down payment, shown on the booking link.
alter table public.business_settings add column if not exists booking_bank_name text;
alter table public.business_settings add column if not exists booking_bank_account text;
alter table public.business_settings add column if not exists booking_bank_holder text;

-- Reservations past this many guests at once get a clash warning (none when null).
alter table public.business_settings add column if not exists booking_capacity int check (booking_capacity is null or booking_capacity > 0);

alter table public.bookings enable row level security;
alter table public.booking_orders enable row level security;
alter table public.booking_items enable row level security;
alter table public.booking_payments enable row level security;

drop policy if exists tenant_isolation on public.bookings;
create policy tenant_isolation on public.bookings as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));
drop policy if exists tenant_isolation on public.booking_orders;
create policy tenant_isolation on public.booking_orders as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));
drop policy if exists tenant_isolation on public.booking_payments;
create policy tenant_isolation on public.booking_payments as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));
drop policy if exists tenant_isolation on public.booking_items;
create policy tenant_isolation on public.booking_items as restrictive for all to public
  using (tenant_id = (select public.current_tenant_id()))
  with check (tenant_id = (select public.current_tenant_id()));

drop policy if exists "bookings read" on public.bookings;
create policy "bookings read" on public.bookings for select to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:read')) or (select public.has_permission('bookings:create')));
drop policy if exists "bookings insert" on public.bookings;
create policy "bookings insert" on public.bookings for insert to authenticated
  with check ((select public.is_admin()) or (select public.has_permission('bookings:create')));
drop policy if exists "bookings update" on public.bookings;
create policy "bookings update" on public.bookings for update to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:edit')))
  with check ((select public.is_admin()) or (select public.has_permission('bookings:edit')));
drop policy if exists "bookings delete" on public.bookings;
create policy "bookings delete" on public.bookings for delete to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:delete')));

drop policy if exists "booking_orders read" on public.booking_orders;
create policy "booking_orders read" on public.booking_orders for select to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:read')) or (select public.has_permission('bookings:create')));
drop policy if exists "booking_orders write" on public.booking_orders;
create policy "booking_orders write" on public.booking_orders for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:create')) or (select public.has_permission('bookings:edit')))
  with check ((select public.is_admin()) or (select public.has_permission('bookings:create')) or (select public.has_permission('bookings:edit')));

drop policy if exists "booking_items read" on public.booking_items;
create policy "booking_items read" on public.booking_items for select to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:read')) or (select public.has_permission('bookings:create')));
drop policy if exists "booking_items write" on public.booking_items;
create policy "booking_items write" on public.booking_items for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:create')) or (select public.has_permission('bookings:edit')))
  with check ((select public.is_admin()) or (select public.has_permission('bookings:create')) or (select public.has_permission('bookings:edit')));

drop policy if exists "booking_payments read" on public.booking_payments;
create policy "booking_payments read" on public.booking_payments for select to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:read')));
drop policy if exists "booking_payments write" on public.booking_payments;
create policy "booking_payments write" on public.booking_payments for all to authenticated
  using ((select public.is_admin()) or (select public.has_permission('bookings:edit')))
  with check ((select public.is_admin()) or (select public.has_permission('bookings:edit')));

-- Transfer proofs: private (bank details), uploaded and served through the
-- service role (signed links), filed under the tenant's folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booking-payments', 'booking-payments', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;
drop policy if exists "tenant folder read booking-payments" on storage.objects;
create policy "tenant folder read booking-payments" on storage.objects as restrictive
  for select to public using (bucket_id <> 'booking-payments' or public.storage_path_in_tenant(name));

notify pgrst, 'reload schema';
