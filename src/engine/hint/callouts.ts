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
import {
  describedSpace,
  type FoundCallouts,
  type GridSpace,
} from "../solve/describe-runtime.ts";
import { calloutPieces } from "./stated-clauses.ts";

/** What a sort's elements are drawn on: the kind the renderer paints, and
 * the element of it each index of the description names. */
interface DrawnAs<E> {
  readonly kind: MarkKind<E>;
  at(index: number): E;
}

function spoken<E>(
  { stated, found }: FoundCallouts,
  drawn: Readonly<Record<string, DrawnAs<E>>>,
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
      const kind = role === "stripes" ? whole(on.kind) : on.kind;
      return mark.as(role, kind, (marks[role]?.[name] ?? []).map(on.at), text);
    });
    return unshaped(phrase`${Narration.join(words)}.`.capitalized(), "callout");
  });
}

/** The callouts `Game.rules` finds, each cell drawn as the board's `CELL`:
 * what a game that declares no `callouts` of its own has. */
export const rulesCallouts = (found: FoundCallouts): readonly (Sentence | null)[] =>
  spoken(found, {
    cell: {
      kind: CELL,
      at: (i) => ({ x: i % found.w, y: Math.floor(i / found.w) }),
    },
  });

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
    return spoken(
      { w: s.w, stated: module.CALLOUTS, found },
      { cell: { kind: cell, at: (i) => i } },
    );
  };
