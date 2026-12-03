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
