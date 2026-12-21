/** The `ropes` segment: ropes between the holes of a grid, hooked on each
 * other (`hooked-ropes.ts`). */

import {
  DESC_CRAMPED,
  DESC_HIDDEN_ORDER,
  DESC_REPEATED,
  DESC_UNPAIRED_HOOK,
} from "../../contract/desc-error.ts";
import { isDigit } from "../../game-id/decimal.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import {
  type Hook,
  type HookedBoard,
  renumbered,
  straightOverPeg,
  tauten,
} from "../hooked-ropes.ts";
import { hookedLayers, hookedOf, socketGrid } from "../hooked-ropes-layers.ts";
import { allRoomy } from "../hooked-ropes-twist.ts";
import type { SegmentKind } from "./segment.ts";

/**
 * Each rope of layer `ropes`, the pegs, as its two holes `a-b`, then, after
 * a `:` where it has any, its contacts in order from its first end: each a
 * number the rope it is caught on writes too, then `a` or `b`, which of the
 * rope's two legs there lies over the other rope, the one toward its first
 * end or its second. Ropes are split by `;`. Then `/`, and for each pair of
 * ropes, the first with the second, the first with the third and on, `1`
 * where the earlier lies over the later and `0` where it lies under. The
 * board's ropes are as many as the pegs' most value says, and `tangle` is
 * the layer of their contacts and height order (`hooked-ropes-layers.ts`).
 *
 * A board is refused where a hole holds two ends, where a contact is not on
 * two ropes once each, where a rope with no contact runs over another's
 * peg, or where a pair's twist has no room for its crossings
 * (`hooked-ropes-twist.ts`).
 */
export interface RopesSegment {
  readonly ropes: string;
  readonly tangle: string;
}

/** The most a contact's number may be: far past any board's count. */
const MOST_CONTACT = 9999;

/** A rope as the desc writes it: its holes, and its contacts by number. */
interface Written {
  readonly ends: [number, number];
  readonly hooks: readonly { readonly id: number; readonly overLeg: 0 | 1 }[];
}

/** One rope's holes and contacts, refused where a hole is `taken`. */
function readRope(r: DescReader, size: number, taken: Set<number>): Written {
  const ends: [number, number] = [r.int(0, size - 1), -1];
  r.expect("-");
  ends[1] = r.int(0, size - 1);
  for (const s of ends) {
    if (taken.has(s)) r.fail(DESC_REPEATED);
    taken.add(s);
  }
  const hooks: { id: number; overLeg: 0 | 1 }[] = [];
  if (r.accept(":"))
    do
      hooks.push({
        id: r.int(0, MOST_CONTACT),
        overLeg: r.char((c) => c === "a" || c === "b") === "a" ? 0 : 1,
      });
    while (r.peekIs(isDigit));
  return { ends, hooks };
}

/** `n` ropes, and each pair's height order. */
function readRopes(
  r: DescReader,
  size: number,
  n: number,
): { ropes: Written[]; above: boolean[][] } {
  const taken = new Set<number>();
  const ropes: Written[] = [];
  for (let a = 0; a < n; a++) {
    if (a > 0) r.expect(";");
    ropes.push(readRope(r, size, taken));
  }
  r.expect("/");
  const above = ropes.map(() => ropes.map(() => false));
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      above[a][b] = r.char((c) => c === "0" || c === "1") === "1";
      above[b][a] = !above[a][b];
    }
  return { ropes, above };
}

/** The board the ropes make, each contact paired with the other rope that
 * writes its number: a contact on one rope, on three, or twice on one is no
 * contact. */
function paired(
  r: DescReader,
  { ropes, above }: { ropes: readonly Written[]; above: boolean[][] },
  sockets: HookedBoard["sockets"],
): HookedBoard {
  const holders = new Map<number, number[]>();
  ropes.forEach(({ hooks }, a) => {
    for (const { id } of hooks) holders.set(id, [...(holders.get(id) ?? []), a]);
  });
  for (const on of holders.values())
    if (on.length !== 2 || on[0] === on[1]) r.fail(DESC_UNPAIRED_HOOK);
  return renumbered({
    sockets,
    ropes: ropes.map(({ ends, hooks }, a) => ({
      ends,
      hooks: hooks.map(({ id, overLeg }): Hook => {
        const [p, q] = holders.get(id) as number[];
        return { id, rope: p === a ? q : p, overLeg };
      }),
    })),
    above,
  });
}

export const ropes: SegmentKind<RopesSegment> = {
  encode(seg, { w, position }) {
    const board = hookedOf(w, position[seg.ropes], position[seg.tangle]);
    const ids = new Map<number, number>();
    const written = board.ropes.map((rope) => {
      if (rope === null)
        throw new Error("position: a rope off, which a desc never starts");
      const hooks = rope.hooks.map(({ id, overLeg }) => {
        if (!ids.has(id)) ids.set(id, ids.size);
        return `${ids.get(id)}${overLeg === 0 ? "a" : "b"}`;
      });
      return `${rope.ends[0]}-${rope.ends[1]}${hooks.length > 0 ? `:${hooks.join("")}` : ""}`;
    });
    let order = "";
    for (let a = 0; a < board.ropes.length; a++)
      for (let b = a + 1; b < board.ropes.length; b++)
        order += board.above[a][b] ? "1" : "0";
    return `${written.join(";")}/${order}`;
  },
  decode(seg, { r, board: { w }, size, bounds, position, afterEnd }) {
    const read = readRopes(r, size, bounds()[seg.ropes][1] >> 1);
    const board = paired(r, read, socketGrid(w, size));
    const { peg, tangle } = hookedLayers(board);
    position[seg.ropes] = peg;
    position[seg.tangle] = tangle;
    afterEnd.push(() => {
      if (straightOverPeg(board)) r.fail(DESC_HIDDEN_ORDER);
      if (!allRoomy(board, tauten(board))) r.fail(DESC_CRAMPED);
    });
  },
};
