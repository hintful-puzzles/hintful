/**
 * A number dealt on a cell (a cell kind the player does not fill): light on
 * a dark piece, faint once every cell it counts is decided, and a red badge
 * where it is broken. A step that reasons from it outlines its cells and
 * circles it.
 */

import { COL_ERROR, COL_HINT_OUTLINE } from "../../../color/roles.ts";
import { need } from "../../../contract/need.ts";
import type { DrawTextOptions, Point, Rect } from "../../../contract/types.ts";
import { drawRectOutline, glyphFont } from "../../../render/draw.ts";
import { drawMarkSides, MARK_ALL, ringTextBox } from "../../../render/hint-mark.ts";
import { liveErrors } from "../../../render/live-errors.ts";
import { discRadius } from "../../../render/pieces/edge-value.ts";
import { GLYPH_WIDTH, textBox } from "../../../render/ring.ts";
import { arrowNumber, arrowSees, arrowStep } from "../../arrow-clue.ts";
import { type FillBoard, spaceOf } from "../../board.ts";
import { listOf } from "../../clues.ts";
import { holdsArrow, holdsLine } from "../../line-at.ts";
import { twoValued } from "../../play.ts";
import { allowsOf } from "../../states.ts";
import type { CellLayout } from "../cell-text.ts";
import { numberText } from "../geometry.ts";
import type { FillPalette } from "../palette.ts";
import { COL_CELL, COL_ERRTEXT, COL_INK } from "../palette.ts";
import type { FillSetup } from "../setup.ts";
import {
  BLOCK_SHIFT,
  HINT_NUMBER,
  NUMBER_BROKEN,
  NUMBER_DONE,
  NUMBER_INK_BITS,
  NUMBER_INK_SHIFT,
  NUMBER_UNDER,
  TONE_SHIFT,
} from "../tile-word.ts";
import {
  CHAIN_FIELD,
  chainsOf,
  NUMBER_COLOR_SHIFT,
  NUMBER_WHOLE,
  PIECE_SHIFT,
} from "./chains.ts";
import { darkEdge } from "./edge-values.ts";
import type { TileFrame } from "./layer.ts";

/** Each board's number states, by its setup. A board is immutable, and a
 * frame reads them for its tiles and for the status bar's count. */
const statesOf = new WeakMap<object, WeakMap<object, ReadonlyMap<number, number>>>();

/** Each number's state on the board: done, broken or neither, by its
 * cell. A number is broken where the rules say its cells can no longer
 * agree with it, and done where they are all decided and do; on a board lines
 * are drawn on, an unmarked edge is no line, as the answer check reads it, so
 * one is done where the lines drawn already agree with it. */
export function numberStates(cx: FillSetup, b: FillBoard): ReadonlyMap<number, number> {
  let byBoard = statesOf.get(cx);
  if (byBoard === undefined) {
    byBoard = new WeakMap();
    statesOf.set(cx, byBoard);
  }
  let states = byBoard.get(b);
  if (states === undefined) {
    states = numberStatesOf(cx, b);
    byBoard.set(b, states);
  }
  return states;
}

function numberStatesOf(cx: FillSetup, b: FillBoard): Map<number, number> {
  const { numbers, rules, module, clueCells, numbered } = cx;
  const out = new Map<number, number>();
  if (numbers.length === 0) return out;
  const broken = liveErrors(rules, b).clues;
  const sp = spaceOf(module, b);
  // A number the lines run through is done where its lines are whole, not
  // where its clue is met, which it may be with no line at all.
  const whole = chainsOf(cx, b)?.whole;
  const { edges } = cx;
  const undrawn =
    edges?.trace === undefined
      ? null
      : liveErrors(rules, {
          ...b,
          values: Int16Array.from(b.values, (v) => v || edges.secondary),
        }).clues;
  for (const kind of numbers) {
    const list = listOf(b.dealt, kind);
    const bad = new Set(broken.get(kind) ?? []);
    const unmet = new Set(undrawn?.get(kind) ?? []);
    const cellsOf = clueCells[kind];
    list.at.forEach((c, k) => {
      if (bad.has(k)) out.set(c, NUMBER_BROKEN);
      else if (cx.arrowed(kind)) {
        if (arrowCounted(cx, b, c, list.v[k])) out.set(c, NUMBER_DONE);
      } else if (kind === numbered?.clue) {
        if (whole?.has(c)) out.set(c, NUMBER_DONE);
      } else if (
        undrawn === null
          ? cellsOf?.(sp, c).every((d) => b.values[d] !== 0)
          : !unmet.has(k)
      )
        out.set(c, NUMBER_DONE);
    });
  }
  return out;
}

