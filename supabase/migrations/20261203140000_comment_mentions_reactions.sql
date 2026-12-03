-- Comments: @mentions and emoji reactions (replies are no longer offered).

-- Who a comment mentions: [{ "id": uuid, "name": "Full name" }] (for display
-- and, later, notifications).
alter table public.record_comments
  add column if not exists mentions jsonb not null default '[]'::jsonb;

create table if not exists public.record_comment_reactions (
  comment_id uuid not null references public.record_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id, emoji)
);

alter table public.record_comment_reactions enable row level security;

drop policy if exists "record_comment_reactions read" on public.record_comment_reactions;
create policy "record_comment_reactions read" on public.record_comment_reactions
  for select to authenticated using (true);

drop policy if exists "record_comment_reactions insert own" on public.record_comment_reactions;
create policy "record_comment_reactions insert own" on public.record_comment_reactions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "record_comment_reactions delete own" on public.record_comment_reactions;
create policy "record_comment_reactions delete own" on public.record_comment_reactions
  for delete to authenticated using (user_id = auth.uid());
