import { describe, expect, it } from 'vitest';
import type { AchievementDefinition } from '../types';
import { game, many, OPTIONS } from '../../../testing/achievement-games';
import { ACHIEVEMENTS } from '../catalogue/catalogue';
import { computeMetrics } from '../metrics/metrics';
import { evaluate } from './evaluate';

describe('evaluate', () => {
  const games = [game({ hintsUsed: 0, mistakes: 0 })];
  const metrics = computeMetrics({ games }, OPTIONS);

  it('returns what the event just earned', () => {
    const codes = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'game_completed' }).map(
      (entry) => entry.code,
    );
    expect(codes).toEqual(expect.arrayContaining(['first-win', 'hint-free-win', 'flawless']));
  });

  it('never awards the same achievement twice', () => {
    const first = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'game_completed' });
    const unlocked = new Set(first.map((entry) => entry.code));
    expect(evaluate(ACHIEVEMENTS, metrics, unlocked, { type: 'game_completed' })).toEqual([]);
    expect(evaluate(ACHIEVEMENTS, metrics, unlocked)).toEqual([]);
  });

  it('gives the same answer however many times it is re-run', () => {
    const run = () => evaluate(ACHIEVEMENTS, metrics, new Set()).map((entry) => entry.code);
    expect(run()).toEqual(run());
  });

  it('only checks definitions that listen for the event', () => {
    const codes = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'theme_changed' });
    expect(codes).toEqual([]);
    const hint = evaluate(ACHIEVEMENTS, metrics, new Set(), { type: 'hint_used' });
    expect(hint).toEqual([]);
  });

  it('checks everything when no event is given, so a fixed definition grants retroactively', () => {
    const codes = evaluate(ACHIEVEMENTS, metrics, new Set()).map((entry) => entry.code);
    expect(codes).toContain('first-win');
  });

  it('works with a custom definition and needs no change to the engine', () => {
    const custom: AchievementDefinition = {
      code: 'custom',
      name: 'Custom',
      description: 'Win twice.',
      group: 'progress',
      current: (m) => m.wins,
      target: 2,
      on: ['game_completed'],
      reward: { kind: 'theme', id: 'amoled' },
    };
    expect(evaluate([custom], metrics, new Set())).toEqual([]);
    const two = computeMetrics({ games: many(2) }, OPTIONS);
    expect(evaluate([custom], two, new Set())).toEqual([custom]);
  });
});