/** Whether every square the arrow `v` at `c` points at is known, shaded or
 * not, with as many shaded as its number. */
function arrowCounted({ module }: FillSetup, b: FillBoard, c: number, v: number) {
  // With no such marks every square may still be either.
  const none = 1 << twoValued(module.play).secondary;
  const allows = allowsOf(module, b);
  let shaded = 0;
  for (const x of arrowSees(spaceOf(module, b), c, v)) {
    const left = allows?.(x) ?? -1;
    if (left === none) shaded++;
    else if (left & none && !holdsLine(module, b, x) && !holdsArrow(module, b, x))
      return false;
  }
  return shaded === arrowNumber(v);
}

/** The numbers not yet done, of those that can be. */
export function numbersLeft(cx: FillSetup, b: FillBoard): number {
  const states = numberStates(cx, b);
  let left = 0;
  for (const kind of cx.numbers)
    if (cx.clueCells[kind] !== undefined)
      for (const c of listOf(b.dealt, kind).at)
        if (states.get(c) !== NUMBER_DONE) left++;
  return left;
}

/** A clue's frame (`play.frames`), by its value's `said` word: the share of
 * the room inside a hint's ring it spans across and down. */
const FRAMES = {
  square: [0.9, 0.9],
  tall: [0.7, 1],
  wide: [1, 0.7],
} as const;
export type FrameName = keyof typeof FRAMES;

/** What a cell's clues draw on it: its number, the text it is drawn as (a
 * sign its kind says, `said`), and the frame a kind drawn as frames puts
 * round it (`play.frames`). `n` is -1 where only a frame is. */
export interface ShownClue {
  readonly n: number;
  readonly text: string;
  readonly frame: FrameName | null;
  /** The step across the grid the number's arrow points (`arrowed`). */
  readonly arrow?: readonly [number, number];
  /** Where the clue is drawn as a disc (`play.stones`), its color. */
  readonly stone?: StoneColor;
  /** A number the lines run through, drawn on a disc and set small inside
   * its ring. */
  readonly disc?: true;
  /** A letter the boxes beneath the board are filled with (`play.boxes`),
   * on a disc over the lines, in its box's color once its piece fills one. */
  readonly boxed?: true;
}

/** A stone's color, by its value's `said` word. */
export type StoneColor = "black" | "white";

/** A stone's radius, and its red halo's where it is broken, in tiles. */
const STONE_RADIUS = 1 / 4;
const STONE_HALO = 3 / 8;

/** Cell `i`'s clues as drawn, holding `v`: `null` where it has none, or its
 * piece covers its number (`play.covers`) and the preference does not show
 * it. */
export function shownClue(
  cx: FillSetup,
  state: FillBoard,
  i: number,
  v: number,
  show: boolean,
): ShownClue | null {
  const at = cx.numberAt(state, i);
  const frame = cx.frameAt(state, i);
  if ((at === null && frame === null) || (v === cx.play.covers?.value && !show))
    return null;
  if (at === null) return { n: -1, text: "", frame };
  const n = listOf(state.dealt, at.kind).v[at.k];
  // An opened square whose value opened the ones round it says nothing.
  if (n === cx.opening?.floods) return null;
  if (at.kind === cx.stones)
    return { n, text: "", frame, stone: cx.stoneAt(at.kind, n) };
  if (cx.arrowed(at.kind))
    return { n, text: String(arrowNumber(n)), frame, arrow: arrowStep(n) };
  const text = cx.numberText(at.kind, n);
  if (at.kind === cx.boxed?.letters) return { n, text, frame, boxed: true };
  return at.kind === cx.numbered?.clue
    ? { n, text, frame, disc: true }
    : { n, text, frame };
}

