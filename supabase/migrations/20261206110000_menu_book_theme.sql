-- Menu book (owner, 2026-12-06): one menu per tenant, in the theme the tenant
-- picked (Classic, Modern, Elegant, Dark), shown with photos or as text only.
-- The theme is a business setting, so admins change it (business_settings'
-- update policy).
alter table public.business_settings
  add column if not exists menu_book_theme text not null default 'classic'
    check (menu_book_theme in ('classic', 'modern', 'elegant', 'dark'));

notify pgrst, 'reload schema';
