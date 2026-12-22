// Level definitions: names, level height (character climb height), and tasks.
// Each level has a themed task; three of them use the existing games
// (BeatCatch, CoverDetective, ThisOrThat) from Games.jsx.
export interface LevelDef {
  level: number;
  name: string;
  height: number; // level height in "steps" your listener character climbs
  task: string;
  game?: 'beat_catch' | 'cover_detective' | 'this_or_that';
  reward: number; // completion bonus points
}

const NAMES = [
  'First Listen', 'Rhythm Rookie', 'Beat Catcher', 'Cover Detective', 'Tune Explorer',
  'Melody Maker', 'Chart Climber', 'Sound Collector', 'Music Personality', 'Stage Runner',
  'Harmony Hero', 'Vinyl Voyager', 'Tempo Master', 'Song Scientist', 'Encore Artist',
  'Tour Traveler', 'Golden Ears', 'Superstar Listener', 'Legend of 8Plus', 'Music Monarch',
];

const HEIGHTS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 21, 24, 27, 30, 33, 36, 40, 44, 46, 48, 50];

const TASKS = [
  'Listen to one full song on the Charts page.',
  'Listen to two full songs on the Charts page.',
  'Play the Beat Catch game and catch 12 of 20 beats.',
  'Play Cover Detective and match every EP cover pair.',
  'Listen to five full songs on the Charts page.',
  'Vote (free boost) for your favorite chart song.',
  'Answer the Music Personality questions.',
  'Listen to ten full songs on the Charts page.',
  'Listen to three different artists in one session.',
  'Spend 20 minutes listening across any songs.',
  'Listen to fifteen full songs on the Charts page.',
  'Listen to a full song every day for three days.',
  'Listen to twenty-five full songs on the Charts page.',
  'Reach 500 listening points.',
  'Listen to thirty-five full songs on the Charts page.',
  'Listen to a full song from every artist on the chart.',
  'Reach 1,000 listening points.',
  'Listen to fifty full songs on the Charts page.',
  'Reach 2,000 listening points.',
  'Listen to one hundred full songs in total.',
];

export const LEVELS: LevelDef[] = Array.from({ length: 20 }, (_, i) => {
  const level = i + 1;
  const game = level === 3 ? 'beat_catch' : level === 4 ? 'cover_detective' : level === 9 ? 'this_or_that' : undefined;
  return {
    level,
    name: NAMES[i],
    height: HEIGHTS[i],
    task: TASKS[i],
    game,
    reward: level * 50,
  };
});

export function getLevel(level: number): LevelDef | undefined {
  return LEVELS.find((l) => l.level === level);
}