/** Where clue `clue` is drawn in cell `at`, its tile's top left `(tx, ty)`:
 * its text, and the frame round it, which keeps inside the band a hint's
 * outline draws round the cell, so an outlined clue shows all of it, and
 * sets the text inside it smaller, to fit. */
function clueInk(
  lay: CellLayout,
  ts: number,
  at: readonly [number, number, number],
  walls: number | null,
  [tx, ty]: readonly [number, number],
  clue: ShownClue,
): { origin: Point; options: DrawTextOptions; frame: Rect | null } {
  const full = numberText(ts, tx, ty);
  // Small enough on a disc that a hint's ring fits across a side between two.
  const plain = clue.disc
    ? {
        ...full,
        options: {
          ...full.options,
          size: Math.floor(clue.text.length > 1 ? ts / 3 : (ts * 2) / 5),
        },
      }
    : full;
  if (clue.frame === null) return { ...plain, frame: null };
  const room = ringTextBox(lay.markBand(ts, at, walls));
  const [across, down] = FRAMES[clue.frame];
  const w = Math.round(room.w * across);
  const h = Math.round(room.h * down);
  const { origin } = plain;
  const frame = {
    x: origin.x - Math.floor(w / 2),
    y: origin.y - Math.floor(h / 2),
    w,
    h,
  };
  const size = Math.floor(
    Math.min(
      plain.options.size,
      h * 0.95,
      (w * 0.9) / (GLYPH_WIDTH * Math.max(1, clue.text.length)),
    ),
  );
  return { origin, options: { ...plain.options, size }, frame };
}

/** The box a hint's ring keeps clear of for clue `clue`: its frame, or its
 * text. */
export function clueBox(
  lay: CellLayout,
  ts: number,
  at: readonly [number, number, number],
  walls: number | null,
  corner: readonly [number, number],
  clue: ShownClue,
): Rect {
  const ink = clueInk(lay, ts, at, walls, corner, clue);
  if (clue.arrow !== undefined) {
    const r = Math.floor(ts * ARROW_ROOM);
    return { x: ink.origin.x - r, y: ink.origin.y - r, w: 2 * r, h: 2 * r };
  }
  if (clue.stone !== undefined) {
    const r = Math.floor(ts * STONE_RADIUS);
    return { x: ink.origin.x - r, y: ink.origin.y - r, w: 2 * r, h: 2 * r };
  }
  return ink.frame ?? textBox(ink.origin, ink.options, clue.text);
}

/** A number over whatever its cell holds: light over a dark piece; faint
 * once done; picked, in its pick's color, on a disc of the cell's surface
 * where a piece lies under it, on which a hue would differ from the piece's
 * fill in hue and not in lightness; and broken, a badge on a decided cell, where red ink on a
 * piece would differ in hue with little of lightness in the dark scheme.
 * On an answer on the edges of lines that run in to the numbers (`island`),
 * the number stands on a disc of the cell's surface, as Bridges' islands and Pearl's
 * pearls do, which the lines from its sides run in to. */
