/**
 * Each cell's words this frame, the keys its tile is cached by: read once a
 * frame from the board, the ui and the hint, and compared with the words its
 * tile was last painted from.
 */

import { JOINED_OPEN } from "../../render/piece.ts";
import { type Flash, sweepStep } from "../../render/win-wave.ts";
import type { ClueList } from "../../solve/describe-runtime.ts";
import { type Clues, type FillBoard, listOf } from "../board.ts";
import { partOf, strikesShown } from "../cycles.ts";
import { dividerSides } from "../dividers.ts";
import { isDone } from "../done.ts";
import { draggedCells } from "../order.ts";
import type { FillDrawState, FillFrame } from "../render.ts";
import { typedCells } from "../select.ts";
import type { CellLayout } from "./cell-text.ts";
import { type AlongWords, alongOf } from "./layers/along.ts";
import { type Breach, breachKey } from "./layers/breaches.ts";
import { chainOrder, chainsOf } from "./layers/chains.ts";
import { coveredSide, edgeCursorBits } from "./layers/edge-values.ts";
import { ballsOf, emptyIn } from "./layers/empty.ts";
import { finishedOf } from "./layers/finished.ts";
import { packJoints } from "./layers/joints.ts";
import { loopOrder } from "./layers/loop-wave.ts";
import { noteKey } from "./layers/notes.ts";
import { numberStates, shownClue } from "./layers/numbers.ts";
import { labelsOf } from "./layers/part-clues.ts";
import { joinsOf } from "./layers/piece.ts";
import { readWallsOf } from "./layers/read-walls.ts";
import { packTies } from "./layers/ties.ts";
import { tintsOf } from "./layers/tints.ts";
import { highlightsOf, washesOf } from "./layers/wash.ts";
import type { FillSetup } from "./setup.ts";
import {
  ARMED,
  BALL_BARE,
  CURSOR,
  DIRS,
  DIVIDER_SHIFT,
  EDGE_VALUE_BITS,
  FEATURE_CURSOR_SHIFT,
  FINISHED,
  FIXED,
  JOIN_SHIFT,
  KEY_CURSOR,
  LABEL_DONE,
  NOTES_MODE,
  NUMBER_UNDER,
  PICK_SHIFT,
  PICTURED,
  PREVIEWED,
  RAISED,
  READ_WALLS_SHIFT,
  SHAPE_OPEN,
  SQUARE_HELD,
  SQUARE_NONE,
  STRUCK_WHOLE,
  THREE_D,
  type TileWords,
  TONE_SHIFT,
  TRAPPED,
} from "./tile-word.ts";

/** How long a piece placed or taken away grows or shrinks, in seconds; the
 * midend stretches it to a hint step's. */
export const PLACE_ANIM_TIME = 0.13;

/** The win flash's tone on square `i`, `null` for a dark one, which is no
 * part of the answer and stays dark: along `around`, the positions round a
 * loop or a numbered line, where the board has them, only whose squares light
 * and are asked about, since the positions asked are the route the highlight
 * travels; else by the sweep over the part `whole` it lies in. */
function flashTone(
  flash: Flash,
  around: Int32Array | null,
  whole: readonly number[],
  w: number,
  i: number | null,
): number {
  if (i === null) return 0;
  if (around !== null) return around[i] >= 0 ? flash.win(around[i]) : 0;
  return flash.win(
    whole.reduce((s, c) => s + sweepStep(c % w, Math.floor(c / w)), 0) / whole.length,
  );
}

/** One more than the pick cell `i`'s number is, or 0. */
function pickOf<C extends Clues<C>>(
  { play }: FillSetup<C>,
  b: FillBoard<C>,
  ui: FillFrame<C>["ui"],
  i: number,
): number {
  if (play.picks === undefined || ui.picks === undefined) return 0;
  const n = listOf(b.dealt, play.picks as keyof C).valueAt[i];
  return n < 0 ? 0 : ui.picks.indexOf(n) + 1;
}

/** On a board whose squares are marked (`play.squares`), what square `i`
 * shows: a line, its mark's or one of its sides' in the edge word `ek`, else
 * its mark of none. */
