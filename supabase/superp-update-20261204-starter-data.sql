-- Superp database (db.superp.app): starter data for every cafe.
-- Adds the function from migration 20261204100000 and fills in what is
-- missing for the cafes that already exist. Safe to run twice.
begin;

-- Starter data for a new tenant.
--
-- A fresh database gets its reference data from the early migrations (shifts,
-- payroll settings version, payment methods, "Uncategorized" master data, the
-- Daily allowance, the daily count formula, stations). create_tenant only
-- copied roles, units and categories, so a cafe that signed up had no payroll
-- settings ("No payroll settings configured."), no Day off / Unpaid /
-- No schedule shifts, no employment types, and a crew role with no
-- permissions.
--
-- seed_tenant_defaults(tenant) adds what is missing and never touches rows the
-- tenant already has, so it is safe to run again on an existing tenant.
-- create_tenant now calls it. Existing tenants are NOT backfilled here (the
-- first tenant has its own data); run the function by hand for those.

create or replace function public.seed_tenant_defaults(p_tenant uuid)
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare
  template uuid := (select id from tenants order by created_at, id limit 1);
  allowance uuid;
begin
  if not exists (select 1 from tenants where id = p_tenant) then
    raise exception 'Unknown tenant %', p_tenant;
  end if;

  -- Shifts. Day off / Unpaid / No schedule have no hours and are locked in the
  -- app (actions/shifts.ts); payroll and reports look them up by name.
  insert into shifts (tenant_id, name, start_time, end_time, break_minutes) values
    (p_tenant, 'Opening', '07:00', '15:00', 0),
    (p_tenant, 'Midday',  '11:00', '19:00', 0),
    (p_tenant, 'Closing', '15:00', '23:00', 0),
    (p_tenant, 'Day off', null, null, 0),
    (p_tenant, 'Unpaid', null, null, 0),
    (p_tenant, 'No schedule', null, null, 0)
  on conflict (tenant_id, name) do nothing;

  -- Payroll settings and the first effective-dated version, which payroll runs
  -- read.
  insert into payroll_settings (tenant_id)
  select p_tenant where not exists (select 1 from payroll_settings where tenant_id = p_tenant);
  insert into payroll_settings_versions
    (tenant_id, effective_date, cutoff_start_day, cutoff_end_day, payday,
     daily_allowance_by_attendance, deduct_absence_from_salary)
  select p_tenant, date '2026-01-01', s.cutoff_start_day, s.cutoff_end_day, s.payday,
         s.daily_allowance_by_attendance, s.deduct_absence_from_salary
    from payroll_settings s
   where s.tenant_id = p_tenant
     and not exists (select 1 from payroll_settings_versions v where v.tenant_id = p_tenant)
   limit 1;

  insert into attendance_settings (tenant_id)
  select p_tenant where not exists (select 1 from attendance_settings where tenant_id = p_tenant);

  -- The built-in Daily allowance (paid per day) and its first version.
  insert into allowances (tenant_id, name, is_default) values (p_tenant, 'Daily allowance', true)
  on conflict (tenant_id, name) do nothing;
  select id into allowance from allowances where tenant_id = p_tenant and is_default limit 1;
  if allowance is not null then
    insert into payroll_component_versions (tenant_id, component_id, effective_date, amount, rate_unit)
    select p_tenant, allowance, date '2026-01-01', 0, 'day'
     where not exists (select 1 from payroll_component_versions where component_id = allowance);
  end if;

  -- Crew master data: the employment types the app protects, and the
  -- "Uncategorized" fallback each list reassigns to on delete.
  insert into employment_statuses (tenant_id, name) values
    (p_tenant, 'Permanent'), (p_tenant, 'Contract'), (p_tenant, 'Part-time'), (p_tenant, 'Uncategorized')
  on conflict (tenant_id, name) do nothing;
  insert into departments (tenant_id, name) values (p_tenant, 'Uncategorized')
  on conflict (tenant_id, name) do nothing;
  insert into job_positions (tenant_id, name) values (p_tenant, 'Uncategorized')
  on conflict (tenant_id, name) do nothing;
  insert into job_levels (tenant_id, name) values (p_tenant, 'Uncategorized')
  on conflict (tenant_id, name) do nothing;

  -- Sales payment methods.
  insert into payment_methods (tenant_id, name) values (p_tenant, 'Cash'), (p_tenant, 'QRIS')
  on conflict (tenant_id, name) do nothing;

  -- Stations for items, recipes and prep orders.
  insert into stations (tenant_id, name, code) values (p_tenant, 'Bar', 'bar'), (p_tenant, 'Kitchen', 'kitchen')
  on conflict do nothing;

  -- Daily stock count formula: Purchase adds, R&D and Waste subtract.
  insert into daily_count_formulas (tenant_id, effective_date, attributes)
  select p_tenant, date '2026-01-01',
         '[{"key":"received","label":"Purchase","sign":"add"},
           {"key":"rnd","label":"R&D","sign":"subtract"},
           {"key":"waste","label":"Waste","sign":"subtract"}]'::jsonb
   where not exists (select 1 from daily_count_formulas where tenant_id = p_tenant);

  -- Role permissions: copy the template tenant's grants for the roles of the
  -- same name, when this tenant's role has none yet. (admin is a super role and
  -- needs none, but copying keeps the Roles page consistent.)
  if template is not null and template <> p_tenant then
    insert into role_permissions (tenant_id, role_id, permission_key)
    select p_tenant, mine.id, rp.permission_key
      from roles mine
      join roles theirs on theirs.tenant_id = template and theirs.name = mine.name
      join role_permissions rp on rp.role_id = theirs.id
     where mine.tenant_id = p_tenant
       and not exists (select 1 from role_permissions x where x.role_id = mine.id)
    on conflict do nothing;
  end if;
end $$;
revoke all on function public.seed_tenant_defaults(uuid) from public, anon, authenticated;
grant execute on function public.seed_tenant_defaults(uuid) to service_role;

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

  perform seed_tenant_defaults(tid);
  return tid;
end $$;
revoke all on function public.create_tenant(text, text, text[]) from public, anon, authenticated;
grant execute on function public.create_tenant(text, text, text[]) to service_role;

select public.seed_tenant_defaults(id) from public.tenants;
insert into supabase_migrations.schema_migrations(version, name) values ('20261204100000', 'tenant_starter_data') on conflict do nothing;
commit;
