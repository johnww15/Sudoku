import type { AchievementDefinition, AchievementEvent, AchievementMetrics } from '../types';

/** True once a definition's target has been reached. */
export function isEarned(definition: AchievementDefinition, metrics: AchievementMetrics): boolean {
  return definition.current(metrics) >= definition.target;
}

/**
 * The achievements newly earned because of `event`. Anything in `unlocked` is skipped, so
 * evaluating the same history again never awards the same achievement twice. Pass no event to
 * check everything, which is how a corrected definition grants retroactively.
 */
export function evaluate(
  definitions: readonly AchievementDefinition[],
  metrics: AchievementMetrics,
  unlocked: ReadonlySet<string>,
  event?: AchievementEvent,
): AchievementDefinition[] {
  return definitions.filter(
    (definition) =>
      !unlocked.has(definition.code) &&
      (event === undefined || definition.on.includes(event.type)) &&
      isEarned(definition, metrics),
  );
}
