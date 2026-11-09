-- Write actions proposed via the Telegram bot (stock adjustment, daily count,
-- PR approve/reject, WIP production, sell price). Claude can only PROPOSE; a row
-- here is executed only when the same Telegram user presses ✅ before it expires.
-- Admin/owner only (enforced in the app). Service role only — no RLS policies.

CREATE TABLE IF NOT EXISTS public.telegram_pending_actions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_user_id bigint NOT NULL,
  profile_id       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind             text NOT NULL CHECK (kind IN ('stock_adjustment', 'daily_count', 'pr_decision', 'prep_production', 'sell_price')),
  payload          jsonb NOT NULL,
  summary          text NOT NULL,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'executing', 'executed', 'failed', 'cancelled')),
  result           text,
  expires_at       timestamptz NOT NULL DEFAULT now() + interval '30 minutes',
  created_at       timestamptz NOT NULL DEFAULT now(),
  executed_at      timestamptz
);

CREATE INDEX IF NOT EXISTS telegram_pending_actions_user_idx
  ON public.telegram_pending_actions (telegram_user_id, created_at DESC);

ALTER TABLE public.telegram_pending_actions ENABLE ROW LEVEL SECURITY;
