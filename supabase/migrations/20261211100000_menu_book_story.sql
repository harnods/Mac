-- Menu book "Story" theme (owner, 2026-12-11): an editorial A4 book (cover
-- with a hero photo and the cafe's story, then one page per chapter: title,
-- intro, photos with captions, categories with a note, a closing line). Admins
-- customise it on a canvas: every text and photo can be changed, pages moved,
-- hidden or added. The layout lives in menu_book_story (null = the default,
-- built from the menu's categories); prices and items always come from the
-- products themselves.
alter table public.business_settings drop constraint if exists business_settings_menu_book_theme_check;
alter table public.business_settings
  add constraint business_settings_menu_book_theme_check
    check (menu_book_theme in ('classic', 'modern', 'elegant', 'dark', 'story'));

alter table public.business_settings
  add column if not exists menu_book_story jsonb;

notify pgrst, 'reload schema';
