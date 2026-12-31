/** The colors the clues of a colored kind wear (`play.colored`): each clue
 * one of four fills, worn by its square and by the finished region holding it,
 * beside what an extra tints (`DrawnExtra.tints`), whose walls may take a line
 * color. `surface.ts` paints the fills, and `edge-values.ts` the walls. */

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
import type { ExtraOn } from "../../extra.ts";
import type { FillPlay } from "../../play.ts";
import { finishedPieces } from "../../shaping/shade.ts";
import { TINT_DARK, TINT_PIECE, TINT_SHAPE_SHIFT, TINT_SHAPED } from "../tile-word.ts";
import { darkOf, finishedOf } from "./finished.ts";

/** What a board's tints are read from. */
interface TintLook {
  readonly module: FillModule;
  readonly play: FillPlay;
  readonly extras: readonly ExtraOn[];
}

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
 * tints none: its whole piece's shape's; on a board with no colored kind and
 * no extra that tints, its finished region's shape's, or the dark fill where
 * that holds a dark clue at a center; and else its clue's ({@link clueWords}). */
export function tintsOf(look: TintLook, b: FillBoard): Uint32Array | null {
  const { module, play, extras } = look;
  if (play.pieces !== undefined && play.primary !== undefined)
    return shapeWords(b, finishedPieces(b, play.pieces, play.primary), TINT_PIECE);
  if (
    play.colored !== undefined ||
    extras.some(({ drawn }) => drawn.tints !== undefined)
  )
    return clueWords(look, b);
  return play.shapes === undefined ? darkTints(module, b) : shapesOf(module, b);
}

/**
 * Per square of board `b`, its tint word by the clues: one more than the
 * fill it wears, or 0: its clue's, where it holds one of the colored kind;
 * on a finished region (`finished.ts`), the clue's it holds, on every square
 * of it; and then what the extras tint (`DrawnExtra.tints`).
 */
function clueWords({ module, play, extras }: TintLook, b: FillBoard): Uint32Array {
  const kind = play.colored as ClueKind | undefined;
  const clue =
    kind === undefined ? new Int32Array(b.w * b.h).fill(-1) : tintsOfClues(b, kind);
  const out = Uint32Array.from(clue, (t) => t + 1);
  const finished = finishedOf(module, b);
  const wall = play.primary;
  if (finished === null || wall === undefined) return out;
  const groups = wallGroups(ruledValues(module, b), spaceOf(module, b), wall);
  for (const G of groups.cells.values()) {
    if (finished[G[0]] !== 1) continue;
    const held = G.find((c) => clue[c] >= 0);
    if (held === undefined) continue;
    for (const c of G) out[c] = clue[held] + 1;
  }
  for (const { drawn } of extras) drawn.tints?.(b, clue, out);
  return out;
}
