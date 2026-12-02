-- A purchase request line may leave quantity and unit to the buyer
-- (createPurchaseRequest writes `qty: it.qty ?? null`). Production already has
-- these columns nullable (changed by hand); this brings the migrations in line.
ALTER TABLE public.purchase_request_items ALTER COLUMN qty DROP NOT NULL;
ALTER TABLE public.purchase_request_items ALTER COLUMN unit DROP NOT NULL;
