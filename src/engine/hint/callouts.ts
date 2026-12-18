/**
 * A description's callouts (`help.callouts`), spoken: the parts of a solved
 * board its compiled finders point at, each as a sentence whose references
 * mark them, which the midend shows as it shows a hint's step
 * (`Midend.showCallout`).
 */

import { parseClause } from "../../language/clause-notation.ts";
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
import type {
  CalloutMarks,
  CalloutRole,
  FoundCallouts,
  StatedCallout,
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

/** {@link drawnAs} for a `kind` whose element is the description's index. */
export const byIndex = <State>(kind: MarkKind<number>): DrawnAs<State> =>
  drawnAs(kind, (i) => i);

/** The square of a board `w` wide that index `i` names, for {@link drawnAs}. */
export const squareAt = (i: number, { w }: { readonly w: number }): Point => ({
  x: i % w,
  y: Math.floor(i / w),
});

/** What each sort a callout marks is drawn as, by the sort's name. */
export type Drawn<State> = Readonly<Record<string, DrawnAs<State>>>;

/** The words of `says`, each reference marking what `marks` gives it, drawn
 * as `drawn` draws its sort; a reference's `several` words where it marks
 * more than one element. */
function said<State>(
  says: string,
  counted: boolean,
  sorts: StatedCallout["sorts"],
  marks: CalloutMarks,
  state: State,
  drawn: Drawn<State>,
): Narration {
  const words = calloutPieces(parseClause(says), counted).map(
    ({ text, several, ref }) => {
      if (ref === null) return Narration.plain(text);
      const { role, name } = ref;
      const sort = sorts[role]?.[name] ?? "";
      const on = drawn[sort];
      if (on === undefined) throw new Error(`"${says}": the game draws no ${sort}`);
      const marked = marks[role]?.[name] ?? [];
      return on(role, marked, marked.length > 1 ? (several ?? text) : text, state);
    },
  );
  return Narration.join(words);
}

function spoken<State>(
  { stated, found }: FoundCallouts,
  state: State,
  drawn: Drawn<State>,
): readonly (Sentence | null)[] {
  return found.map((marks, i) => {
    if (marks === null) return null;
    const { says, sorts } = stated[i];
    const words = said(says, false, sorts, marks, state, drawn);
    return unshaped(phrase`${words}.`.capitalized(), "callout");
  });
}

/** A dead end's words (`hint.undo`), each reference outlining `cells`, the
 * claim's witnesses, drawn as the board draws a callout's cell, and closed
 * on the advice every dead end gives. */
export const undoWords =
  <State>(drawn: Drawn<State> = {}) =>
  (
    says: string,
    cells: readonly number[],
    state: State,
    at: { readonly w: number },
  ) => {
    const names = calloutPieces(parseClause(says), true).flatMap(({ ref }) =>
      ref === null ? [] : [ref.name],
    );
    const outline = Object.fromEntries(names.map((name) => [name, cells]));
    const sorts = Object.fromEntries(names.map((name) => [name, "cell"]));
    const cell = drawnAs(CELL, (i) => squareAt(i, at));
    const words = said(says, true, { outline: sorts }, { outline }, state, {
      cell,
      ...drawn,
    });
    return phrase`${words}. Undo.`.capitalized();
  };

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

/** A planning game's `Game.callouts`: {@link rulesCallouts}, its rules' finders
 * reading the position `positionOf` makes of a state. */
export const positionCallouts = <State, Position>(
  rulesOf: (s: State) => { callouts(p: Position): FoundCallouts },
  positionOf: (s: State) => Position,
  drawn?: Drawn<State>,
) => rulesCallouts({ callouts: (s) => rulesOf(s).callouts(positionOf(s)) }, drawn);
