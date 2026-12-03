-- ============================================================
-- Machimoto production: multi-tenancy + platform console
-- Run ONCE in the Supabase SQL Editor (production project), right
-- before deploying the code that needs it, outside busy hours.
--
-- One transaction: if any statement fails, nothing is changed.
-- Contains, in order:
--   20261203200000_business_settings.sql  (re-run is harmless here)
--   20261203210000_tenants.sql
--   20261203220000_platform.sql
--
-- After it succeeds, make yourself the platform admin:
--   insert into public.platform_admins (user_id)
--   select id from auth.users where email = '<your login email>';
-- ============================================================
begin;


-- ──────────────── 20261203200000_business_settings.sql ────────────────

-- General settings: the business profile (name, address, contact, logo).
-- Singleton row, same shape as loyalty_settings. Everyone signed in can read
-- it; only admins change it. The logo lives in the public "product-images"
-- bucket under business/ (admins already write there), which now also takes
-- SVG so a logo can be a vector file.

CREATE TABLE IF NOT EXISTS public.business_settings (
  id         INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name       TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  phone      TEXT NOT NULL DEFAULT '',
  email      TEXT NOT NULL DEFAULT '',
  website    TEXT NOT NULL DEFAULT '',
  logo_url   TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

INSERT INTO public.business_settings (id, name, address)
VALUES (1, 'Machimoto', 'Ruko DelRey Biztown, Blok C2 No. 8, BSD, Tangerang Selatan, Banten')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "business settings read" ON public.business_settings;
CREATE POLICY "business settings read"
  ON public.business_settings FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "business settings admin update" ON public.business_settings;
CREATE POLICY "business settings admin update"
  ON public.business_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

UPDATE storage.buckets
SET allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
WHERE id = 'product-images';

-- ──────────────── 20261203210000_tenants.sql ────────────────

-- Multi-tenancy foundation.
--
-- One codebase serves two kinds of deployment:
--   * single tenant (Machimoto): exactly one row in `tenants`; everything
--     behaves as before, including public pages and service-role code.
--   * multi tenant (superp.app): many rows; every row of every table belongs
--     to one tenant and RLS keeps tenants apart.
--
-- How it works
--   * every table gets `tenant_id` (default: the caller's tenant);
--   * one RESTRICTIVE policy per table ANDs `tenant_id = current_tenant_id()`
--     onto the existing policies, so those stay as they are;
--   * names, numbers and codes are unique per tenant, not globally;
--   * SECURITY DEFINER functions (which bypass RLS) filter by tenant themselves.
--
-- Global tables (no tenant_id): tenants, permissions (the key catalogue),
-- rate_limits.
--
-- Safe to run on a database with data: existing rows go to the first tenant.

-- ── 1. Tenants ───────────────────────────────────────────────────────────────
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$'),
  name text not null,
  -- Apps this tenant can use: orders, store, hr (see components/shell/apps.ts).
  modules text[] not null default '{store,hr}',
  created_at timestamptz not null default now()
);
alter table public.tenants enable row level security;

-- The first tenant owns everything that exists today.
insert into public.tenants (slug, name, modules)
select 'machimoto',
       coalesce((select nullif(name, '') from public.business_settings limit 1), 'Machimoto'),
       '{orders,store,hr}'
where not exists (select 1 from public.tenants);

-- ── 2. tenant_id on every table ──────────────────────────────────────────────
-- A constant default fills existing rows without rewriting them row by row, so
-- no audit / updated_at triggers fire.
do $$
declare
  t record;
  first_tenant uuid := (select id from public.tenants order by created_at, id limit 1);
begin
  for t in
    select c.relname from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and c.relname not in ('tenants', 'permissions', 'rate_limits', 'tenant_counters', 'pending_user_tenants')
  loop
    execute format(
      'alter table public.%I add column if not exists tenant_id uuid not null default %L references public.tenants(id)',
      t.relname, first_tenant);
    execute format('create index if not exists %I on public.%I (tenant_id)', t.relname || '_tenant_id_idx', t.relname);
  end loop;
end $$;

-- The audit trail must never block a write, so its tenant may be unknown.
-- (audit_log only exists on databases that have the audit trail installed.)
do $$
begin
  if to_regclass('public.audit_log') is not null then
    alter table public.audit_log alter column tenant_id drop not null;
  end if;
end $$;

-- ── 3. Who is the caller's tenant ────────────────────────────────────────────
-- Signed-in user: their profile's tenant. No user (public pages, service role,
-- triggers fired by the auth server): the only tenant when there is exactly
-- one, otherwise NULL, which fails closed (RLS denies, NOT NULL rejects).
create or replace function public.current_tenant_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select p.tenant_id from public.profiles p where p.id = (select auth.uid())),
    (select min(t.id::text)::uuid from public.tenants t having count(*) = 1)
  )
