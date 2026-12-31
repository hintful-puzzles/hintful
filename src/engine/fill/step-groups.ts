/**
 * The steps a mode's planner speaks, grouped by what of the board it speaks
 * them on. The compiler holds a description to word them, and the type of the
 * mode's words asks for the same ones, both from the one table. A leaf, so that
 * the compiler reads it with nothing of the engine's behind it.
 */

/** Steps spoken where the board has one of each list in `when`: on every board
 * where there is no list. */
interface StepGroup {
  readonly when: readonly (readonly string[])[];
  readonly steps: readonly string[];
}

/** The steps of `groups` spoken on a board that has `has`. */
export const stepsSpoken = <const G extends readonly StepGroup[]>(
  groups: G,
  has: readonly string[],
): readonly G[number]["steps"][number][] =>
  groups
    .filter(({ when }) => when.every((any) => any.some((x) => has.includes(x))))
    .flatMap(({ steps }) => steps);

type Met<When extends readonly unknown[], Has> = When extends readonly [
  infer Any extends readonly string[],
  ...infer Rest,
]
  ? [Extract<Any[number], Has>] extends [never]
    ? false
    : Met<Rest, Has>
  : true;

/** {@link stepsSpoken}, as a type: the ids spoken on a board that has `Has`. */
export type StepsSpoken<G extends readonly StepGroup[], Has> = {
  [I in keyof G]: Met<G[I]["when"], Has> extends true ? G[I]["steps"][number] : never;
}[number];
