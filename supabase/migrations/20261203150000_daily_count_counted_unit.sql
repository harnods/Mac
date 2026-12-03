-- Daily stock count: the closing count can be typed in another unit of the
-- item (carton, bottle, pack). counted_qty stays in the line's stock unit (the
-- formula and on hand use it); these keep what was typed, to show it again.
alter table public.daily_stock_count_items
  add column if not exists counted_unit text,
  add column if not exists counted_input_qty numeric;
