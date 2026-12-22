/*
# Add server-tracked chart listening sessions

1. New table
- `chart_listen_sessions` records the voter identifier, song, listening start time, required playback duration, and completion time.

2. Security
- Row-level security is enabled and the table has no direct browser policies.
- The existing song-vote Edge Function uses the service role to create, complete, and validate sessions.

3. Integrity
- Required listening duration is limited to a safe range.
- One active session exists per song and voter identifier.
- Existing songs, votes, charts, and queue data are unchanged.
*/

CREATE TABLE IF NOT EXISTS public.chart_listen_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  upload_id uuid NOT NULL REFERENCES public.music_uploads(id) ON DELETE CASCADE,
  voter_id text NOT NULL CHECK (char_length(voter_id) BETWEEN 8 AND 160),
  started_at timestamptz NOT NULL DEFAULT now(),
  required_seconds integer NOT NULL CHECK (required_seconds BETWEEN 30 AND 3600),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (upload_id, voter_id)
);

CREATE INDEX IF NOT EXISTS chart_listen_sessions_voter_idx ON public.chart_listen_sessions (voter_id, upload_id);
ALTER TABLE public.chart_listen_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chart_listen_sessions FROM anon, authenticated;