export function paintNumber(
  pal: FillPalette,
  {
    dr,
    word,
    ts,
    at,
    tx,
    ty,
    lineWord,
    edgeWord,
    tint,
    chain,
    clue,
    part,
    piece,
    lay,
    ground,
  }: TileFrame,
  island: boolean,
  numbered: boolean,
): void {
  if (clue === null) return;
  const full = clueInk(lay, ts, at, part?.walls ?? null, [tx, ty], clue);
  if (full.frame !== null)
    drawRectOutline(dr, full.frame, COL_INK, Math.max(1, Math.round(ts / 32)));
  if (clue.n < 0) return;
  const shaped = shapedClue(pal, { dr, ts, lineWord, chain }, clue, full, numbered);
  if (shaped) return;
  if (island) dr.drawCircle(full.origin, ts * 0.3, COL_CELL, COL_INK);
  const shown =
    lineWord & NUMBER_UNDER
      ? {
          ...full,
          options: {
            ...full.options,
            size: Math.floor((full.options.size * 3) / 4),
          },
        }
      : full;
  // A number stands on a piece: its cell's, or one over an edge's squares.
  // A covering mark lit by the flash is no longer dark.
  const onEdge = darkEdge(pal, edgeWord) && ((word >> TONE_SHIFT) & 3) === 0;
  const covered = piece !== null || onEdge;
  const dark = piece?.painter.dark === true || onEdge;
  let color = dark ? pal.COL_NUMBER_LIGHT : COL_INK;
  const ink = (tint >>> NUMBER_INK_SHIFT) & NUMBER_INK_BITS;
  // On an opened square a number is read by its own ink all game, and a
  // broken one by the wash under it.
  if (ground === "open") color = pal.COL_COUNT + ((clue.n - 1) % 8);
  else if (lineWord & NUMBER_BROKEN) {
    if (covered) dr.drawCircle(shown.origin, ts * 0.32, COL_ERROR, COL_ERROR);
    color = covered ? COL_ERRTEXT : COL_ERROR;
  } else if (ink !== 0) {
    // Inside a mistake's outline, which is inset an eighth of the square.
    if (covered) dr.drawCircle(shown.origin, (ts * 5) / 16, COL_CELL, COL_CELL);
    color = pal.COL_NUMBER_INK + ink - 1;
  } else if (lineWord & NUMBER_DONE)
    color = dark ? pal.COL_NUMBER_LIGHT_DONE : pal.COL_NUMBER_DONE;
  dr.drawText(shown.origin, shown.options, color, clue.text);
}

/** The half side of the square a number and its arrow are drawn in, in tiles;
 * the number's size; how far it and the arrow each stand off the middle; and
 * the arrow's half length and its head's. */
const ARROW_ROOM = 0.36;
const ARROWED_SIZE = 0.5;
const ARROW_OFF = 0.2;
const ARROW_HALF = 0.26;
const ARROW_HEAD = 0.13;

/** A number and the arrow that says which way it counts: the arrow over the
 * number where it points along the row, and beside it where it points along the
 * column, so the two never cross. */
function paintArrowed(
  pal: FillPalette,
  dr: TileFrame["dr"],
  ts: number,
  middle: Point,
  { text, arrow }: ShownClue,
  lineWord: number,
): void {
  const [dx, dy] = need(arrow, "the arrow of a clue drawn with one");
  const color =
    lineWord & NUMBER_BROKEN
      ? COL_ERROR
      : lineWord & NUMBER_DONE
        ? pal.COL_NUMBER_DONE
        : COL_INK;
  const off = ts * ARROW_OFF;
  const across = dy === 0;
  const p = (x: number, y: number): Point => ({ x: Math.round(x), y: Math.round(y) });
  dr.drawText(
    across ? p(middle.x, middle.y + off * 0.7) : p(middle.x - off * 0.8, middle.y),
    glyphFont(Math.floor(ts * ARROWED_SIZE)),
    color,
    text,
  );
  const at = across ? p(middle.x, middle.y - off * 1.2) : p(middle.x + off, middle.y);
  const half = ts * ARROW_HALF;
  const head = ts * ARROW_HEAD;
  const tip = p(at.x + dx * half, at.y + dy * half);
  const neck = { x: tip.x - dx * head * 1.4, y: tip.y - dy * head * 1.4 };
  dr.drawLine(
    p(at.x - dx * half, at.y - dy * half),
    p(neck.x, neck.y),
    color,
    Math.max(1, Math.round(ts / 16)),
  );
  dr.drawPolygon(
    [
      tip,
      p(neck.x + dy * head, neck.y + dx * head),
      p(neck.x - dy * head, neck.y - dx * head),
    ],
    color,
    color,
  );
}

/** Whether clue `clue` is drawn as something other than a number alone, and so
 * painted here: a stone, a number and its arrow, a letter for a box, or a
 * number the lines run through. */
function shapedClue(
  pal: FillPalette,
  { dr, ts, lineWord, chain }: Pick<TileFrame, "dr" | "ts" | "lineWord" | "chain">,
  clue: ShownClue,
  full: { origin: Point; options: DrawTextOptions },
  numbered: boolean,
): boolean {
  if (clue.stone !== undefined)
    paintStone(pal, dr, ts, full.origin, clue.stone, lineWord & NUMBER_BROKEN);
  else if (clue.arrow !== undefined)
    paintArrowed(pal, dr, ts, full.origin, clue, lineWord);
  else if (clue.boxed === true) paintLetterDisc(pal, dr, ts, full, clue.text, chain);
  else if (numbered) paintChainDisc(pal, dr, ts, full, clue.text, chain);
  else return false;
  return true;
}