function squareBits<C extends Clues<C>>(
  { play }: FillSetup<C>,
  b: FillBoard<C>,
  i: number,
  ek: number,
): number {
  if (b.squares === null) return 0;
  const mark = b.squares[i];
  if (mark === play.primary) return SQUARE_HELD;
  for (let d = 0; d < 4; d++)
    if (((ek >> (EDGE_VALUE_BITS * d)) & ((1 << EDGE_VALUE_BITS) - 1)) === play.primary)
      return SQUARE_HELD;
  return mark === play.secondary ? SQUARE_NONE : 0;
}

/** The words a cell's tile is keyed by beyond its own: the errors', the
 * mistakes' and links', and the hint's. */
interface TileWordInputs {
  readonly word: Int32Array;
  readonly lineWord: Int32Array;
  readonly edgeWord: Int32Array;
  readonly hintWord: (x: number, y: number) => number;
  /** The sides whose ties the hint reasons from. */
  readonly citedTies: ReadonlySet<number>;
  readonly breaches: ReadonlyMap<number, Breach>;
  readonly aimWord: Int32Array | null;
}

/** What every cell's words this frame are read from, worked out once. */
interface TileWordsFrame<C extends Clues<C>> {
  readonly cx: FillSetup<C>;
  readonly lay: CellLayout;
  readonly ds: FillDrawState;
  readonly frame: FillFrame<C>;
  readonly shown: FillBoard<C>;
  readonly words: TileWordInputs;
  /** The cursor's place, `-1` each way where it does not show. */
  readonly cx0: number;
  readonly cy0: number;
  readonly shape: FillSetup<C>["play"]["select"] | null;
  /** The cells highlighted as the cursor's. */
  readonly selected: ReadonlySet<number>;
  /** Whether the cursor walks the half grid (`edge-target.ts`). */
  readonly halfGrid: boolean;
  readonly trapped: ReadonlySet<number>;
  /** The values before a change, while the engine drives timed redraws. */
  readonly before: FillBoard<C>["values"] | null;
  readonly frac: number;
  readonly states: ReadonlyMap<number, number>;
  readonly joins: Int16Array;
  readonly strikes: Int8Array;
  readonly washes: Uint16Array;
  readonly finished: Uint8Array | null;
  readonly tints: Uint32Array | null;
  readonly readWalls: Uint8Array | null;
  /** Whether a numbered square is lifted as a given. */
  readonly lifted: boolean;
  readonly lifts: ClueList | null;
  readonly highlit: Uint8Array;
  readonly along: AlongWords;
  readonly labels: ReturnType<typeof labelsOf<C>>;
  readonly balls: Int32Array;
  readonly pictured: number;
  /** The positions round a loop or along numbered lines, which the win flash
   * travels in place of the sweep. */
  readonly around: Int32Array | null;
  /** Whether the cursor is on a slot, on a board of features. */
  readonly slotted: boolean;
}

/** Each cell's words this frame, and whether its tile changed; `null` for
 * a cell the board does not draw. */
export function tileWordsOf<C extends Clues<C>>(
  cx: FillSetup<C>,
  lay: CellLayout,
  ds: FillDrawState,
  frame: FillFrame<C>,
  shown: FillBoard<C>,
  words: TileWordInputs,
): (TileWords | null)[] {
  const f = tileWordsFrame(cx, lay, ds, frame, shown, words);
  const { w, h } = frame.state;
  const tiles: (TileWords | null)[] = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (lay.m.drawn(frame.state, x, y)) tiles[y * w + x] = tileAt(f, x, y);
  return tiles;
}

/** Where the cursor is and which cells are highlighted as its. */
function cursorWords<C extends Clues<C>>(
  cx: FillSetup<C>,
  ui: FillFrame<C>["ui"],
  w: number,
) {
  const cx0 = ui.cursor.visible ? ui.cursor.x : -1;
  const cy0 = ui.cursor.visible ? ui.cursor.y : -1;
  const shape = cx.play.select ?? null;
  // A selection's every cell is highlighted as the cursor's, and so is the
  // line a header drag carries (`order.ts`).
  const selected = new Set([
    // A gathered selection shows whether or not the cursor does.
    ...(ui.cursor.visible
      ? typedCells(shape, cy0 * w + cx0, ui.selected)
      : shape === "any"
        ? (ui.selected ?? [])
        : []),
    ...draggedCells(ui, w),
  ]);
  return { cx0, cy0, shape, selected };
}