$$;

create or replace function public.is_single_tenant()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select (select count(*) from public.tenants) = 1 $$;

-- ── 4. Default + isolation policy on every table ─────────────────────────────
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and c.relname not in ('tenants', 'permissions', 'rate_limits', 'tenant_counters', 'pending_user_tenants')
  loop
    execute format('alter table public.%I alter column tenant_id set default public.current_tenant_id()', t.relname);
    execute format('alter table public.%I enable row level security', t.relname);
    execute format('drop policy if exists tenant_isolation on public.%I', t.relname);
    execute format(
      'create policy tenant_isolation on public.%I as restrictive for all to public '
      'using (tenant_id = (select public.current_tenant_id())) '
      'with check (tenant_id = (select public.current_tenant_id()))', t.relname);
  end loop;
end $$;

drop policy if exists "tenants read own" on public.tenants;
create policy "tenants read own" on public.tenants
  for select to authenticated using (id = (select public.current_tenant_id()));

-- ── 5. Unique per tenant ─────────────────────────────────────────────────────
-- Kept global on purpose: job_openings.code and tables.code. Both are random
-- codes in public URLs and are how a public page finds its tenant.
do $$
declare c record;
begin
  for c in
    select * from (values
      ('departments', 'departments_name_key', 'name'),
      ('job_positions', 'job_positions_name_key', 'name'),
      ('employment_statuses', 'employment_statuses_name_key', 'name'),
      ('job_levels', 'job_levels_name_key', 'name'),
      ('roles', 'roles_name_key', 'name'),
      ('shifts', 'shifts_name_key', 'name'),
      ('allowances', 'allowances_name_key', 'name'),
      ('stations', 'stations_name_key', 'name'),
      ('payment_methods', 'payment_methods_name_key', 'name'),
      ('suppliers', 'suppliers_name_key', 'name'),
      ('daily_count_templates', 'daily_count_templates_name_key', 'name'),
      ('customers', 'customers_phone_key', 'phone'),
      ('payroll_settings_versions', 'payroll_settings_versions_effective_date_key', 'effective_date'),
      ('daily_count_formulas', 'daily_count_formulas_effective_date_key', 'effective_date'),
      ('payroll_runs', 'payroll_runs_anchor_year_anchor_month_key', 'anchor_year, anchor_month')
    ) as v(tbl, con, cols)
  loop
    execute format('alter table public.%I drop constraint if exists %I', c.tbl, c.con);
    execute format('alter table public.%I add constraint %I unique (tenant_id, %s)', c.tbl, c.con, c.cols);
  end loop;
end $$;

