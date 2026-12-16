-- Sparring Simulator Pro の計測（1 月の有料版の判断用）
--
-- Why: Vercel Web Analytics が無効で trackEvent() の数が読めないため、
-- 「有料の案内を見た人数」「全局面を解くを押した人数」をここに残す。
-- 個人情報は持たない: anon_id はブラウザで作った乱数、user_id はログイン時のみ。
-- 書き込みは /api/simulator/event（service_role）だけ。anon/authenticated は deny-all。

CREATE TABLE IF NOT EXISTS public.simulator_events (
  id          BIGSERIAL PRIMARY KEY,
  event_type  TEXT NOT NULL CHECK (event_type IN (
                'page_view', 'scenario_start', 'scenario_end',
                'offer_view', 'unlock_click', 'checkout_start'
              )),
  anon_id     UUID NOT NULL,
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  scenario_id TEXT,
  ref         TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS simulator_events_type_created_idx
  ON public.simulator_events (event_type, created_at DESC);

ALTER TABLE public.simulator_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.simulator_events FROM anon, authenticated;
REVOKE USAGE, SELECT ON SEQUENCE public.simulator_events_id_seq FROM anon, authenticated;

CREATE POLICY "deny_all_anon_authenticated"
  ON public.simulator_events
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMENT ON TABLE public.simulator_events IS
  'Sparring Simulator Pro の計測。service_role only。1 月の有料版の判断に使う。';