/** Packs into the draw state what a frame's tiles read across cells: its
 * highlights, ties, joints and chains. Returns each cell's highlight. */
function packFrame<C extends Clues<C>>(
  cx: FillSetup<C>,
  ds: FillDrawState,
  { ui, mistakes }: FillFrame<C>,
  shown: FillBoard<C>,
  words: TileWordInputs,
): Uint8Array {
  const highlit = highlightsOf(cx, shown, ui);
  ds.highlit.clear();
  highlit.forEach((k, i) => {
    ds.highlit.add(i, k);
  });
  packTies(cx, ds.tied, shown, mistakes ?? [], words.citedTies, ui);
  packJoints(
    cx,
    ds.joints,
    shown,
    words.word,
    (c) => cx.play.highlights?.[highlit[c] - 1]?.paint === "faded",
  );
  ds.chained.clear();
  chainsOf(cx, shown)?.words.forEach((word, i) => {
    ds.chained.add(i, word);
  });
  return highlit;
}

/** The order the win flash travels a board's drawn lines in. */
function waveOrder<C extends Clues<C>>(
  cx: FillSetup<C>,
  shown: FillBoard<C>,
): Int32Array | null {
  return cx.numbered === null ? loopOrder(cx, shown) : chainOrder(cx, shown);
}

function tileWordsFrame<C extends Clues<C>>(
  cx: FillSetup<C>,
  lay: CellLayout,
  ds: FillDrawState,
  frame: FillFrame<C>,
  shown: FillBoard<C>,
  words: TileWordInputs,
): TileWordsFrame<C> {
  const { state, prev, animTime, ui, flash, hint } = frame;
  const { w, h } = state;
  const { cx0, cy0, shape, selected } = cursorWords(cx, ui, w);
  // Where the lines are drawn the cursor walks the squares, on any other
  // answer on the edges the half grid (`edge-target.ts`).
  const halfGrid = cx.onEdges && cx.play.trace === undefined;
  // On an answer on the edges a cell holds no value: its sides' are in its
  // edge word.
  const trapped = new Set(state.dead);
  // A cell whose value just changed, while the engine drives timed redraws.
  const before = animTime > 0 && prev !== null && !cx.onEdges ? prev.values : null;
  const frac = Math.min(1, animTime / PLACE_ANIM_TIME);
  const states = numberStates(cx, shown);
  const joins = joinsOf(cx, shown);
  // A part a step rings or outlines shows its notes: a ring round one of its
  // squares would cross the glyph across both.
  const strikes = strikesShown(
    cx.module,
    shown,
    (c) => (words.hintWord(c % w, Math.floor(c / w)) & 0xff) !== 0,
  );
  const washes = washesOf(cx, shown, ui);
  const finished = finishedOf(cx.module, shown);
  const tints = tintsOf(cx.module, cx.play, shown);
  const readWalls = readWallsOf(cx.module, shown);
  // On a board of walls a numbered square is lifted as a given, telling the
  // clues from the rest; where every square holds a number there is nothing
  // to tell apart (Separate's letters), and none is.
  const lifted =
    cx.onEdges &&
    cx.rimWall !== 0 &&
    cx.numbers.reduce((n, kind) => n + listOf(shown.dealt, kind).at.length, 0) < w * h;
  const lifts =
    cx.play.lifted === undefined
      ? null
      : listOf(shown.dealt, cx.play.lifted as keyof C);
  const highlit = packFrame(cx, ds, frame, shown, words);
  const along = alongOf(cx, shown, ui, hint !== undefined);
  const labels = labelsOf(cx, state);
  const balls = ballsOf(cx, shown, emptyIn(cx, shown));
  const pictured = cx.pictured(ui) ? PICTURED : 0;
  // The positions round a loop or along numbered lines, which the win flash
  // travels in place of the sweep.
  const around = flash.winning && cx.lineWave ? waveOrder(cx, shown) : null;
  // On a board of features the cursor is on a slot.
  const slotted = cx.features !== null;
  return {
    cx,
    lay,
    ds,
    frame,
    shown,
    words,
    cx0,
    cy0,
    shape,
    selected,
    halfGrid,
    trapped,
    before,
    frac,
    states,
    joins,
    strikes,
    washes,
    finished,
    tints,
    readWalls,
    lifted,
    lifts,
    highlit,
    along,
    labels,
    balls,
    pictured,
    around,
    slotted,
  };
}

