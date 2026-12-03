-- Locations become Stations: one master list (Bar, Kitchen, 1st Floor, ...)
-- used for where an asset sits AND which station makes a product / recipe
-- (order screen, docket printer, role scope). Before this, product/recipe
-- station was a fixed 'bar' | 'kitchen'.
--
-- items.station / recipes.station keep holding a short code ('bar',
-- 'kitchen', '1st-floor', ...) so existing data and code keep working; the
-- code now references stations(code). Permission keys stay 'recipes:<code>'
-- (the existing recipes:bar / recipes:kitchen), kept in the permissions
-- catalog by a trigger so new stations can be granted to roles.

alter table if exists public.locations rename to stations;
alter index if exists locations_pkey rename to stations_pkey;
alter index if exists locations_name_key rename to stations_name_key;

alter table public.stations add column if not exists code text;

-- A url/permission-safe code from the name; reserved words get a suffix so
-- 'recipes:<code>' never collides with recipes:view / create / edit / ...
create or replace function public.station_code(name text)
returns text language sql immutable as $$
  select case
    when c in ('read', 'view', 'write', 'create', 'edit', 'delete', 'open', 'all', 'station') then c || '-station'
    else c
  end
  from (select coalesce(nullif(trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''), 'station') as c) s
$$;

update public.stations set code = public.station_code(name) where code is null;
-- Bar and Kitchen keep the codes every product and recipe already uses.
update public.stations set code = 'bar' where lower(name) = 'bar';
update public.stations set code = 'kitchen' where lower(name) = 'kitchen';
insert into public.stations (name, code) values ('Bar', 'bar') on conflict (name) do update set code = 'bar';
insert into public.stations (name, code) values ('Kitchen', 'kitchen') on conflict (name) do update set code = 'kitchen';

alter table public.stations alter column code set not null;
create unique index if not exists stations_code_key on public.stations (code);

-- New stations get a code from their name (unique: -2, -3, ... on a clash).
create or replace function public.stations_set_code()
returns trigger language plpgsql as $$
declare
  base text;
  n int := 1;
begin
  if new.code is null or new.code = '' then
    base := public.station_code(new.name);
    new.code := base;
    while exists (select 1 from public.stations where code = new.code and id <> new.id) loop
      n := n + 1;
      new.code := base || '-' || n;
    end loop;
  end if;
  return new;
end
$$;
drop trigger if exists stations_code on public.stations;
create trigger stations_code before insert on public.stations
  for each row execute function public.stations_set_code();

-- Product / recipe station: any station, by code.
alter table public.items drop constraint if exists items_station_check;
alter table public.recipes drop constraint if exists recipes_station_check;
alter table public.items drop constraint if exists items_station_fkey;
alter table public.items add constraint items_station_fkey
  foreign key (station) references public.stations (code) on update cascade on delete set null;
alter table public.recipes drop constraint if exists recipes_station_fkey;
alter table public.recipes add constraint recipes_station_fkey
  foreign key (station) references public.stations (code) on update cascade on delete set null;

-- One "limit to this station's recipes" permission per station.
create or replace function public.stations_sync_permission()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from public.permissions where key = 'recipes:' || old.code;
    return old;
  end if;
  insert into public.permissions (key, module, action, description)
  values ('recipes:' || new.code, 'recipes', new.code, 'Limit recipe access to ' || new.name || ' recipes')
  on conflict (key) do update set description = excluded.description;
  return new;
end
$$;
drop trigger if exists stations_permission on public.stations;
create trigger stations_permission after insert or update of name or delete on public.stations
  for each row execute function public.stations_sync_permission();

insert into public.permissions (key, module, action, description)
select 'recipes:' || code, 'recipes', code, 'Limit recipe access to ' || name || ' recipes' from public.stations
on conflict (key) do update set description = excluded.description;

-- A role limited to some stations sees only those (plus uncategorized).
-- Mirrors src/lib/permissions.ts allowedRecipeStations().
create or replace function public.has_recipe_station_access(station text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  allowed text[];
begin
  if station is null then return true; end if;
  if public.is_admin() then return true; end if;
  if exists (select 1 from profiles where id = auth.uid() and is_owner) then return true; end if;
  select array_agg(s.code) into allowed
    from public.stations s
   where public.has_permission('recipes:' || s.code);
  if allowed is null or array_length(allowed, 1) = (select count(*) from public.stations) then
    return true; -- no limit (none, or every station)
  end if;
  return station = any (allowed);
end;
$$;
