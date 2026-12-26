/** The colors the clues of a colored kind wear (`play.colored`): each clue
 * one of four fills, worn by its square, by the finished region holding it,
 * and by a claim for it (`play.claims`), whose walls take its line color.
 * `surface.ts` paints the fills, and `edge-values.ts` the walls. */

import { pentominoOf } from "../../../board/pentominoes.ts";
import { regionFills } from "../../../generate/region-fill.ts";
import { wallGroups } from "../../../solve/described-rules.ts";
import type { ClueKind } from "../../board.ts";
import {
  type FillBoard,
  type FillModule,
  listOf,
  ruledValues,
  spaceOf,
} from "../../board.ts";
import { claimsOf } from "../../claims.ts";
import type { FillPlay } from "../../play.ts";
import { finishedPieces } from "../../shaping/shade.ts";
import {
  dirTo,
  TINT_DARK,
  TINT_FILL,
  TINT_INSIDE_SHIFT,
  TINT_PIECE,
  TINT_SHAPE_SHIFT,
  TINT_SHAPED,
  TINT_SIDE_BITS,
  TINT_SIDE_SHIFT,
} from "../tile-word.ts";
import { darkOf, finishedOf } from "./finished.ts";

/** The number of fills the clues take turns at (`REGION_SURFACES`). */
const FILLS = 4;

/** Each clue's fill by its square, a board's clues being its own. */
const clueTints = new WeakMap<object, Int32Array>();

/**
 * Each square's clue's fill, -1 where it holds none of kind `kind`. The
 * fills color the board's division into the squares nearest each clue, so
 * that clues nearer each other than any third differ. It is not the
 * answer's division: a fill must not say which clues' regions meet.
 */
function tintsOfClues(b: FillBoard, kind: ClueKind): Int32Array {
  const known = clueTints.get(b.dealt as object);
  if (known !== undefined) return known;
  const { w, h } = b;
  const clues = listOf(b.dealt, kind).at;
  const out = new Int32Array(w * h).fill(-1);
  if (clues.length > 0) {
    const nearest = new Int32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      clues.forEach((c, k) => {
        const d =
          Math.abs((c % w) - (i % w)) + Math.abs(Math.floor(c / w) - Math.floor(i / w));
        if (d < bestDistance) [best, bestDistance] = [k, d];
      });
      nearest[i] = best;
    }
    const fills = regionFills(nearest, w, FILLS);
    clues.forEach((c, k) => {
      out[c] = fills[k];
    });
  }
  clueTints.set(b.dealt as object, out);
  return out;
}

/** Per square of board `b`, the dark fill where it lies in a finished region
 * holding a dark clue at a center, else 0. */
function darkTints(module: FillModule, b: FillBoard): Uint32Array | null {
  const dark = darkOf(module, b);
  return dark === null ? null : Uint32Array.from(dark, (d) => (d ? TINT_DARK : 0));
}

/** The finished regions of board `b`, each its shape and its squares; `null`
 * on a board that finishes none. */
export function finishedShapes(
  module: FillModule,
  b: FillBoard,
): { shape: number; cells: readonly number[] }[] | null {
  const finished = finishedOf(module, b);
  const wall = module.play?.primary;
  if (finished === null || wall === undefined) return null;
  const groups = wallGroups(ruledValues(module, b), spaceOf(module, b), wall);
  return [...groups.cells.values()]
    .filter((G) => finished[G[0]] === 1)
    .map((cells) => ({ shape: pentominoOf(b.w, cells), cells }));
}

/** Per square of board `b`, the tint word of its shape where it lies in a
 * finished region, else 0. */
function shapesOf(module: FillModule, b: FillBoard): Uint32Array | null {
  const shapes = finishedShapes(module, b);
  return shapes === null ? null : shapeWords(b, shapes, TINT_SHAPED);
}

/** Per square of board `b`, `tint` with its shape where one of `shapes` lies on
 * it, else 0. */