/** What cell `i` holds, its value `v` on the board. */
function valueAt<C extends Clues<C>>(f: TileWordsFrame<C>, i: number): number {
  return f.cx.onEdges ? 0 : f.trapped.has(i) ? TRAPPED : f.shown.values[i];
}

/** The word of what cell `i` holds: its value, given, finished, cursor and
 * win-flash tone. */
function keyWordAt<C extends Clues<C>>(
  f: TileWordsFrame<C>,
  x: number,
  y: number,
  i: number,
  v: number,
  given: boolean,
): number {
  const { cx, ds, words, finished, slotted, halfGrid, cx0, cy0, selected, around } = f;
  const { state, ui, flash } = f.frame;
  const { w } = state;
  let k =
    words.word[i] | v | (given ? FIXED : 0) | (finished?.[i] === 1 ? FINISHED : 0);
  // On the half grid a square's middle is a point of its own.
  // On a board of features it is on a slot, and the edge word says which.
  if (!slotted && (halfGrid ? cx0 === 2 * x + 1 && cy0 === 2 * y + 1 : selected.has(i)))
    k |= CURSOR | (ui.linkArmed || (ui.armed ?? null) !== null ? ARMED : 0);
  // A part played whole lights whole, at its middle (upstream Magnets'
  // domino), and so does a mark covering an edge's two squares.
  const side = cx.onEdges ? coveredSide(cx.pal, words.edgeWord[i]) : -1;
  const whole =
    side < 0 ? partOf(cx.module, state, i) : [i, i + DIRS[side][0] + DIRS[side][1] * w];
  return (
    k |
    (flashTone(flash, around, whole, w, ds.dark?.[i] === 1 ? null : i) << TONE_SHIFT)
  );
}

/** The word of how cell `i`'s pieces and lines are drawn. */
function lineWordAt<C extends Clues<C>>(
  f: TileWordsFrame<C>,
  x: number,
  y: number,
  i: number,
  v: number,
  n: number,
): number {
  const { cx, lay, words, labels, states, joins, strikes, washes, along, balls } = f;
  const { pictured } = f;
  const { state } = f.frame;
  const label = labels.get(i) ?? null;
  let lk =
    words.lineWord[i] |
    (states.get(i) ?? 0) |
    ((joins[i] & 0xf) << JOIN_SHIFT) |
    (joins[i] & JOINED_OPEN ? SHAPE_OPEN : 0) |
    // An open square joins no piece, so its join bits are the strike's.
    (strikes[i] >= 0 ? STRUCK_WHOLE | (strikes[i] << JOIN_SHIFT) : 0) |
    washes[i] |
    along.line[i] |
    (along.preview[i] !== 0 ? PREVIEWED : 0) |
    balls[i] |
    pictured |
    (label !== null && isDone(state, label.kind, label.k) ? LABEL_DONE : 0) |
    (dividerSides(state, x, y) << DIVIDER_SHIFT);
  if (n >= 0 && v === cx.play.covers?.value) lk |= NUMBER_UNDER;
  if (lay.f.threeD) lk |= THREE_D | (v !== 0 ? RAISED : 0);
  return lk;
}

/** The notes cell `i` shows. A bare ball says its notes: every value but
 * the empty square; and a previewed value stands in place of the notes. */
