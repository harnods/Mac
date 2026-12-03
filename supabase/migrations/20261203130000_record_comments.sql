-- Comments with replies on records (daily stock counts, stock counts, stock
-- adjustments, ...). One table for every record type: record_type + record_id.
-- A reply points at the comment it answers (parent_id); replies are one level
-- deep (the app attaches a reply-to-a-reply to the same thread).

create table if not exists public.record_comments (
  id uuid primary key default gen_random_uuid(),
  record_type text not null check (record_type in ('daily_stock_count', 'stock_count', 'stock_adjustment')),
  record_id uuid not null,
  parent_id uuid references public.record_comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  author_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists record_comments_record_idx on public.record_comments (record_type, record_id, created_at);

alter table public.record_comments enable row level security;

drop policy if exists "record_comments read" on public.record_comments;
create policy "record_comments read" on public.record_comments
  for select to authenticated using (true);

drop policy if exists "record_comments insert" on public.record_comments;
create policy "record_comments insert" on public.record_comments
  for insert to authenticated with check (author_id = auth.uid());

drop policy if exists "record_comments delete own" on public.record_comments;
create policy "record_comments delete own" on public.record_comments
  for delete to authenticated using (author_id = auth.uid() or public.is_admin());
