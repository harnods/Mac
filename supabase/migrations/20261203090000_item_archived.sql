-- Products that have been sold can't be deleted, only archived: an archived
-- product leaves the menu, orders and the default product list, but stays in
-- sales history and can be unarchived.
alter table public.items drop constraint if exists items_status_check;
alter table public.items add constraint items_status_check
  check (status = any (array['active'::text, 'draft'::text, 'archived'::text]));