function noteWordAt<C extends Clues<C>>(
  f: TileWordsFrame<C>,
  i: number,
  k: number,
  lk: number,
): number {
  const noted = noteKey(f.shown, i, (k & CURSOR) !== 0, f.frame.ui);
  if (lk & PREVIEWED) return (noted & NOTES_MODE) | (1 << f.along.preview[i]);
  return lk & BALL_BARE ? noted & NOTES_MODE : noted;
}

/** The word of cell `i`'s tint, square mark, read walls, pick and key
 * cursor. */
function tintWordAt<C extends Clues<C>>(
  f: TileWordsFrame<C>,
  x: number,
  y: number,
  i: number,
): number {
  const { cx, shown, words, tints, readWalls, shape, cx0, cy0 } = f;
  const { state, ui } = f.frame;
  return (
    (tints?.[i] ?? 0) |
    squareBits(cx, shown, i, words.edgeWord[i]) |
    ((readWalls?.[i] ?? 0) << READ_WALLS_SHIFT) |
    (pickOf(cx, state, ui, i) << PICK_SHIFT) |
    (shape === "any" && ui.cursorFromKeyboard === true && cx0 === x && cy0 === y
      ? KEY_CURSOR
      : 0)
  );
}

/** The word of cell `i`'s edges, with the cursor on the half grid or a
 * feature's slot. */
function edgeWordAt<C extends Clues<C>>(
  f: TileWordsFrame<C>,
  x: number,
  y: number,
  i: number,
): number {
  const { words, halfGrid, slotted, cx0, cy0 } = f;
  const { ui } = f.frame;
  return (
    words.edgeWord[i] |
    (halfGrid ? edgeCursorBits(ui.cursor, x, y) : 0) |
    (slotted && cx0 === x && cy0 === y
      ? ((ui.slot ?? 0) + 1) << FEATURE_CURSOR_SHIFT
      : 0)
  );
}

/** Cell `(x, y)`'s words this frame, and whether its tile changed. */
function tileAt<C extends Clues<C>>(
  f: TileWordsFrame<C>,
  x: number,
  y: number,
): TileWords {
  const { cx, ds, words, labels, lifted, lifts, before, frac, highlit } = f;
  const { state, ui } = f.frame;
  const { w } = state;
  const { parts } = ds;
  const i = y * w + x;
  const label = labels.get(i) ?? null;
  const v = valueAt(f, i);
  const clue = shownClue(cx, state, i, v, ui.hiddenShown);
  const n = clue?.n ?? -1;
  // On the edges `fixed` is an edge's: a square a number stands on, on a
  // board of walls, is the given, where on lines it is an island.
  const given = cx.onEdges
    ? (lifted && n >= 0) || (lifts !== null && lifts.valueAt[i] >= 0)
    : state.fixed[i] !== 0;
  const k = keyWordAt(f, x, y, i, v, given);
  const hk = words.hintWord(x, y);
  const lk = lineWordAt(f, x, y, i, v, n);
  const part =
    parts === null
      ? null
      : {
          walls: parts.walls[i],
          fill: parts.fills[i],
          inset: parts.inset?.[i] ?? -1,
          diagonal: parts.diagonal[i],
        };
  const nk = noteWordAt(f, i, k, lk);
  const tk = tintWordAt(f, x, y, i);
  const ak = words.aimWord?.[i] ?? 0;
  const ek = edgeWordAt(f, x, y, i);
  // A growing piece is no key's: its tile is drawn every frame.
  const grows = before !== null && before[i] !== v;
  if (grows) ds.tiles.forget(i);
  const breach = words.breaches.get(i) ?? null;
  const shows = breachKey(breach);
  if (ds.breaches[i] !== shows) {
    ds.breaches[i] = shows;
    ds.tiles.forget(i);
  }
  return {
    k,
    hk,
    lk,
    nk,
    ek,
    tk,
    ak,
    n,
    clue,
    part,
    label: label?.text ?? null,
    dark: ds.dark?.[i] === 1,
    breach,
    highlight: highlit[i] - 1,
    anim: grows ? { from: before[i], frac } : null,
    changed: grows || ds.tiles.changed(i, k, hk, lk, nk, ek, tk, ak),
  };
}