drop index if exists public.categories_is_default_unique;
create unique index categories_is_default_unique on public.categories (tenant_id, type) where is_default = true;
drop index if exists public.categories_name_type_unique;
create unique index categories_name_type_unique on public.categories (tenant_id, name, type);
drop index if exists public.items_sku_unique;
create unique index items_sku_unique on public.items (tenant_id, lower(sku)) where sku is not null and deleted_at is null;
drop index if exists public.order_shifts_one_open_idx;
create unique index order_shifts_one_open_idx on public.order_shifts (tenant_id) where closed_at is null;
drop index if exists public.overtime_compensations_criteria_key;
create unique index overtime_compensations_criteria_key on public.overtime_compensations (
  tenant_id,
  coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(job_position_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(job_level_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(employment_status_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- One-row settings tables keyed by id = 1: one row per tenant.
alter table public.business_settings drop constraint if exists business_settings_pkey, add primary key (tenant_id, id);
alter table public.loyalty_settings drop constraint if exists loyalty_settings_pkey, add primary key (tenant_id, id);
alter table public.telegram_settings drop constraint if exists telegram_settings_pkey, add primary key (tenant_id, id);

-- Units and station codes are text keys other tables point at: each tenant has
-- its own "kg" and its own "bar", so the keys and their foreign keys carry the
-- tenant. Constraint names stay the same (PostgREST embeds use them).
alter table public.items
  drop constraint if exists items_unit_fk,
  drop constraint if exists items_default_purchase_cost_unit_fkey,
  drop constraint if exists items_purchase_unit_fkey,
  drop constraint if exists items_station_fkey;
alter table public.recipe_items drop constraint if exists recipe_items_unit_fk;
alter table public.purchase_request_items drop constraint if exists purchase_request_items_unit_fkey;
alter table public.purchase_items
  drop constraint if exists purchase_items_unit_fkey,
  drop constraint if exists purchase_items_requested_unit_fkey;
alter table public.recipe_item_substitutes drop constraint if exists recipe_item_substitutes_unit_fkey;
alter table public.item_unit_conversions
  drop constraint if exists item_unit_conversions_from_unit_fkey,
  drop constraint if exists item_unit_conversions_to_unit_fkey;
alter table public.recipes drop constraint if exists recipes_station_fkey;

alter table public.units drop constraint if exists units_pkey, add primary key (tenant_id, code);
alter table public.stations drop constraint if exists stations_code_key;
drop index if exists public.stations_code_key;
alter table public.stations add constraint stations_code_key unique (tenant_id, code);

alter table public.items
  add constraint items_unit_fk foreign key (tenant_id, unit) references public.units (tenant_id, code),
  add constraint items_default_purchase_cost_unit_fkey foreign key (tenant_id, default_purchase_cost_unit) references public.units (tenant_id, code),
  add constraint items_purchase_unit_fkey foreign key (tenant_id, purchase_unit) references public.units (tenant_id, code),
  add constraint items_station_fkey foreign key (tenant_id, station) references public.stations (tenant_id, code)
    on update cascade on delete set null (station);
alter table public.recipe_items
  add constraint recipe_items_unit_fk foreign key (tenant_id, unit) references public.units (tenant_id, code);
alter table public.purchase_request_items
  add constraint purchase_request_items_unit_fkey foreign key (tenant_id, unit) references public.units (tenant_id, code);
alter table public.purchase_items
  add constraint purchase_items_unit_fkey foreign key (tenant_id, unit) references public.units (tenant_id, code),
  add constraint purchase_items_requested_unit_fkey foreign key (tenant_id, requested_unit) references public.units (tenant_id, code);
alter table public.recipe_item_substitutes
  add constraint recipe_item_substitutes_unit_fkey foreign key (tenant_id, unit) references public.units (tenant_id, code);
alter table public.item_unit_conversions
  add constraint item_unit_conversions_from_unit_fkey foreign key (tenant_id, from_unit) references public.units (tenant_id, code),
  add constraint item_unit_conversions_to_unit_fkey foreign key (tenant_id, to_unit) references public.units (tenant_id, code);
alter table public.recipes
  add constraint recipes_station_fkey foreign key (tenant_id, station) references public.stations (tenant_id, code)
    on update cascade on delete set null (station);

-- ── 6. Record numbers count per tenant ───────────────────────────────────────
create table if not exists public.tenant_counters (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  value bigint not null,
  primary key (tenant_id, name)
);
alter table public.tenant_counters enable row level security; -- no policies: definer functions only

create or replace function public.next_tenant_number(p_tenant uuid, p_name text)
returns bigint
language sql security definer
set search_path = ''
as $$
  insert into public.tenant_counters as c (tenant_id, name, value)
  values (p_tenant, p_name, 10001)
  on conflict (tenant_id, name) do update set value = c.value + 1
  returning value
$$;
revoke all on function public.next_tenant_number(uuid, text) from public, anon, authenticated;

create or replace function public.assign_record_number()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.number is null then
    new.number := public.next_tenant_number(new.tenant_id, tg_table_name);
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['stock_counts', 'daily_stock_counts', 'prep_orders', 'sales_entries', 'purchases', 'purchase_requests', 'stock_adjustments']
  loop
    -- Carry on from the highest number in use.
    execute format(
      'insert into public.tenant_counters (tenant_id, name, value) '
      'select tenant_id, %L, max(number) from public.%I where number is not null group by tenant_id '
      'on conflict (tenant_id, name) do update set value = greatest(public.tenant_counters.value, excluded.value)', t, t);
    if t <> 'stock_adjustments' then -- adjustments share one number per batch (see below)
      execute format('alter table public.%I alter column number drop default', t);
      execute format('drop sequence if exists public.%I', t || '_number_seq');
      execute format('drop index if exists public.%I', t || '_number_key');
      execute format('create unique index %I on public.%I (tenant_id, number)', t || '_number_key', t);
      execute format('drop trigger if exists assign_record_number on public.%I', t);
      execute format(
        'create trigger assign_record_number before insert on public.%I '
        'for each row execute function public.assign_record_number()', t);
    end if;
  end loop;
end $$;

create or replace function public.next_stock_adjustment_number()
returns bigint
language sql security definer
set search_path = ''
as $$ select public.next_tenant_number(public.current_tenant_id(), 'stock_adjustments') $$;
drop sequence if exists public.stock_adjustments_number_seq;

-- ── 7. SECURITY DEFINER functions: filter by tenant ──────────────────────────
-- A role name ("Manager") exists once per tenant.
create or replace function public.get_my_permissions()
returns text[]
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce(array_agg(rp.permission_key), '{}')
  from profiles p
  join roles r on r.name = p.role::text and r.tenant_id = p.tenant_id
  join role_permissions rp on rp.role_id = r.id
  where p.id = auth.uid()
$$;

create or replace function public.has_permission(perm text)
returns boolean
language sql stable security definer
set search_path to 'public'
as $$
  select exists (
    select 1
    from profiles p
    join roles r on r.name = p.role::text and r.tenant_id = p.tenant_id
    join role_permissions rp on rp.role_id = r.id
    where p.id = auth.uid()
      and (
        rp.permission_key = perm
        or (perm like '%:write'
            and split_part(perm, ':', 1) not in ('inventory', 'stock')
            and rp.permission_key in (
              split_part(perm, ':', 1) || ':create',
              split_part(perm, ':', 1) || ':edit',
              split_part(perm, ':', 1) || ':delete',
              split_part(perm, ':', 1) || ':cancel'))
      )
  );
$$;

create or replace function public.has_recipe_station_access(station text)
returns boolean
language plpgsql stable security definer
set search_path to 'public'
as $$
declare
  allowed text[];
  tid uuid := public.current_tenant_id();
begin
  if station is null then return true; end if;
  if public.is_admin() then return true; end if;
  if exists (select 1 from profiles where id = auth.uid() and is_owner) then return true; end if;
  select array_agg(s.code) into allowed
    from public.stations s
   where s.tenant_id = tid and public.has_permission('recipes:' || s.code);
  if allowed is null or array_length(allowed, 1) = (select count(*) from public.stations where tenant_id = tid) then
    return true; -- no limit (none, or every station)
  end if;
  return station = any (allowed);
end;
$$;

create or replace function public.apply_roster_pattern(p_pattern uuid)
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare eff date; nexteff date; hor date; tid uuid;
begin
  select effective_date, tenant_id into eff, tid from roster_patterns where id = p_pattern;
  if eff is null then return; end if;
  -- A signed-in caller can only apply a pattern of their own tenant.
  if auth.role() in ('anon', 'authenticated') and tid is distinct from public.current_tenant_id() then
    return;
  end if;
  select min(effective_date) into nexteff from roster_patterns where tenant_id = tid and effective_date > eff;
  hor := least(coalesce(nexteff - 1, (eff + interval '1 year')::date), (eff + interval '1 year')::date);

  -- Clear pattern-generated rows in range (this also stops the previous pattern
  -- at the new effective date). Manual overrides are untouched.
  delete from schedules where tenant_id = tid and source = 'pattern' and work_date >= eff and work_date <= hor;

  insert into schedules (tenant_id, employee_id, work_date, shift_id, source)
  select tid, rs.employee_id, gs::date, rs.shift_id, 'pattern'
  from roster_shifts rs
  join employees e on e.id = rs.employee_id and e.deleted_at is null
  cross join lateral generate_series(eff, hor, interval '1 day') gs
  where rs.pattern_id = p_pattern
    and rs.shift_id is not null
    and (extract(isodow from gs)::int - 1) = rs.weekday
    and gs::date >= coalesce(e.join_date, eff)
    and gs::date <= coalesce(least(e.inactive_date, e.last_day, e.termination_date), hor)
  on conflict (employee_id, work_date) do update
    set shift_id = excluded.shift_id, source = 'pattern', updated_at = now()
    where schedules.source = 'pattern';
end $$;

create or replace function public.rebuild_all_rosters()
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare r record; tid uuid := public.current_tenant_id();
begin
  if tid is null then return; end if;
  delete from schedules where tenant_id = tid and source = 'pattern';
  for r in select id from roster_patterns where tenant_id = tid order by effective_date loop
    perform apply_roster_pattern(r.id);
  end loop;
end $$;

create or replace function public.reassign_items_on_category_delete()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
declare
  default_id uuid;
begin
  -- Removing a whole tenant (delete_tenant) takes its default categories too.
  if current_setting('app.deleting_tenant', true) = '1' then return old; end if;
  if old.is_default then
    raise exception 'Cannot delete the default category.';
  end if;
  select id into default_id from public.categories
   where is_default = true and tenant_id = old.tenant_id and type = old.type limit 1;
  if default_id is not null then
    update public.items set category_id = default_id where category_id = old.id;
  end if;
  return old;
end $$;

create or replace function public.before_category_delete()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
declare
  default_id uuid;
begin
  -- Removing a whole tenant (delete_tenant) takes its default categories too.
  if current_setting('app.deleting_tenant', true) = '1' then return old; end if;
  if old.is_default then
    raise exception 'Cannot delete the default category';
  end if;
  select id into default_id
  from public.categories
  where is_default = true and type = old.type and tenant_id = old.tenant_id
  limit 1;
  if default_id is not null then
    update public.items
    set category_id = default_id, updated_at = now()
    where category_id = old.id;
  end if;
  return old;
end;
$$;

-- New auth user → profile. The auth server inserts the user before it stores
-- app_metadata, so the tenant can't travel there. Server code that creates a
-- user for a tenant (the tenant-scoped service client) first notes it in
-- pending_user_tenants; this trigger picks the tenant up from that note.
-- Without a note (public sign-up, a bare service-role call) the user lands in
-- the only tenant, or is refused when there are several, and never gets the
-- role it asked for.
create table if not exists public.pending_user_tenants (
  email text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.pending_user_tenants enable row level security; -- no policies: service role only

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
declare
  noted uuid;
begin
  delete from public.pending_user_tenants where email = lower(new.email) returning tenant_id into noted;
  insert into public.profiles (id, email, full_name, role, tenant_id)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when noted is not null then coalesce(new.raw_user_meta_data->>'role', 'staff') else 'staff' end,
    coalesce(noted, public.current_tenant_id())
  )
  on conflict (id) do nothing;
  return new;
end
$$;

-- The dev-only reset truncates whole tables, so it is only allowed while the
-- database holds a single tenant.
create or replace function public.clear_all_data()
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare
  v_role text;
begin
  select role into v_role from profiles where id = auth.uid();
  if v_role is distinct from 'admin' then
    raise exception 'Admin only';
  end if;
  if not public.is_single_tenant() then
    raise exception 'Not available on a multi-tenant database';
  end if;

  truncate table
    stock_ledger, sales_entry_items, sales_entries, stock_adjustments,
    stock_count_items, stock_counts, purchase_items, purchase_request_items,
    purchase_requests, purchases, prep_order_items, prep_orders,
    recipe_items, product_set_items, recipes, items, categories
  restart identity cascade;

  delete from units where is_system = false;
  delete from tenant_counters;
end;
$$;

create or replace function public.log_item_change()
returns trigger
language plpgsql security definer
set search_path to 'public'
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
    insert into public.item_logs (tenant_id, item_id, action, actor_id)
    values (new.tenant_id, new.id, 'created', coalesce(new.updated_by, new.created_by));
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

  insert into public.item_logs (tenant_id, item_id, action, changes, actor_id)
  values (new.tenant_id, new.id, act, diff, new.updated_by);
  return new;
end
$$;

-- The permission catalogue is global, so a station permission key
-- ("recipes:bar") is shared by every tenant with a station of that code.
create or replace function public.stations_sync_permission()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.role_permissions rp
     using public.roles r
     where r.id = rp.role_id and r.tenant_id = old.tenant_id
       and rp.permission_key = 'recipes:' || old.code;
    delete from public.permissions
     where key = 'recipes:' || old.code
       and not exists (select 1 from public.stations s where s.code = old.code and s.id <> old.id);
    return old;
  end if;
  insert into public.permissions (key, module, action, description)
  values ('recipes:' || new.code, 'recipes', new.code, 'Limit recipe access to ' || new.name || ' recipes')
  on conflict (key) do nothing;
  return new;
end
$$;

create or replace function public.stations_set_code()
returns trigger
language plpgsql
as $$
declare
  base text;
  n int := 1;
begin
  if new.code is null or new.code = '' then
    base := public.station_code(new.name);
    new.code := base;
    while exists (select 1 from public.stations where tenant_id = new.tenant_id and code = new.code and id <> new.id) loop
      n := n + 1;
      new.code := base || '-' || n;
    end loop;
  end if;
  return new;
end
$$;

create or replace function public.audit_row()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
declare
  -- Bookkeeping and stock figures the stock ledger already tracks.
  ignored text[] := array[
    'updated_at', 'updated_by', 'created_at', 'created_by', 'tenant_id',
    'on_hand', 'reserved', 'last_purchase_cost', 'avg_purchase_cost',
    'last_sign_in_at', 'last_seen_at'
  ];
  o jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  n jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  k text;
  diff jsonb := '{}'::jsonb;
  act text;
  rid text;
  pid text;
  tid uuid;
begin
  if tg_op = 'INSERT' then
    act := 'created';
    for k in select jsonb_object_keys(n) loop
      if not k = any(ignored) and n -> k <> 'null'::jsonb then
        diff := diff || jsonb_build_object(k, jsonb_build_array(null, n -> k));
      end if;
    end loop;
  elsif tg_op = 'DELETE' then
    act := 'deleted';
    for k in select jsonb_object_keys(o) loop
      if not k = any(ignored) and o -> k <> 'null'::jsonb then
        diff := diff || jsonb_build_object(k, jsonb_build_array(o -> k, null));
      end if;
    end loop;
  else
    act := 'updated';
    for k in select jsonb_object_keys(n) loop
      if not k = any(ignored) and (o -> k) is distinct from (n -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_array(o -> k, n -> k));
      end if;
    end loop;
    -- Nothing a person would call a change (only timestamps or stock figures).
    if diff = '{}'::jsonb then
      return null;
    end if;
    -- A soft delete reads as a delete.
    if (o ? 'deleted_at') and (o ->> 'deleted_at') is null and (n ->> 'deleted_at') is not null then
      act := 'deleted';
    end if;
  end if;

  rid := coalesce(r ->> 'id', r ->> 'key');
  if tg_nargs > 0 then
    pid := r ->> tg_argv[0];
  end if;
  -- The row's own tenant; tables without one (permissions) use the caller's.
  tid := coalesce(nullif(r ->> 'tenant_id', '')::uuid, public.current_tenant_id());

  insert into public.audit_log (tenant_id, table_name, record_id, parent_id, action, changes, row_data, actor_id)
  values (
    tid,
    tg_table_name,
    rid,
    pid,
    act,
    diff,
    r,
    coalesce(
      auth.uid(),
      nullif(n ->> 'updated_by', '')::uuid,
      nullif(n ->> 'created_by', '')::uuid
    )
  );
  return null;
exception
  -- Never let the trail block the write itself (e.g. an actor id that isn't a
  -- profile): log without the actor instead.
  when foreign_key_violation or invalid_text_representation then
    insert into public.audit_log (tenant_id, table_name, record_id, parent_id, action, changes, row_data)
    values (tid, tg_table_name, rid, pid, act, diff, r);
    return null;
end $$;

-- (Only where the audit trail is installed: it reads audit_log.)
do $guard$
begin
  if to_regclass('public.audit_log') is not null then
    execute $fn$
create or replace function public.record_last_change(p_table text, p_id text)
returns table(actor_id uuid, actor_name text, changed_at timestamp with time zone)
language sql stable security definer
set search_path to 'public'
as $$
  select a.actor_id, coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)), a.created_at
  from (
    (select actor_id, created_at from public.audit_log
      where table_name = p_table and record_id = p_id and tenant_id = public.current_tenant_id()
      order by created_at desc limit 1)
    union all
    (select actor_id, created_at from public.audit_log
      where parent_id = p_id and tenant_id = public.current_tenant_id()
      order by created_at desc limit 1)
  ) a
  left join public.profiles p on p.id = a.actor_id
  where auth.uid() is not null
  order by a.created_at desc
  limit 1
$$
    $fn$;
  end if;
end $guard$;

create or replace function public.users_last_active()
returns table(user_id uuid, last_active timestamp with time zone)
language sql stable security definer
set search_path to ''
as $$
  select u.id,
         greatest(
           u.last_sign_in_at,
           (select max(coalesce(s.refreshed_at at time zone 'UTC', s.updated_at, s.created_at))
              from auth.sessions s
             where s.user_id = u.id)
         )
    from auth.users u
    join public.profiles p on p.id = u.id and p.tenant_id = public.current_tenant_id()
   where public.is_admin() or public.has_permission('settings:roles');
$$;

-- ── 8. Storage: a tenant writes only inside its own folder ───────────────────
-- Files live at <tenant id>/… . Paths without that prefix (everything uploaded
-- before this migration) stay writable only while there is a single tenant.
create or replace function public.storage_path_in_tenant(object_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select split_part(object_name, '/', 1) = public.current_tenant_id()::text
      or public.is_single_tenant()
$$;

drop policy if exists "tenant folder insert" on storage.objects;
create policy "tenant folder insert" on storage.objects as restrictive
  for insert to public with check (public.storage_path_in_tenant(name));
drop policy if exists "tenant folder update" on storage.objects;
create policy "tenant folder update" on storage.objects as restrictive
  for update to public using (public.storage_path_in_tenant(name));
drop policy if exists "tenant folder delete" on storage.objects;
create policy "tenant folder delete" on storage.objects as restrictive
  for delete to public using (public.storage_path_in_tenant(name));
-- Private bucket: reads are per tenant too. (The other buckets are public.)
drop policy if exists "tenant folder read resumes" on storage.objects;
create policy "tenant folder read resumes" on storage.objects as restrictive
  for select to public using (bucket_id <> 'resumes' or public.storage_path_in_tenant(name));

-- ── 9. Provision a new tenant ────────────────────────────────────────────────
-- Creates the tenant and the rows every tenant needs to start: the built-in
-- roles, the system units, the default categories and the one-row settings.
-- Service role only.
create or replace function public.create_tenant(p_slug text, p_name text, p_modules text[] default '{store,hr}')
returns uuid
language plpgsql security definer
set search_path to 'public'
as $$
declare
  tid uuid;
  template uuid := (select id from tenants order by created_at, id limit 1);
begin
  insert into tenants (slug, name, modules) values (p_slug, p_name, p_modules) returning id into tid;

  insert into roles (tenant_id, name, description, is_system, access_backoffice)
  select tid, r.name, r.description, r.is_system, r.access_backoffice
    from roles r where r.tenant_id = template and r.name in ('admin', 'crew');
  if not found then
    insert into roles (tenant_id, name, is_system, access_backoffice)
    values (tid, 'admin', true, true), (tid, 'crew', true, false);
  end if;

  insert into units (tenant_id, code, is_system)
  select tid, u.code, true from units u where u.tenant_id = template and u.is_system;

  insert into categories (tenant_id, name, type, is_default)
  select tid, c.name, c.type, true from categories c where c.tenant_id = template and c.is_default;

  insert into business_settings (tenant_id, id, name) values (tid, 1, p_name);
  insert into payroll_settings (tenant_id) values (tid);
  insert into attendance_settings (tenant_id) values (tid);
  return tid;
end $$;
revoke all on function public.create_tenant(text, text, text[]) from public, anon, authenticated;
grant execute on function public.create_tenant(text, text, text[]) to service_role;

-- ── 10. Remove a tenant and everything it owns ───────────────────────────────
-- For a failed sign-up or a closed account. Irreversible. Service role only,
-- and never the last tenant.
create or replace function public.delete_tenant(p_tenant uuid)
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare
  t record;
  user_ids uuid[];
  blocked boolean;
  pass int := 0;
begin
  if not exists (select 1 from tenants where id = p_tenant) then return; end if;
  if (select count(*) from tenants) <= 1 then
    raise exception 'Cannot delete the only tenant';
  end if;
  perform set_config('app.deleting_tenant', '1', true);
  select coalesce(array_agg(id), '{}') into user_ids from profiles where tenant_id = p_tenant;

  -- Tables reference each other, so delete in passes until nothing is blocked.
  loop
    blocked := false;
    pass := pass + 1;
    for t in
      select c.relname from pg_class c
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and c.relname not in ('audit_log', 'tenant_counters', 'pending_user_tenants')
    loop
      begin
        execute format('delete from public.%I where tenant_id = $1', t.relname) using p_tenant;
      exception when foreign_key_violation then
        blocked := true;
      end;
    end loop;
    exit when not blocked;
    if pass >= 20 then raise exception 'Could not delete tenant %: rows still referenced', p_tenant; end if;
  end loop;

  delete from auth.users where id = any(user_ids);
  if to_regclass('public.audit_log') is not null then
    execute 'delete from public.audit_log where tenant_id = $1' using p_tenant;
  end if;
  delete from tenants where id = p_tenant; -- tenant_counters cascade
end $$;
revoke all on function public.delete_tenant(uuid) from public, anon, authenticated;
grant execute on function public.delete_tenant(uuid) to service_role;

-- ──────────────── 20261203220000_platform.sql ────────────────

-- Platform console: the operator of the whole installation (not a tenant's
-- admin) sees every tenant and its users and switches modules on and off.
--
-- A platform admin is a row here, added by hand in SQL:
--   insert into public.platform_admins (user_id)
--   select id from auth.users where email = 'you@example.com';
-- Nothing in the app can add one, and no client role can read the table.
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security; -- no policies: service role only

create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select exists (select 1 from public.platform_admins where user_id = (select auth.uid())) $$;

-- Every user of every tenant, with their last sign-in. Service role only.
create or replace function public.platform_users()
returns table (
  id uuid, email text, full_name text, role text, is_owner boolean,
  revoked_at timestamptz, created_at timestamptz, last_sign_in_at timestamptz, tenant_id uuid
)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.email, p.full_name, p.role::text, p.is_owner, p.revoked_at, p.created_at,
         u.last_sign_in_at, p.tenant_id
    from public.profiles p
    left join auth.users u on u.id = p.id
$$;
revoke all on function public.platform_users() from public, anon, authenticated;
grant execute on function public.platform_users() to service_role;

-- Modules (see src/lib/modules.ts): store, hr, recruitment, telegram, orders.
-- A new tenant starts with store + hr. The first tenant (the one that owned
-- the database before tenants existed) keeps everything it already used.
update public.tenants t
   set modules = (select array_agg(distinct m) from unnest(t.modules || '{recruitment,telegram}'::text[]) m)
 where t.id = (select id from public.tenants order by created_at, id limit 1)
   and 'orders' = any (t.modules);

commit;
