/**
 * The value's piece (`play`'s `paint:`): grown or shrunk while it is placed
 * or taken away, drawn as given where the cell was dealt it, and joined to
 * its neighbors where its painter joins or runs.
 */

import {
  drawRuledOutCross,
  JOIN_DOWN,
  JOIN_LEFT,
  JOIN_RIGHT,
  JOIN_UP,
  JOINED_OPEN,
  joinToward,
} from "../../../render/piece.ts";
import { PAINTERS } from "../../../render/pieces/index.ts";
import type { GridSpace, Partition } from "../../../solve/describe-runtime.ts";
import { answerOf } from "../../answer.ts";
import { type FillBoard, spaceOf } from "../../board.ts";
import { tallyPlaced } from "../../tally-display.ts";
import type { FillPalette } from "../palette.ts";
import type { FillSetup } from "../setup.ts";
import {
  DIRS,
  ERR_AT,
  FIXED,
  JOIN_SHIFT,
  SHAPE_OPEN,
  TINT_FILL,
  TINT_PIECE,
  TINT_SHAPE,
  TINT_SHAPE_SHIFT,
} from "../tile-word.ts";
import type { TileFrame } from "./layer.ts";

/** Each cell's joins on a board whose parts hold a piece each (`play.pieces`):
 * every side one alike in its part is on. */
function partJoins(
  b: FillBoard,
  sp: GridSpace,
  { of }: Partition,
  joins: (v: number) => boolean,
): Int16Array {
  return Int16Array.from(sp.cells, (c) =>
    joins(b.values[c])
      ? sp.adj4[c]
          .filter((d) => of[d] === of[c] && b.values[d] === b.values[c])
          .reduce((sides, d) => sides | joinToward(b.w, c, d), 0)
      : 0,
  );
}

/** Whether the tally's pieces are all placed: an open square then holds
 * none. */
const tallyFull = ({ tallied, tallyCounts }: FillSetup, b: FillBoard): boolean =>
  tallied !== null &&
  tallyPlaced(b.values, tallied.value, tallyCounts(b, tallied.kind, tallied.count));

/** Each cell's join, the side its other half is on: a joining piece and
 * one beside it alike, each beside no other, or on a part played whole
 * (`play.whole`) the part's other square, once it holds a piece too; and on
 * parts that hold a piece each (`play.pieces`), every side one alike in its
 * part is on. A run
 * of three stays apart. A piece that runs (`Painter.runs`) joins its line
 * as {@link runJoins} reads it. */
export function joinsOf(cx: FillSetup, b: FillBoard): Int16Array {
  const { module } = cx;
  const { byValue } = cx.pal;
  const out = new Int16Array(b.values.length);
  const joins = (v: number) => byValue.get(v)?.painter.joins === true;
  const runs = (v: number) => byValue.get(v)?.painter.runs === true;
  const keys = [...byValue.keys()];
  if (!keys.some(joins) && !keys.some(runs)) return out;
  const sp = spaceOf(module, b);
  const partOf = (name?: string) =>
    name === undefined ? null : (b.dealt[name] as unknown as Partition);
  const pieces = partOf(module.play?.pieces?.in);
  if (pieces !== null) return partJoins(b, sp, pieces, joins);
  const whole = partOf(module.play?.whole?.part);
  const alike = (c: number) => sp.adj4[c].filter((d) => b.values[d] === b.values[c]);
  // An answer the desc holds is the player's to find, and drawn from never.
  const answer =
    keys.some(runs) && b.held === null && b.fixed.some((f) => f)
      ? answerOf(module, b)
      : null;
  const full = tallyFull(cx, b);
  for (const c of sp.cells) {
    if (runs(b.values[c])) {
      out[c] = runJoins(b, answer, c, full);
      continue;
    }
    if (!joins(b.values[c])) continue;
    if (whole !== null) {
      const other = whole.cells[whole.of[c]]?.find((p) => p !== c);
      if (other !== undefined && b.values[other] !== 0)
        out[c] = joinToward(b.w, c, other);
      continue;
    }
    const mine = alike(c);
    if (mine.length === 1 && alike(mine[0]).length === 1)
      out[c] = joinToward(b.w, c, mine[0]);
  }
  return out;
}

