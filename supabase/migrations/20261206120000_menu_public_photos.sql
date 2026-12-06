-- The public menu shows one variant, the one the admin picked when sharing:
-- with photos (the default) or text only. Customers get no choice.
alter table public.business_settings
  add column if not exists menu_public_photos boolean not null default true;

notify pgrst, 'reload schema';
