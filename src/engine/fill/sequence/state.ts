/** What a board numbered along one path (`play.sequence`) keeps: the lines
 * the player drew between squares (`sequence.ts`). */

import { indexOf } from "../edit-writes.ts";
import { hasModeKey } from "../mode-keys.ts";
import type { BoardState } from "../state.ts";
import { setLine, settleLines } from "./sequence.ts";

export interface SequenceEdit {
  /** Square, square, ...: a line drawn between the two. */
  readonly join?: readonly number[];
  /** Square, square, ...: the line between the two taken away. */
  readonly part?: readonly number[];
}

export const sequenceState = {
  name: "sequence",
  claims: (module) => hasModeKey("sequence", module),
  fresh: () => new Set<number>(),
  asDealt: () => new Set<number>(),
  played: {
    write: (_dealt, now) => ({ lines: [...now] }),
    read: (_dealt, layer) => new Set(layer("lines")),
  },
  given: (module) => module.play?.sequence?.number ?? null,
  fields: ["join", "part"],
  // The lines parted, then those joined.
  apply(_module, was, edit: SequenceEdit, board) {
    const joins = new Set(was);
    const n = board.values.length;
    for (const [pairs, on] of [
      [edit.part ?? [], false],
      [edit.join ?? [], true],
    ] as const)
      for (let i = 0; i < pairs.length; i += 2)
        setLine(joins, n, indexOf(pairs[i], n), indexOf(pairs[i + 1], n), on);
    return joins;
  },
  settle: (module, _before, after) => settleLines(module, after),
} satisfies BoardState<ReadonlySet<number>>;