/**
 * A running piece's sides, as `joined` (`Painter.runs`): those it runs on
 * to, or `JOINED_OPEN` where the board does not yet say which way it runs.
 * A cell the puzzle gave runs as the answer does, so its shape is the one
 * it was given. Any other is whole where every side is shut (the edge, a
 * decided other value, or an open square where `openShut`), runs on through
 * where it is alike on both sides of a line, and ends where it is shut on
 * one side and alike on the other.
 */
function runJoins(
  b: FillBoard,
  answer: Int16Array | null,
  c: number,
  openShut: boolean,
): number {
  const { w, h } = b;
  const [x, y] = [c % w, Math.floor(c / w)];
  const v = b.values[c];
  const at = (d: number): number | null => {
    const [dx, dy] = DIRS[d];
    const [nx, ny] = [x + dx, y + dy];
    return nx < 0 || ny < 0 || nx >= w || ny >= h ? null : ny * w + nx;
  };
  const sides = [JOIN_UP, JOIN_RIGHT, JOIN_DOWN, JOIN_LEFT];
  if (b.fixed[c] && answer !== null)
    return sides.reduce((j, side, d) => {
      const n = at(d);
      return n !== null && answer[n] === answer[c] ? j | side : j;
    }, 0);
  const alike = sides.map((_, d) => {
    const n = at(d);
    return n !== null && b.values[n] === v;
  });
  const shut = sides.map((_, d) => {
    const n = at(d);
    return n === null || (b.values[n] !== v && (b.values[n] !== 0 || openShut));
  });
  if (shut.every((s) => s)) return 0;
  for (const [a, z] of [
    [0, 2],
    [1, 3],
  ]) {
    if (alike[a] && alike[z]) return sides[a] | sides[z];
    if (shut[a] && alike[z]) return sides[z];
    if (shut[z] && alike[a]) return sides[a];
  }
  return JOINED_OPEN;
}

/** The slots the piece on the tile is drawn in: a faded highlight's, which
 * holds its quieter color; a finished piece's shape's; or its painter's. */
function slotsOf(
  { pal }: FillSetup,
  { faded, highlight, tint }: TileFrame,
  slot: readonly number[],
): readonly number[] {
  if (faded) return slot.map(() => pal.COL_HIGHLIGHT_PAINT + highlight);
  if ((tint & TINT_FILL) !== TINT_PIECE) return slot;
  return slot.map(() => pal.COL_TINT + ((tint >> TINT_SHAPE_SHIFT) & TINT_SHAPE));
}

/** The piece on the tile, and a piece taken away from it a moment ago:
 * `anim`, the value it grows from or shrinks into, and how far it has got,
 * 0 to 1. A piece taken away shrinks into its cell; one placed grows alone,
 * since two pieces in one cell read as neither. */
export function paintPiece(
  cx: FillSetup,
  frame: TileFrame,
  anim: { readonly from: number; readonly frac: number } | null,
): void {
  const { dr, tile, word, lineWord, n, piece } = frame;
  const v = word & 0xff;
  const shrinking =
    anim !== null && v === 0 ? cx.pal.byValue.get(anim.from) : undefined;
  const occupied = n >= 0;
  if (shrinking !== undefined && anim !== null)
    shrinking.painter.paint(dr, tile, shrinking.slot, false, {
      grown: 1 - anim.frac,
      occupied,
    });
  if (word & FIXED && piece?.painter.given !== undefined)
    piece.painter.given(dr, tile, piece.slot);
  else
    piece?.painter.paint(
      dr,
      tile,
      slotsOf(cx, frame, piece.slot),
      (word & ERR_AT) !== 0,
      {
        grown: anim?.frac ?? 1,
        occupied,
        joined:
          ((lineWord >> JOIN_SHIFT) & 0xf) | (lineWord & SHAPE_OPEN ? JOINED_OPEN : 0),
      },
    );
}

/** A square the player marked to hold no line (`play.squares`): the ruled-out
 * cross, or the shaded piece, red where a rule breaks at it. */
export function paintNone(
  { COL_SQUARE }: FillPalette,
  { dr, tile, word }: TileFrame,
  paint?: "shade",
): void {
  if (paint === undefined) drawRuledOutCross(dr, tile, COL_SQUARE + 1);
  else PAINTERS.shade.paint(dr, tile, [COL_SQUARE + 1], (word & ERR_AT) !== 0);
}
