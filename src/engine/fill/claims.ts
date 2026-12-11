/**
 * The groups a player claims for a clue on a board of walls (`play.claims`):
 * one the walls close off, every edge inside it open, holding one clue of
 * the kind, which is what a rectangle dragged round a clue leaves. Its walls
 * stand for "these squares are the clue's", not yet for the region's end:
 * until its rules hold, they are read as none (`claimedValues`), so a claim
 * may still grow. Nothing is stored beside the edges: the open value inside
 * is what tells a claim from a group walled off by chance.
 */

import type { Rect } from "../contract/types.ts";
import type { ClueList, GridSpace } from "../solve/describe-runtime.ts";
import { regionsHeld, wallGroups } from "../solve/described-rules.ts";
import type { FillBoard, FillModule } from "./board.ts";

/** The clues of kind `kind` on board `b`. */
const listOf = <C>(b: FillBoard<C>, kind: keyof C): ClueList =>
  b.dealt[kind] as ClueList;

/**
 * Whether a rule breaks in group `G` of the values `g` on board `b`, its
 * space `sp`, read on its own: with
 * every edge it does not touch undecided, so a wall it shares with a group in
 * error is no break of its own, as a clue on a square outside it is none.
 */
export function breaksAlone<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
  sp: GridSpace,
  g: ArrayLike<number>,
  G: readonly number[],
): boolean {
  const inside = new Uint8Array(sp.cells.length);
  for (const c of G) inside[c] = 1;
  const alone = new Uint8Array(g.length);
  for (const e of sp.edges)
    if (inside[sp.edgeEnds[2 * e]] === 1 || inside[sp.edgeEnds[2 * e + 1]] === 1)
      alone[e] = g[e];
  const universes = module.deal?.universes ?? {};
  const outside = (kind: string, k: number): boolean =>
    universes[kind] === "cells" && inside[listOf(b, kind as keyof C).at[k]] === 0;
  return module
    .violations(alone, sp, b.dealt, b.variations)
    .some((v) => v.clue < 0 || !outside(v.rule.slice("clue.".length), v.clue));
}

/** What the claims on a board are. */
export interface Claims {
  /** Per square, the square of the clue whose claim holds it, or -1. */
  readonly owner: Int32Array;
  /** Per square in a claim, 1 where its claim's rules hold: its walls are
   * walls. */
  readonly settled: Uint8Array;
  /** Per square, 1 where its group's walls stand: it is in a settled claim,
   * or in a finished region that is no claim. */
  readonly standing: Uint8Array;
  /** The board's values with each wall of a claim not yet settled read as
   * none, where the square across is in no other claim and no finished
   * region. */
  readonly values: Uint8Array;
}

/** Each board's claims, a board being immutable. */
const claimsOfBoard = new WeakMap<object, Claims | null>();

/** The claims on board `b`, its space `sp`, `null` where its play states
 * none. */
export function claimsOf<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
  sp: GridSpace,
): Claims | null {
  const known = claimsOfBoard.get(b);
  if (known !== undefined) return known;
  const got = readClaims(module, b, sp);
  claimsOfBoard.set(b, got);
  return got;
}

function readClaims<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
  sp: GridSpace,
): Claims | null {
  const kind = module.play?.claims as keyof C | undefined;
  const wall = module.play?.primary;
  const none = module.play?.secondary;
  const { oneRegion } = module;
  if (kind === undefined || wall === undefined || none === undefined) return null;
  if (oneRegion === undefined) return null;
  const g = b.values;
  const { of, cells } = wallGroups(g, sp, wall);
  // A group with an edge inside it not open is no claim.
  const shut = new Set<number>();
  for (const e of sp.edges) {
    const r = of[sp.edgeEnds[2 * e]];
    if (r === of[sp.edgeEnds[2 * e + 1]] && g[e] !== none) shut.add(r);
  }
  const clues = new Set(listOf(b, kind).at);
  const owner = new Int32Array(sp.cells.length).fill(-1);
  const settled = new Uint8Array(sp.cells.length);
  /** Per group by its root, 1 where its walls stand. */
  const stands = new Uint8Array(sp.cells.length);
  // A group walled off edge by edge is judged as the finished shade judges
  // it, its undecided edges inside read as none.
  const held = regionsHeld(
    Uint8Array.from(g),
    sp,
    (G) => oneRegion(G, sp, b.dealt),
    wall,
    none,
  );
  let open = false;
  for (const [r, G] of cells) {
    if (!oneRegion(G, sp, b.dealt)) continue;
    const holds = !breaksAlone(module, b, sp, held, G);
    const inside = G.filter((c) => clues.has(c));
    if (shut.has(r) || inside.length !== 1) {
      if (holds) stands[r] = 1;
      continue;
    }
    for (const c of G) {
      owner[c] = inside[0];
      settled[c] = holds ? 1 : 0;
    }
    if (holds) stands[r] = 1;
    else open = true;
  }
  const standing = Uint8Array.from(of, (r) => stands[r]);
  if (!open) return { owner, settled, standing, values: g };
  const values = Uint8Array.from(g);
  /** Whether the walls of square `c`'s group may be read as none from the
   * square `d` across: `c`'s is a claim not settled, and `d`'s is neither a
   * claim nor a region whose walls stand. */
  const opens = (c: number, d: number): boolean =>
    owner[c] >= 0 && settled[c] === 0 && owner[d] < 0 && standing[d] === 0;
  for (const e of sp.edges) {
    if (g[e] !== wall) continue;
    const a = sp.edgeEnds[2 * e];
    const z = sp.edgeEnds[2 * e + 1];
    if (opens(a, z) || opens(z, a)) values[e] = 0;
  }
  return { owner, settled, standing, values };
}

/** The values of board `b`, its space `space()`, with each wall of a claim
 * not yet settled read as none (`Claims.values`); the values themselves
 * where the board has no claim, read at no cost where its play states none. */
export function claimedValues<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
  space: () => GridSpace,
): Uint8Array {
  if (module.play?.claims === undefined) return b.values;
  return claimsOf(module, b, space())?.values ?? b.values;
}

/** The box the squares of `owner` held by the claim of clue `q` span, on a
 * board `w` wide, where they fill it; `null` where they do not, or none is
 * held. */
export function claimBox(owner: Int32Array, q: number, w: number): Rect | null {
  let [x0, y0, x1, y1, n] = [
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    -1,
    -1,
    0,
  ];
  owner.forEach((o, c) => {
    if (o !== q) return;
    const [x, y] = [c % w, Math.floor(c / w)];
    [x0, y0, x1, y1] = [
      Math.min(x0, x),
      Math.min(y0, y),
      Math.max(x1, x),
      Math.max(y1, y),
    ];
    n++;
  });
  if (n === 0) return null;
  const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  return box.w * box.h === n ? box : null;
}
