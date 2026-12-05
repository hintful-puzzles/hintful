/**
 * The live error marks, from where the board breaks its rules
 * (`docs/rendering.md` § "Live errors are the rules'"): what a game's redraw
 * paints red, read off the violations its `rules` report.
 */

import type { RulesOf } from "../contract/rules.ts";
import type { BreachLabel, Violation } from "../solve/describe-runtime.ts";

export interface LiveErrors {
  /** Per element of the answer, cell or edge: 1 where a violation other
   * than a pair is at it. */
  readonly at: Uint8Array;
  /** The two elements of each violation at exactly two, drawn between them
   * where the game has a mark for that (two tents touching). */
  readonly pairs: readonly (readonly [number, number])[];
  /** The clues broken, by kind, each by its index in its kind's list. */
  readonly clues: ReadonlyMap<string, ReadonlySet<number>>;
  /** The elements each broken clue is broken at, by kind and then by its
   * index: for a game that marks a clue toward a square (Mathrax's quarter
   * of a corner clue). Empty where its violations name none. */
  readonly clueAt: ReadonlyMap<string, ReadonlyMap<number, readonly number[]>>;
  /** The elements of each violation other than a clue's or a labeled one's,
   * by the statement it breaks: for a game that draws a rule's breach its
   * own way (Unruly's bar along a run of three), named by its module's
   * `RuleName`. */
  readonly byRule: ReadonlyMap<string, readonly (readonly number[])[]>;
  /** The labels of each violation the description labels (`breaches`),
   * drawn in place of its elements in error. */
  readonly labels: readonly BreachLabel[];
}

/** The marks of `violations` over `n` elements. */
function liveErrorsOf(violations: readonly Violation[], n: number): LiveErrors {
  const at = new Uint8Array(n);
  const pairs: [number, number][] = [];
  const clues = new Map<string, Set<number>>();
  const clueAt = new Map<string, Map<number, number[]>>();
  const byRule = new Map<string, (readonly number[])[]>();
  const labels: BreachLabel[] = [];
  for (const v of violations) {
    if (v.labels !== undefined) {
      labels.push(...v.labels);
      continue;
    }
    if (v.clue < 0) {
      const list = byRule.get(v.rule) ?? [];
      byRule.set(v.rule, list);
      list.push(v.at);
    }
    if (v.clue >= 0) {
      const kind = v.rule.slice("clue.".length);
      const s = clues.get(kind) ?? new Set<number>();
      clues.set(kind, s);
      s.add(v.clue);
      const byClue = clueAt.get(kind) ?? new Map<number, number[]>();
      clueAt.set(kind, byClue);
      const els = byClue.get(v.clue) ?? [];
      byClue.set(v.clue, els);
      for (const x of v.at) if (!els.includes(x)) els.push(x);
      continue;
    }
    if (v.at.length === 2) pairs.push([v.at[0], v.at[1]]);
    else for (const x of v.at) at[x] = 1;
  }
  return { at, pairs, clues, clueAt, byRule, labels };
}

/** The live errors of each state read on its own grid, by its rules. A state
 * is immutable (`engine-contract`), so its errors are a function of it, and a
 * frame asks for them once a layer, and a hint's frames several times over. */
const ownGridErrors = new WeakMap<object, WeakMap<object, LiveErrors>>();

/** The live errors of `state` as `g` holds its values: the state's own, or a
 * gesture's preview of them. */
export function liveErrors<State>(
  rules: RulesOf<State>,
  state: State,
  g?: ArrayLike<number>,
): LiveErrors {
  if (g !== undefined || typeof state !== "object" || state === null) {
    const grid = g ?? rules.grid(state);
    return liveErrorsOf(rules.violations(state, grid), grid.length);
  }
  let byState = ownGridErrors.get(rules);
  if (byState === undefined) {
    byState = new WeakMap();
    ownGridErrors.set(rules, byState);
  }
  let live = byState.get(state);
  if (live === undefined) {
    const grid = rules.grid(state);
    live = liveErrorsOf(rules.violations(state, grid), grid.length);
    byState.set(state, live);
  }
  return live;
}
