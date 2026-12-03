-- Stock adjustments: the free-text note gets its own column. The quick
-- Stock in/out dialog used to glue it onto the reason ("Correction — 18 Aug
-- Ricky New stock 14:50"), so the Reason column showed the note too. Split
-- those rows: the reason keeps the picked reason, the rest moves to note.
alter table public.stock_adjustments
  add column if not exists note text check (char_length(note) <= 300);

update public.stock_adjustments
set note = nullif(trim(substr(reason, strpos(reason, ' — ') + 3)), ''),
    reason = trim(split_part(reason, ' — ', 1))
where note is null
  and strpos(reason, ' — ') > 0;
