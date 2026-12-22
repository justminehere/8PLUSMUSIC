-- Level system: listening points and level completions
-- Points: 10 per full song-minute listened (awarded server-side by song-vote),
-- plus a completion bonus of 50 x level when a level is finalized.
-- These tables are written only by edge functions (service role); RLS denies
-- all direct browser access, so points can never be forged from the client.

CREATE TABLE IF NOT EXISTS public.level_progress (
  voter_id text PRIMARY KEY,
  points integer NOT NULL DEFAULT 0 CHECK (points >= 0),
  listening_seconds integer NOT NULL DEFAULT 0 CHECK (listening_seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.level_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  voter_id text NOT NULL,
  level integer NOT NULL CHECK (level BETWEEN 1 AND 20),
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  points_awarded integer NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (voter_id, level)
);

CREATE INDEX IF NOT EXISTS level_completions_voter_idx
  ON public.level_completions (voter_id, level);

ALTER TABLE public.level_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.level_completions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.level_progress FROM anon, authenticated;
REVOKE ALL ON public.level_completions FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.level_progress TO service_role;
GRANT SELECT, INSERT ON public.level_completions TO service_role;
