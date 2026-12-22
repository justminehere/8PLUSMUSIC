// Type declarations for the two existing JavaScript modules used by LevelsPage.
declare module './levelSchedule.mjs' {
  export function remainingLabel(ms: number): string;
  export const DAY: number;
  export function waitAfter(level: number): number;
  export function schedule(
    completions: { level: number; completedAt: number | string }[],
    now?: number,
  ): { finished: boolean; nextLevel: number | null; unlockAt: number | null; unlocked: boolean };
}

declare module '../components/Games' {
  import type { ComponentType } from 'react';
  type SubmitFn = (evidence: Record<string, unknown>) => Promise<void> | void;
  export const BeatCatch: ComponentType<{ onSubmit: SubmitFn }>;
  export const MysterySounds: ComponentType<{ clips?: unknown[]; onSubmit: SubmitFn }>;
  export const ThisOrThat: ComponentType<{ questions?: unknown[]; onSubmit: SubmitFn }>;
  export const TinyDJ: ComponentType<{ samples?: unknown[]; onSubmit: SubmitFn }>;
  export const WorldMatch: ComponentType<{ pairs?: unknown[]; onSubmit: SubmitFn }>;
  export const CoverDetective: ComponentType<{ cards?: unknown[]; onSubmit: SubmitFn }>;
  export const AnimalBand: ComponentType<{ animals?: unknown[]; instruments?: unknown[]; onSubmit: SubmitFn }>;
  export default function LevelGame(props: { level: number; content?: unknown; onSubmit: SubmitFn }): JSX.Element;
}
