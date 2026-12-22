# Project memory

## Product intent & audience

- Music listening/engagement app ("music game"-style) with charts, live queue, and gamified progression.
- Visitors can view **published** user profiles, including each profile's avatar, character, and pet images; profiles can be private or published.
- Users listen to songs on a Charts page; listening drives progression.

## Brand personality & voice

- Playful, game-like, encouraging; level names range from "First Listen" to "Music Monarch" (20 levels, each with a task).
- Personality is expressed through the user's "listener character," whose climb height reflects progress.

## Visual design & UX direction

- Vite + React SPA using Tailwind CSS, JSX, hooks, and lucide-react icons (per `.bolt/prompt`; no extra UI/icon packages unless necessary).
- Progression UI: live countdown timers ("opens in 6d 23h 59m…"), locked/unlocked level states, progress bars, points and "level height" displays on a dedicated **/levels** page, reachable from the Live Queue page via button.
- Three EP covers are used in the "Cover Detective" game; mini-games include Beat Catch, Cover Detective, and Music Personality.
- Gamification pattern: pacing via scheduled unlocks (level schedule) enforced by a visible "Level Gate" to encourage daily return visits.

## Decisions, constraints & rationale

- **Data model:** profiles are public-readable only when published; private profiles remain restricted. Read access was opened specifically for published profiles so logged-out visitors can view them.
- **Server-authoritative progression:** listening points (10 pts per full song-minute) are awarded server-side when a song finishes, preventing client-side faking. Level-up bonuses: 50 × level number; level height = 1 step per 100 pts + 1 per completed level, capped at 50.
- **Level gating:** after completing a level, the next stays locked 1 day (levels 1–2) or 7 days (level 3+); the gate UI enforces this with a countdown.
- **Edge functions:** server functions (e.g., level awarding) must be deployed to take effect; deploys are nudged by touching the function file so the deployer detects changes.
- Build and typecheck health are treated as release gates; warnings are fixed when practical.
- Verify fixes directly against the database (e.g., simulate logged-out reads) before declaring a display issue resolved.

## Open questions & assumptions

- Some profiles may appear blank simply because they aren't set to "published" on the account page — user education point, not a bug.
- Exact design of non-game listening challenge tasks beyond "button to Charts" is still being refined.
- Assumed listening sessions can be reliably measured server-side to the full song-minute; edge cases (partial listens, replays) may need clarification.