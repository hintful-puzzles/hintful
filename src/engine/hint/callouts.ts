/**
 * A description's callouts (`help.callouts`), spoken: the parts of a solved
 * board its compiled finders point at, each as a sentence whose references
 * mark them, which the midend shows as it shows a hint's step
 * (`Midend.showCallout`).
 */

import {
  CELL,
  type MarkKind,
  mark,
  Narration,
  phrase,
  type Sentence,
  unshaped,
  whole,
} from "../contract/hint-words.ts";
import type { RulesOf } from "../contract/rules.ts";
import type { Point } from "../contract/types.ts";
import {
  type CalloutRole,
  describedSpace,
  type FoundCallouts,
  type GridSpace,
} from "../solve/describe-runtime.ts";
import { calloutPieces } from "./stated-clauses.ts";

/** The words of a reference to the elements of one sort that `indices` name
 * in the description, marking what the renderer draws them as. */
type DrawnAs<State> = (
  role: CalloutRole,
  indices: readonly number[],
  words: string,
  state: State,
) => Narration;

/** A sort's elements drawn as `kind`'s, `at` giving the one each index of the
 * description names. */
export const drawnAs =
  <E, State = unknown>(
    kind: MarkKind<E>,
    at: (index: number, state: State) => E,
  ): DrawnAs<State> =>
  (role, indices, words, state) =>
    mark.as(
      role,
      role === "stripes" ? whole(kind) : kind,
      indices.map((i) => at(i, state)),
      words,
    );

/** The square of a board `w` wide that index `i` names, for {@link drawnAs}. */
export const squareAt = (i: number, { w }: { readonly w: number }): Point => ({
  x: i % w,
  y: Math.floor(i / w),
});

/** What each sort a callout marks is drawn as, by the sort's name. */
type Drawn<State> = Readonly<Record<string, DrawnAs<State>>>;

function spoken<State>(
  { stated, found }: FoundCallouts,
  state: State,
  drawn: Drawn<State>,
): readonly (Sentence | null)[] {
  return found.map((marks, i) => {
    if (marks === null) return null;
    const { says, sorts } = stated[i];
    const words = calloutPieces(says).map(({ text, ref }) => {
      if (ref === null) return Narration.plain(text);
      const { role, name } = ref;
      const sort = sorts[role]?.[name] ?? "";
      const on = drawn[sort];
      if (on === undefined)
        throw new Error(`callout "${says}": the game draws no ${sort}`);
      return on(role, marks[role]?.[name] ?? [], text, state);
    });
    return unshaped(phrase`${Narration.join(words)}.`.capitalized(), "callout");
  });
}

/** The callouts `rules` finds, each cell drawn as the board's `CELL` but where
 * `drawn` says otherwise. The midend speaks `Game.rules`' so for a game that
 * declares no `callouts`. One that draws a sort its own way declares them
 * with `drawn`, and one with no `Game.rules` with a reading of its own. */
export const rulesCallouts =
  <State>(rules: Pick<RulesOf<State>, "callouts">, drawn: Drawn<State> = {}) =>
  (state: State): readonly (Sentence | null)[] => {
    const found = rules.callouts(state);
    const cell = drawnAs(CELL, (i) => squareAt(i, found));
    return spoken(found, state, { cell, ...drawn });
  };

/** A planning game's `Game.callouts`: `module`'s finders read its position,
 * and `cell` is the kind its renderer paints a cell on, by index. */
export const positionCallouts =
  <Position>(
    module: {
      readonly units: readonly string[];
      readonly CALLOUTS: FoundCallouts["stated"];
      callouts(p: Position, sp: GridSpace): FoundCallouts["found"];
    },
    cell: MarkKind<number>,
  ) =>
  (
    s: Position & { readonly w: number; readonly h: number },
  ): readonly (Sentence | null)[] => {
    const found = module.callouts(s, describedSpace(module.units, s.w, s.h));
    return spoken({ w: s.w, stated: module.CALLOUTS, found }, s, {
      cell: drawnAs(cell, (i) => i),
    });
  };