/** A letter on a disc the lines' arrows stop at, so it reads whatever runs
 * beneath: the square's surface, or the color of the box its piece fills. */
function paintLetterDisc(
  pal: FillPalette,
  dr: TileFrame["dr"],
  ts: number,
  { origin, options }: { origin: Point; options: DrawTextOptions },
  text: string,
  chain: number,
): void {
  const piece = (chain >> PIECE_SHIFT) & CHAIN_FIELD;
  const fill = piece === 0 ? COL_CELL : pal.COL_CHAIN + piece - 1;
  dr.drawCircle(origin, discRadius(ts), fill, fill);
  dr.drawText(
    origin,
    options,
    piece === 0 ? COL_INK : pal.COL_CHAIN_TEXT + piece - 1,
    text,
  );
}

/** A number the lines run through: a disc ringed in its color while its
 * lines are open, and filled with it once they are whole, edged as they
 * are. */
function paintChainDisc(
  pal: FillPalette,
  dr: TileFrame["dr"],
  ts: number,
  { origin, options }: { origin: Point; options: DrawTextOptions },
  text: string,
  chain: number,
): void {
  const color = (chain >> NUMBER_COLOR_SHIFT) & CHAIN_FIELD;
  const whole = (chain & NUMBER_WHOLE) !== 0;
  const fill = pal.COL_CHAIN + color;
  const r = Math.floor((ts * 3) / 8);
  dr.drawCircle(origin, r + 1, pal.COL_CHAIN_EDGE, pal.COL_CHAIN_EDGE);
  dr.drawCircle(origin, r, fill, fill);
  if (!whole) {
    const ring = Math.max(2, Math.floor(ts / 12));
    dr.drawCircle(origin, r - ring, pal.COL_CHAIN_EDGE, pal.COL_CHAIN_EDGE);
    dr.drawCircle(origin, r - ring - 1, pal.COL_GIVEN, pal.COL_GIVEN);
  }
  dr.drawText(origin, options, whole ? pal.COL_CHAIN_TEXT + color : COL_INK, text);
}

/** A clue drawn as a disc, ringed in red where the rules break it. A light
 * one is parted from the line by a black rim; a dark one's rim is ink:
 * nothing in the light scheme, and in the dark one the ring that lifts a
 * black disc off a near-black square. */
function paintStone(
  pal: FillPalette,
  dr: TileFrame["dr"],
  ts: number,
  at: Point,
  stone: StoneColor,
  broken: number,
): void {
  if (broken) dr.drawCircle(at, Math.floor(ts * STONE_HALO), COL_ERROR, COL_ERROR);
  const dark = stone === "black";
  const fill = pal.COL_STONE + (dark ? 0 : 1);
  dr.drawCircle(
    at,
    Math.floor(ts * STONE_RADIUS),
    fill,
    dark ? COL_INK : pal.COL_STONE,
  );
}

/** The block of a number a step reasons from, inside the tile so its own
 * repaint undoes it, and the number circled, clear of the tile's edge so
 * it shows on a cell the step also rings. On a dark piece the circle
 * takes the number's own ink: the evidence color against it is a
 * difference of hue with little of lightness. */
export function paintNumberHint(
  pal: FillPalette,
  { dr, ts, at, tx, ty, hintWord, edgeWord, part, piece, lay }: TileFrame,
): void {
  const band = lay.markBand(ts, at, part?.walls ?? null);
  drawMarkSides(dr, band, (hintWord >> BLOCK_SHIFT) & MARK_ALL, COL_HINT_OUTLINE);
  if (hintWord & HINT_NUMBER) {
    const center = numberText(ts, tx, ty).origin;
    for (let i = 0; i < band.inner; i++)
      dr.drawCircle(
        center,
        ts * 0.33 - i,
        -1,
        piece?.painter.dark === true || darkEdge(pal, edgeWord)
          ? pal.COL_NUMBER_LIGHT
          : COL_HINT_OUTLINE,
      );
  }
}
