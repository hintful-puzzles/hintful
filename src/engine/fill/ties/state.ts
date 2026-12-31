/** The ties a player made (`play.tie`): what the board keeps of them, how the
 * answer judges one, and how the ladder and the hint read it. */

import { CELL, type MarkKind } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import type { FillModule } from "../board.ts";
import { elementAtPoint, pointOfElement } from "../edge-target.ts";
import { edited } from "../edit-writes.ts";
import { spaceOf } from "../space.ts";
import { boardSlot, type ExtraPart, layerPlayed, type MarkRecord } from "../state.ts";

/** What an edit says of the ties. */
export interface TieEdit {
  /** Edge, 1 or 0, ...: the edge tied or let go. */
  readonly tie?: readonly number[];
}

/** 1 an edge the player tied, by the space's own numbering. */
export const tieSlot = boardSlot<Uint8Array>("tie");

/** A side a step asks the player to tie, at its half-grid point. */
export const ASKED_TIE: MarkKind<Point> = { name: "tie", key: CELL.key };

/** Each tie the answer does not bear out (`tieHolds`). */
const tie: MarkRecord<"tie"> = {
  kind: "tie",
  judge(module, board, answer) {
    const ties = tieSlot.of(board);
    const sp = spaceOf(module, board);
    return [...ties.keys()].filter(
      (e) => ties[e] === 1 && module.tieHolds?.(answer, sp, board.dealt, e) === false,
    );
  },
  clear: (_module, _board, at) => ({ tie: [at, 0] }),
};

/** The one meaning a tie states of its side's mark. */
function meaningOf(module: FillModule): number {
  const value = module.play?.tie?.value;
  if (value === undefined) throw new Error("play: no tie");
  return value;
}

export const tiePart = {
  name: "tie",
  claims: (module) => module.play?.tie !== undefined,
  fresh: (_module, sp) => new Uint8Array(sp.edges.length),
  played: layerPlayed("tie"),
  asDealt: (ties) => new Uint8Array(ties.length),
  fields: ["tie"],
  apply: (_module, ties, edit) => edited(ties, edit.tie ?? [], "keeps no ties"),
  marks: [tie],
  ladder: (module, board) => ({
    bound(marks) {
      const only = 1 << meaningOf(module);
      tieSlot.of(board).forEach((tied, e) => {
        if (tied === 1) marks.edgeCands[e] &= only;
      });
    },
  }),
  asks: (module) => ({
    value: meaningOf(module),
    target: (b, e) => ({
      ...pointOfElement(spaceOf(module, b), e),
      value: 1,
      field: "tie",
    }),
    isTie: (t) => t.field === "tie",
    edgeAt: (b, p) => elementAtPoint(spaceOf(module, b), p),
    edges: (b) => tieSlot.of(b).length,
    held: (b, e) => tieSlot.of(b)[e] === 1,
    ring: {
      kind: ASKED_TIE as MarkKind<unknown>,
      of: (t): Point => ({ x: t.x, y: t.y }),
    },
  }),
} as const satisfies ExtraPart<Uint8Array>;
