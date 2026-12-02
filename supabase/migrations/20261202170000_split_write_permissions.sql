-- Split each module's "write" permission into Add (create) / Edit / Delete.
--
-- * Edit and Delete imply View (the app adds the View key when a role is saved);
--   Add alone doesn't, so a role can record entries it can't browse.
-- * Existing grants: write + read → create + edit + delete; write without read
--   (e.g. a bar role that only records sales) → create only, so nobody gains View.
-- * prep_orders:write ("Create & cancel") → prep_orders:create + prep_orders:cancel.
-- * RLS policies still say has_permission('<module>:write'); has_permission now
--   treats that as "any of the module's create / edit / delete / cancel keys".
--   The app enforces the finer split.

insert into public.permissions (key, module, action, description) values
  ('ingredients:create', 'ingredients', 'create', 'Add ingredients'),
  ('ingredients:edit', 'ingredients', 'edit', 'Edit ingredients'),
  ('ingredients:delete', 'ingredients', 'delete', 'Delete ingredients'),
  ('assets:create', 'assets', 'create', 'Add assets'),
  ('assets:edit', 'assets', 'edit', 'Edit assets'),
  ('assets:delete', 'assets', 'delete', 'Delete assets'),
  ('prep_items:create', 'prep_items', 'create', 'Add prep items'),
  ('prep_items:edit', 'prep_items', 'edit', 'Edit prep items'),
  ('prep_items:delete', 'prep_items', 'delete', 'Delete prep items'),
  ('products:create', 'products', 'create', 'Add products'),
  ('products:edit', 'products', 'edit', 'Edit products'),
  ('products:delete', 'products', 'delete', 'Delete products'),
  ('categories:create', 'categories', 'create', 'Add categories'),
  ('categories:edit', 'categories', 'edit', 'Edit categories'),
  ('categories:delete', 'categories', 'delete', 'Delete categories'),
  ('units:create', 'units', 'create', 'Add units'),
  ('units:edit', 'units', 'edit', 'Edit units'),
  ('units:delete', 'units', 'delete', 'Delete units'),
  ('locations:create', 'locations', 'create', 'Add locations'),
  ('locations:edit', 'locations', 'edit', 'Edit locations'),
  ('locations:delete', 'locations', 'delete', 'Delete locations'),
  ('stock_adjustments:create', 'stock_adjustments', 'create', 'Add stock adjustments'),
  ('stock_counts:create', 'stock_counts', 'create', 'Add stock counts'),
  ('stock_counts:edit', 'stock_counts', 'edit', 'Edit stock counts'),
  ('stock_counts:delete', 'stock_counts', 'delete', 'Delete stock counts'),
  ('daily_stock_counts:create', 'daily_stock_counts', 'create', 'Add daily stock counts'),
  ('daily_stock_counts:edit', 'daily_stock_counts', 'edit', 'Edit daily stock counts'),
  ('daily_stock_counts:delete', 'daily_stock_counts', 'delete', 'Delete daily stock counts'),
  ('recipes:create', 'recipes', 'create', 'Add recipes'),
  ('recipes:edit', 'recipes', 'edit', 'Edit recipes'),
  ('recipes:delete', 'recipes', 'delete', 'Delete recipes'),
  ('prep_orders:create', 'prep_orders', 'create', 'Add prep orders'),
  ('prep_orders:cancel', 'prep_orders', 'cancel', 'Cancel prep orders'),
  ('sales:create', 'sales', 'create', 'Add sales entries'),
  ('sales:edit', 'sales', 'edit', 'Edit sales entries'),
  ('sales:delete', 'sales', 'delete', 'Delete sales entries'),
  ('employees:create', 'employees', 'create', 'Add crew and HR records'),
  ('employees:edit', 'employees', 'edit', 'Edit crew and HR records'),
  ('employees:delete', 'employees', 'delete', 'Delete crew and HR records')
on conflict (key) do nothing;

-- Move existing grants.
with w as (
  select rp.role_id, split_part(rp.permission_key, ':', 1) as module,
         exists (select 1 from public.role_permissions r2
                 where r2.role_id = rp.role_id and r2.permission_key = split_part(rp.permission_key, ':', 1) || ':read') as has_read
  from public.role_permissions rp
  where rp.permission_key like '%:write'
)
insert into public.role_permissions (role_id, permission_key)
select w.role_id, w.module || ':' || a.action
from w
cross join (values ('create'), ('edit'), ('delete'), ('cancel')) as a(action)
where (a.action = 'create' or w.has_read)
  and exists (select 1 from public.permissions p where p.key = w.module || ':' || a.action)
on conflict do nothing;

-- Drop the module write keys (cascades their role grants). The legacy
-- inventory:* / stock:* keys aren't shown anywhere and stay as they are.
delete from public.permissions
where action = 'write' and module not in ('inventory', 'stock');

-- Policies written against '<module>:write' keep working.
create or replace function public.has_permission(perm text)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $$
  select exists (
    select 1
    from profiles p
    join roles r on r.name = p.role::text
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
