import { useCallback, useEffect, useState } from 'react';
import { Music, Trophy, ArrowUp, Lock, CheckCircle2, Play } from 'lucide-react';
import { fetchEdgeJson, isSupabaseConfigured } from '../lib/fetchEdge';
import { getOrCreateVoterId } from '../lib/voterId';
import { LEVELS, getLevel, type LevelDef } from '../lib/levels';
import { remainingLabel } from '../lib/levelSchedule.mjs';
import { BeatCatch, CoverDetective, ThisOrThat } from './Games';
import ArcadeBackButton from './ArcadeBackButton';

interface LevelStatus {
  points: number;
  listening_seconds: number;
  level_height: number;
  completed_levels: number[];
  server_now: string;
  next_level: number | null;
  unlock_at: string | null;
  unlocked: boolean;
  finished: boolean;
}

function LevelCard({ def, done, current }: { def: LevelDef; done: boolean; current: boolean }) {
  return (
    <div
      className={`rounded-xl p-4 transition-all ${
        done
          ? 'border border-teal-500/30 bg-teal-500/5'
          : current
          ? 'border border-pink-500/40 bg-pink-500/5 ring-1 ring-pink-500/40'
          : 'border border-white/5 bg-white/[0.02]'
      }`}
    >
      <div className="flex items-center gap-4">
        <div
          className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 font-black text-sm"
          style={{
            background: done ? 'rgba(45,212,191,0.15)' : current ? 'rgba(236,72,153,0.15)' : 'rgba(255,255,255,0.04)',
            color: done ? '#2dd4bf' : current ? '#ec4899' : '#52525b',
            border: `1px solid ${done ? 'rgba(45,212,191,0.4)' : current ? 'rgba(236,72,153,0.5)' : 'rgba(255,255,255,0.08)'}`,
          }}
        >
          {done ? <CheckCircle2 size={20} /> : def.level}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-white text-sm flex items-center gap-2">
            {def.name}
            {current && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-black">NEXT UP</span>}
          </p>
          <p className="text-xs text-zinc-500 mt-0.5">{def.task}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-xs font-bold text-teal-300 flex items-center gap-1 justify-end">
            <ArrowUp size={12} /> {def.height}
          </p>
          <p className="text-[10px] text-zinc-600">+{def.reward} pts</p>
        </div>
      </div>
    </div>
  );
}

export default function LevelsPage() {
  const [status, setStatus] = useState<LevelStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completeMsg, setCompleteMsg] = useState<string | null>(null);
  const voterIdRef = useState(() => getOrCreateVoterId())[0];

  const loadStatus = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setError('The level system is temporarily unavailable.');
      setLoading(false);
      return;
    }
    const data = await fetchEdgeJson<LevelStatus>(`level-system?voter_id=${encodeURIComponent(voterIdRef)}`);
    setStatus(data);
    setError('');
    setLoading(false);
  }, [voterIdRef]);

  useEffect(() => {
    loadStatus().catch(() => {
      setError('Could not load your level progress. Please try again later.');
      setLoading(false);
    });
  }, [loadStatus]);

  const currentDef = status?.next_level ? getLevel(status.next_level) : undefined;

  const handleSubmit = useCallback(
    async (evidence: Record<string, unknown>) => {
      if (!status?.next_level) throw new Error('No level is active.');
      try {
        const data = await fetchEdgeJson<{ completed: boolean; points_awarded: number; total_points: number; level_height: number }>(
          'level-system',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ voter_id: voterIdRef, level: status.next_level, evidence }),
          },
        );
        setCompleteMsg(`Level ${status.next_level} completed! +${data.points_awarded} points. Your listener height is now step ${data.level_height}.`);
        setTimeout(() => setCompleteMsg(null), 8000);
        await loadStatus();
      } finally {
      }
    },
    [status?.next_level, voterIdRef, loadStatus],
  );

  const renderGame = () => {
    if (!currentDef) return null;
    if (currentDef.game === 'beat_catch') return <BeatCatch onSubmit={handleSubmit} />;
    if (currentDef.game === 'cover_detective') {
      const cards = LEVELS.length ? [
        { id: 'dachshund-ep1', title: 'dachshund.land EP 1', url: '/dachshu8ndecover.png' },
        { id: 'dachshund-ep2', title: 'dachshund.land EP 2', url: '/ChatGPT_Image_Aug_22,_2026,_12_14_02_PM.png' },
        { id: 'bunny-land', title: 'bunny.land', url: '/bunnyland_cover.png' },
      ] : [];
      return <CoverDetective cards={cards} onSubmit={handleSubmit} />;
    }
    if (currentDef.game === 'this_or_that') {
      const questions = [
        { id: 'q1', label: 'Pick your vibe:', options: [{ id: 'a', label: 'Bass-heavy' }, { id: 'b', label: 'Acoustic' }] },
        { id: 'q2', label: 'Best time for music:', options: [{ id: 'a', label: 'Morning' }, { id: 'b', label: 'Late night' }] },
        { id: 'q3', label: 'Dance or listen:', options: [{ id: 'a', label: 'Dance' }, { id: 'b', label: 'Listen' }] },
      ];
      return <ThisOrThat questions={questions} onSubmit={handleSubmit} />;
    }
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5 text-center">
        <p className="text-sm text-zinc-400">{currentDef.task}</p>
        <a href="/chart" className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl font-bold text-black text-sm" style={{ background: 'linear-gradient(90deg, #ec4899, #2dd4bf)' }}>
          <Play size={16} /> Go listen on the Charts
        </a>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="fixed top-1/4 left-1/4 w-96 h-96 rounded-full bg-pink-500 opacity-10 blur-3xl pointer-events-none" />
      <div className="fixed bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-teal-400 opacity-10 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-2xl mx-auto px-6 py-16">
        <ArcadeBackButton href="/chart" label="BACK TO CHARTS" />

        <div className="text-center mb-8">
          <h1 className="font-black tracking-tighter leading-none mb-3" style={{ fontSize: 'clamp(2.5rem, 8vw, 4rem)' }}>
            <span className="text-white">8</span>
            <span className="bg-gradient-to-r from-pink-400 via-teal-300 to-pink-400 bg-clip-text text-transparent">Plus</span>
            <span className="text-white">Levels</span>
          </h1>
          <p className="text-zinc-500 text-xs tracking-[0.3em] uppercase">Listen • Earn • Climb</p>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block w-8 h-8 border-2 border-pink-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-zinc-500 text-sm">Loading your level progress...</p>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <p className="text-zinc-500 text-sm">{error}</p>
          </div>
        ) : status ? (
          <>
            {/* Points + height summary */}
            <div className="grid grid-cols-3 gap-3 mb-8">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
                <Music size={18} className="mx-auto text-pink-400 mb-2" />
                <p className="font-black text-2xl text-white">{status.points}</p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Level Points</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
                <ArrowUp size={18} className="mx-auto text-teal-300 mb-2" />
                <p className="font-black text-2xl text-white">{status.level_height}</p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Level Height</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
                <Trophy size={18} className="mx-auto text-amber-400 mb-2" />
                <p className="font-black text-2xl text-white">{status.completed_levels.length}<span className="text-zinc-600 text-sm">/20</span></p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Levels Done</p>
              </div>
            </div>

            <p className="text-center text-xs text-zinc-600 mb-8">
              Earn 10 points for every full song-minute you listen on the Charts page. Every 100 points lifts your listener one height step.
            </p>

            {completeMsg && (
              <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 px-4 py-3 mb-6 text-center">
                <p className="text-sm text-teal-300">{completeMsg}</p>
              </div>
            )}

            {/* Current level with gate */}
            {status.finished ? (
              <div className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-6 mb-8 text-center">
                <Trophy size={32} className="mx-auto text-amber-400 mb-3" />
                <h2 className="font-black text-lg text-white mb-1">All 20 levels completed!</h2>
                <p className="text-sm text-zinc-400">You are a true Music Monarch. Keep listening to grow your points and height.</p>
              </div>
            ) : status.unlocked && currentDef ? (
              <div className="mb-8">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-black text-lg text-white">
                    Level {currentDef.level}: {currentDef.name}
                  </h2>
                  <span className="text-[10px] text-zinc-500">Height {currentDef.height}</span>
                </div>
                {renderGame()}
              </div>
            ) : currentDef ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mb-8 text-center" role="timer">
                <Lock size={24} className="mx-auto text-zinc-600 mb-3" />
                <h2 className="font-black text-lg text-white mb-1">Level {currentDef.level}: {currentDef.name}</h2>
                <p className="text-sm text-zinc-400 mb-3">Your next level opens {status.unlock_at ? new Date(status.unlock_at).toLocaleString() : 'soon'}.</p>
                <p className="font-mono font-black text-xl text-pink-400">{status.unlock_at ? remainingLabel(new Date(status.unlock_at).getTime() - Date.now()) : ''}</p>
                <p className="text-xs text-zinc-600 mt-3">Keep listening — points keep counting while you wait.</p>
              </div>
            ) : null}

            {/* Level list */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold tracking-widest uppercase text-zinc-400 mb-3">All Levels</h3>
              {LEVELS.map((def) => (
                <LevelCard key={def.level} def={def} done={status.completed_levels.includes(def.level)} current={status.next_level === def.level} />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
