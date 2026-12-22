/*
# Preserve exact short-song listening durations

1. Data integrity
- Allows chart media shorter than 30 seconds to use its actual duration.
- The upper safety limit remains 3600 seconds.
- Existing listening sessions are unchanged.
*/

ALTER TABLE public.chart_listen_sessions DROP CONSTRAINT IF EXISTS chart_listen_sessions_required_seconds_check;
ALTER TABLE public.chart_listen_sessions ADD CONSTRAINT chart_listen_sessions_required_seconds_check CHECK (required_seconds BETWEEN 1 AND 3600);
