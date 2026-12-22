export const DAY = 86400000;
export function waitAfter(level) { return level < 3 ? DAY : 7 * DAY; }
export function schedule(completions, now = Date.now()) {
 const done = new Set(completions.map(x => x.level));
 let next = 1; while (done.has(next) && next <= 20) next++;
 if (next > 20) return {finished: true, nextLevel: null, unlockAt: null, unlocked: false};
 const previous = completions.find(x => x.level === next - 1);
 const unlockAt = previous ? new Date(previous.completedAt).getTime() + waitAfter(previous.level) : now;
 return {finished: false, nextLevel: next, unlockAt, unlocked: now >= unlockAt};
}
export function remainingLabel(ms) {
 const seconds = Math.max(0, Math.ceil(ms / 1000));
 const d = Math.floor(seconds / 86400), h = Math.floor(seconds % 86400 / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
 return `${d}d ${h}h ${m}m ${s}s`;
}
