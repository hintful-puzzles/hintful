/**
 * A value a planning game's ruleset chooses, where the rulesets of one game
 * play on boards that are not alike: how many points a piece runs through, how
 * close the pile is drawn, what the status bar calls its pieces. A game whose
 * rulesets agree on a value, or that has none, states it once.
 */

/** A value for each of the choices of the size `by`, which is the ruleset, from
 * `from` up. */
export interface RulesetValues<T> {
  readonly by: string;
  readonly from: number;
  readonly each: readonly T[];
}

/** A value, or one for each ruleset. */
export type OfRuleset<T extends string | number | readonly number[]> =
  T | RulesetValues<T>;

/** The value `values` gives the ruleset of a board of `sizes`, the first's
 * where the sizes name none. */
export function rulesetValue<T>(
  { by, from, each }: RulesetValues<T>,
  sizes: object,
): T {
  const at = (sizes as Readonly<Record<string, number>>)[by] ?? from;
  return each[at - from];
}

/** `value` on a board of `sizes`. */
export const ofRuleset = <T extends string | number | readonly number[]>(
  value: OfRuleset<T>,
  sizes: object,
): T =>
  typeof value === "object" && "by" in value ? rulesetValue(value, sizes) : value;