function shapeWords(
  { w, h }: FillBoard,
  shapes: readonly { shape: number; cells: readonly number[] }[],
  tint: number,
): Uint32Array {
  const out = new Uint32Array(w * h);
  for (const { shape, cells } of shapes)
    for (const c of cells) out[c] = tint | (shape << TINT_SHAPE_SHIFT);
  return out;
}

/** Per square of board `b`, its tint word (`tile-word.ts`), `null` where the board
 * tints none: its whole piece's shape's; on a board with no colored kind or
 * claims, its finished region's shape's, or the dark fill where that holds a
 * dark clue at a center; and else its clue's ({@link clueWords}). */
export function tintsOf(
  module: FillModule,
  play: FillPlay,
  b: FillBoard,
): Uint32Array | null {
  if (play.pieces !== undefined && play.primary !== undefined)
    return shapeWords(b, finishedPieces(b, play.pieces, play.primary), TINT_PIECE);
  if (play.colored !== undefined || play.claims !== undefined)
    return clueWords(module, play, b);
  return play.shapes === undefined ? darkTints(module, b) : shapesOf(module, b);
}

/**
 * Per square of board `b`, its tint word by the clues: one more than the
 * fill it wears, or 0: its clue's, where it holds one of the colored kind;
 * on a finished region (`finished.ts`), the clue's it holds, on every square
 * of it; and on a claim not yet settled (`claims.ts`), its clue's, as a
 * patch the moment it is drawn. Beside it, each wall of such a claim in its
 * clue's line color, so it reads as the player's to shape and not as the
 * region's end, but against a group whose walls stand, whose wall it is;
 * and each edge inside a claim, whose open mark the fill says.
 */
function clueWords(module: FillModule, play: FillPlay, b: FillBoard): Uint32Array {
  const kind = play.colored as ClueKind | undefined;
  const clue =
    kind === undefined ? new Int32Array(b.w * b.h).fill(-1) : tintsOfClues(b, kind);
  const out = Uint32Array.from(clue, (t) => t + 1);
  const finished = finishedOf(module, b);
  const wall = play.primary;
  if (finished === null || wall === undefined) return out;
  const sp = spaceOf(module, b);
  const groups = wallGroups(ruledValues(module, b), sp, wall);
  for (const G of groups.cells.values()) {
    if (finished[G[0]] !== 1) continue;
    const held = G.find((c) => clue[c] >= 0);
    if (held === undefined) continue;
    for (const c of G) out[c] = clue[held] + 1;
  }
  const claims = claimsOf(module, b, sp);
  if (claims === null) return out;
  const { owner, settled, standing } = claims;
  const loose = (c: number): boolean => owner[c] >= 0 && settled[c] === 0;
  for (let c = 0; c < out.length; c++)
    if (loose(c) && clue[owner[c]] >= 0)
      out[c] = (out[c] & ~TINT_FILL) | (clue[owner[c]] + 1);
  /** The line color, one more, of the wall between `c` and `d` on `c`'s
   * side: its own claim's, else the one's across, where the other side's
   * walls do not stand. */
  const lineOf = (c: number, d: number): number => {
    const by =
      loose(c) && standing[d] === 0 ? c : loose(d) && standing[c] === 0 ? d : -1;
    return by < 0 ? 0 : clue[owner[by]] + 1;
  };
  for (const e of sp.edges) {
    const a = sp.edgeEnds[2 * e];
    const z = sp.edgeEnds[2 * e + 1];
    for (const [c, d] of [
      [a, z],
      [z, a],
    ] as const) {
      const side = dirTo(b.w, c, d);
      if (owner[c] >= 0 && owner[c] === owner[d])
        out[c] |= 1 << (TINT_INSIDE_SHIFT + side);
      else if (b.values[e] === wall)
        out[c] |= lineOf(c, d) << (TINT_SIDE_SHIFT + TINT_SIDE_BITS * side);
    }
  }
  return out;
}
