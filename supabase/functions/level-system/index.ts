import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const MAX_LEVEL = 20;
const COMPLETION_BONUS_PER_LEVEL = 50;
// Deployed: level-system v2 with points, height and gated completions.

interface CompletionRow {
  level: number;
  completed_at: string;
}

// Level height: how high your listener character climbs as you earn points.
// Every 100 points = one height step, capped at 50 steps for level 20.
function levelHeight(points: number, completedLevels: number): number {
  return Math.min(50, Math.floor(points / 100) + completedLevels);
}

function schedule(completions: CompletionRow[], nowMs: number) {
  const done = new Set(completions.map((x) => x.level));
  let next = 1;
  while (done.has(next) && next <= MAX_LEVEL) next++;
  if (next > MAX_LEVEL) return { finished: true, nextLevel: null, unlockAt: null, unlocked: false };

  const waitMs = next < 3 ? 86400000 : 7 * 86400000;
  const previous = completions.find((x) => x.level === next - 1);
  const unlockAt = previous ? new Date(previous.completedAt).getTime() + waitMs : nowMs;
  return { finished: false, nextLevel: next, unlockAt: new Date(unlockAt).toISOString(), unlocked: nowMs >= unlockAt };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // GET /level-system?voter_id=xxx → level status, points and height
    if (req.method === "GET") {
      const voterId = new URL(req.url).searchParams.get("voter_id");
      if (!voterId) {
        return new Response(JSON.stringify({ error: "Missing voter_id" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: progress } = await supabase
        .from("level_progress")
        .select("points, listening_seconds")
        .eq("voter_id", voterId)
        .maybeSingle();

      const { data: completions } = await supabase
        .from("level_completions")
        .select("level, completed_at")
        .eq("voter_id", voterId)
        .order("level");

      const points = progress?.points ?? 0;
      const listeningSeconds = progress?.listening_seconds ?? 0;
      const doneLevels = (completions ?? []) as CompletionRow[];
      const sched = schedule(doneLevels, Date.now());

      return new Response(JSON.stringify({
        points,
        listening_seconds: listeningSeconds,
        level_height: levelHeight(points, doneLevels.length),
        completed_levels: doneLevels.map((c) => c.level),
        server_now: new Date().toISOString(),
        next_level: sched.nextLevel,
        unlock_at: sched.unlockAt,
        unlocked: sched.unlocked,
        finished: sched.finished,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // POST /level-system { voter_id, level, evidence } → finalize a level
    if (req.method === "POST") {
      const body = await req.json();
      const voterId = body?.voter_id;
      const level = Number(body?.level);
      if (!voterId || !Number.isInteger(level) || level < 1 || level > MAX_LEVEL) {
        return new Response(JSON.stringify({ error: "Invalid level submission" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Re-run the same schedule on the server so a locked level cannot be finalized.
      const { data: completions } = await supabase
        .from("level_completions")
        .select("level, completed_at")
        .eq("voter_id", voterId)
        .order("level");

      const doneLevels = (completions ?? []) as CompletionRow[];
      const sched = schedule(doneLevels, Date.now());
      if (sched.finished) {
        return new Response(JSON.stringify({ error: "All levels are already completed." }), {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!sched.unlocked || level !== sched.nextLevel) {
        return new Response(JSON.stringify({ error: "This level is still locked." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const bonus = level * COMPLETION_BONUS_PER_LEVEL;
      const { error: insertError } = await supabase
        .from("level_completions")
        .upsert({
          voter_id: voterId,
          level,
          evidence: body?.evidence ?? {},
          points_awarded: bonus,
        }, { onConflict: "voter_id,level" });
      if (insertError) {
        return new Response(JSON.stringify({ error: "Could not save your level completion." }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: newTotal } = await supabase.rpc("add_level_points", {
        p_voter_id: voterId,
        p_points: bonus,
        p_seconds: 0,
      });

      const totalCompletions = doneLevels.length + 1;
      return new Response(JSON.stringify({
        completed: true,
        points_awarded: bonus,
        total_points: newTotal ?? 0,
        level_height: levelHeight(newTotal ?? bonus, totalCompletions),
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
