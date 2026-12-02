-- Revoking a user no longer deletes them. Deleting the auth user cascaded to
-- the profile, and the 58 "who" columns pointing at profiles (updated_by,
-- created_by, …) are ON DELETE SET NULL: every record the person had touched
-- lost its author, and the touch_updated_at trigger then stamped each of
-- those rows as updated "now".
--
-- Now a revoked user keeps their profile (so history still names them),
-- marked with revoked_at; their auth user is banned, so they can't sign in.

alter table public.profiles
  add column if not exists revoked_at timestamptz;

comment on column public.profiles.revoked_at is
  'When the user''s access was revoked. Revoked users keep their profile (history keeps their name) but can''t sign in.';

-- updated_at only moves for a real change: an update that touches nothing but
-- the audit columns (e.g. an author cleared by a cascade) keeps the old date.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'updated_at' - 'updated_by') = (to_jsonb(old) - 'updated_at' - 'updated_by') then
    new.updated_at = old.updated_at;
  else
    new.updated_at = now();
  end if;
  return new;
end
$$;

-- The categories table has its own copy of the same trigger function.
create or replace function public.touch_categories_updated_at()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'updated_at' - 'updated_by') = (to_jsonb(old) - 'updated_at' - 'updated_by') then
    new.updated_at = old.updated_at;
  else
    new.updated_at = now();
  end if;
  return new;
end
$$;
