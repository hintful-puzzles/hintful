/**
 * A clue the player marks done (`play.done`), grayed so the eye skips it.
 * The board keeps one flag a clue of each such kind, by its index in the
 * kind's list, so the mark is the same wherever the clue sits; where a press
 * finds it is the clue's place's (a gap, for a clue at an edge; its drawn
 * text, for a clue at a part; its margin square, for a clue at a slot or
 * one a value at a line).
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  MOD_CTRL,
  MOD_SHFT,
  RIGHT_BUTTON,
  stripModifiers,
} from "../input/pointer.ts";
import {
  beginSweep,
  dragMarkVerbs,
  endSweep,
  sweepTo,
  type TargetVerbs,
} from "../input/target-verb.ts";
import { type GridSpace, perPlace } from "../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, spaceOf } from "./board.ts";
import type { ClueKind } from "./clues.ts";
import { gapClueAt, gapKindsOf } from "./gaps.ts";
import type { FillPlay, FillUi } from "./play.ts";
import { slotAt, slotClueAt } from "./slots.ts";
import { PASS, showsCursor } from "./typed-extra.ts";
import {
  type MarginSides,
  marginClueAt,
  marginPlaceAt,
  marginSidesOf,
} from "./value-margin.ts";

/** The clue of the part holding cell `c` on a board drawn at tile size
 * `ts`, with the box it is drawn in (`GridRender.partClueBox`). */
export type PartClueAt = (
  ts: number,
  board: FillBoard,
  c: number,
) => { readonly box: Rect; readonly kind: string; readonly k: number } | null;

/** A tile size for a part clue's kind and index alone. */
const KEY_TILE = 32;

/** Marks clue `k` of kind `kind` done, or unmarks it. */
export interface DoneMove {
  readonly type: "done";
  readonly kind: string;
  readonly k: number;
}

/** Whether `move` has a done move's shape, as a save holds it. */
export function isDoneShaped(move: unknown): move is DoneMove {
  if (typeof move !== "object" || move === null) return false;
  const m = move as { type?: unknown; kind?: unknown; k?: unknown };
  return m.type === "done" && typeof m.kind === "string" && Number.isInteger(m.k);
}

/** The board after `move`: its clue's flag flipped. A kind the board marks
 * none of, or a clue it lacks, was not built by the engine, and throws. */
export function applyDone(board: FillBoard, move: DoneMove): FillBoard {
  const flags = board.done[move.kind];
  if (flags === undefined || move.k < 0 || move.k >= flags.length)
    throw new Error(`done: no clue ${move.k} of ${move.kind}`);
  const next = flags.slice();
  next[move.k] ^= 1;
  return { ...board, done: { ...board.done, [move.kind]: next } };
}

/** Whether clue `k` of `kind` is marked done on `board`. */
export const isDone = (board: FillBoard, kind: string, k: number): boolean =>
  board.done[kind]?.[k] === 1;

/** The done move for the clue drawn at edge `e`, the first of the kinds
 * marked done that has one; `null` where none does. */
function clueAtEdge(
  module: FillModule,
  play: FillPlay,
  board: FillBoard,
  e: number,
): DoneMove | null {
  if (e < 0) return null;
  const clue = gapClueAt(gapKindsOf(play), board, spaceOf(module, board), e);
  if (clue === null || !clue.painter.shows(clue.clue)) return null;
  return clue.name in (play.done ?? {})
    ? { type: "done", kind: clue.name, k: clue.k }
    : null;
}

/** A board's done marks: the drag declaration (`Game.doneClues`), and the
 * Shift or Ctrl arrow that marks the clue beside the cursor. */
export interface DoneInput<D> {
  readonly verbs: TargetVerbs<FillBoard, FillUi, D, DoneMove, DoneMove>;
  /** Whether `rawButton` is a Shift or Ctrl arrow, which is the mark's. */
  isKey(rawButton: number): boolean;
  /** The done move the Shift or Ctrl arrow `rawButton` makes from the
   * cursor, `null` where no clue is that way. */
  keyed(board: FillBoard, ui: FillUi, rawButton: number): DoneMove | null;
}

/** Where a board's clues sit off its cells and edges, which a press there
 * marks done: at parts, found by the box their text is drawn in; at slots;
 * and at lines one a value, in the margin before their start. */
export interface ClueSites {
  readonly partClue?: PartClueAt | null;
  readonly slotKinds?: readonly ClueKind[];
  readonly marginKinds?: readonly ClueKind[];
}

/** The clue of a part drawn round `p`, a few pixels' slack about its text. */
function pressedPart(
  partClue: PartClueAt,
  b: FillBoard,
  { origin: o, ts, pitch }: { origin: number; ts: number; pitch: number },
  p: Point,
): ReturnType<PartClueAt> {
  const x = Math.floor((p.x - o) / pitch);
  const y = Math.floor((p.y - o) / pitch);
  if (x < 0 || y < 0 || x >= b.w || y >= b.h) return null;
  const clue = partClue(ts, b, y * b.w + x);
  if (clue === null) return null;
  const { box } = clue;
  const slack = Math.max(2, Math.floor(ts / 12));
  const inside =
    p.x >= box.x - slack &&
    p.x < box.x + box.w + slack &&
    p.y >= box.y - slack &&
    p.y < box.y + box.h + slack;
  return inside ? clue : null;
}

/**
 * The done marks of a board drawn with `gap` pixels between its cells from
 * `origin`, where its clues sit at edges: a press in a gap marks the clue in
 * it, with either button, and a drag on through the gaps marks each that
 * looked the same, as upstream Unequal's does. Where its clues sit at parts
 * (`partClue`), a press on a clue's text marks it, and a drag on marks
 * those that looked the same alike. Where they sit at slots (`slotKinds`), a
 * press on one in the margin marks it, and Shift or Ctrl with an arrow marks
 * the one at that end of the cursor's line. Where they sit at lines one a
 * value (`marginKinds`), a press on one in the margin marks it, and Shift or
 * Ctrl with Left or Up marks the cursor's row's or column's clue for the
 * value the cursor's cell holds.
 */
export function doneInput<D extends { readonly tileSize: number }>(
  module: FillModule,
  play: FillPlay,
  origin: (tileSize: number, board: FillBoard) => number,
  gap: (tileSize: number) => number,
  { partClue = null, slotKinds = [], marginKinds = [] }: ClueSites = {},
): DoneInput<D> | null {
  const nouns = Object.values(play.done ?? {});
  if (nouns.length === 0) return null;
  const pitch = (ts: number): number => ts + gap(ts);
  const marked = (kind: string, k: number): DoneMove | null =>
    kind in (play.done ?? {}) ? { type: "done", kind, k } : null;
  /** The clue at slot `s`, where it is one marked done. */
  const atSlot = (b: FillBoard, s: number): DoneMove | null => {
    if (s < 0) return null;
    const clue = slotClueAt(slotKinds, b, s);
    return clue === null ? null : marked(clue.kind, clue.k);
  };
  /** The clue at `place` in the margin of clues one a value, where it is one
   * marked done. */
  const atMargin = (b: FillBoard, place: number): DoneMove | null => {
    const clue = marginClueAt(marginKinds, b, place);
    return clue === null ? null : marked(clue.kind, clue.k);
  };
  /** The clue in the margin square round `p`: beyond a line's end, or
   * before its start. */
  const slotClueOf = (b: FillBoard, ts: number, p: Point): DoneMove | null => {
    if (slotKinds.length === 0 && marginKinds.length === 0) return null;
    const o = origin(ts, b);
    const x = Math.floor((p.x - o) / pitch(ts));
    const y = Math.floor((p.y - o) / pitch(ts));
    return (
      atSlot(b, slotAt(b.w, b.h, x, y)) ??
      (marginKinds.length === 0
        ? null
        : atMargin(b, marginPlaceAt(b.w, b.h, marginSidesOf(module, b), x, y)))
    );
  };
  /** The clue of a part drawn round `p`, a few pixels' slack about its
   * text: a press elsewhere in its square selects the square. */
  const partClueAt = (b: FillBoard, ts: number, p: Point): DoneMove | null => {
    if (partClue === null) return null;
    const at = { origin: origin(ts, b), ts, pitch: pitch(ts) };
    const clue = pressedPart(partClue, b, at, p);
    return clue === null ? null : marked(clue.kind, clue.k);
  };
  const edgeAt = (sp: GridSpace, b: FillBoard, ts: number, p: Point): number =>
    gapEdgeAt(sp, b, { origin: origin(ts, b), ts, pitch: pitch(ts) }, p);
  const verbs = dragMarkVerbs<FillBoard, FillUi, D, DoneMove, DoneMove>({
    // One noun the help page says, the first kind's.
    noun: nouns[0],
    target: (b, ds, p) =>
      clueAtEdge(module, play, b, edgeAt(spaceOf(module, b), b, ds.tileSize, p)) ??
      partClueAt(b, ds.tileSize, p) ??
      slotClueOf(b, ds.tileSize, p),
    apply: (_b, clue) => clue,
    button: "either",
    sweep: { holds: (b, { kind, k }) => (isDone(b, kind, k) ? 1 : 0) },
  });
  const steps: readonly (readonly [number, number, number])[] = [
    [CURSOR_UP, 0, -1],
    [CURSOR_DOWN, 0, 1],
    [CURSOR_LEFT, -1, 0],
    [CURSOR_RIGHT, 1, 0],
  ];
  const stepOf = (raw: number) =>
    (raw & (MOD_SHFT | MOD_CTRL)) === 0
      ? null
      : (steps.find(([key]) => key === stripModifiers(raw)) ?? null);
  return {
    verbs,
    isKey: (raw) => stepOf(raw) !== null,
    keyed(b, ui, raw) {
      const step = stepOf(raw);
      if (step === null) return null;
      return keyedDone(
        { module, play, partClue, slotKinds, marginKinds, marked, atSlot, atMargin },
        b,
        ui.cursor,
        step,
      );
    },
  };
}

/** What a key's done mark is read from: the board's clue sites, and the move
 * for a clue at each. */
interface KeyedSites {
  readonly module: FillModule;
  readonly play: FillPlay;
  readonly partClue: PartClueAt | null;
  readonly slotKinds: readonly ClueKind[];
  readonly marginKinds: readonly ClueKind[];
  readonly marked: (kind: string, k: number) => DoneMove | null;
  readonly atSlot: (b: FillBoard, s: number) => DoneMove | null;
  readonly atMargin: (b: FillBoard, place: number) => DoneMove | null;
}

/** The done move for the clue `step`'s way from the cursor at `(x, y)`,
 * `null` where no clue is that way. */
function keyedDone(
  sites: KeyedSites,
  b: FillBoard,
  { x, y }: Point,
  step: KeyStep,
): DoneMove | null {
  const { module, partClue } = sites;
  // On a board of clues at parts, the clue of the next part that way,
  // across its wall, as a sign is the one between the cursor and its
  // neighbor: the key decides which. Its box is not read, so any tile
  // size serves.
  const own = partClue?.(KEY_TILE, b, y * b.w + x) ?? null;
  if (partClue !== null && own !== null) {
    const next = nextPartClue(partClue, b, x, y, step, own);
    return next === null ? null : sites.marked(next.kind, next.k);
  }
  // On a board of clues at slots, the clue at that end of the cursor's line.
  if (sites.slotKinds.length > 0) {
    const [dx, dy] = [step[1], step[2]];
    const ex = dx === 0 ? x : dx < 0 ? -1 : b.w;
    const ey = dy === 0 ? y : dy < 0 ? -1 : b.h;
    return sites.atSlot(b, slotAt(b.w, b.h, ex, ey));
  }
  // On a board of clues one a value in the margins, the clue at that end of
  // the cursor's row (Left, Right) or column (Up, Down): the one value drawn
  // there, or the cursor's value where several are.
  if (sites.marginKinds.length > 0) {
    const v = marginValue(marginSidesOf(module, b), b, x, y, step);
    return v === null
      ? null
      : sites.atMargin(b, perPlace(step[2] === 0 ? y : b.h + x, v));
  }
  const [nx, ny] = [x + step[1], y + step[2]];
  if (nx < 0 || ny < 0 || nx >= b.w || ny >= b.h) return null;
  const sp = spaceOf(module, b);
  return clueAtEdge(module, sites.play, b, sp.edgeOf(y * b.w + x, ny * b.w + nx));
}

/** The edge whose gap holds `p`, or `-1`: past a cell's right side and within
 * its height, or below it and within its width. */
function gapEdgeAt(
  sp: GridSpace,
  b: FillBoard,
  { origin: o, ts, pitch }: { origin: number; ts: number; pitch: number },
  p: Point,
): number {
  const x = Math.floor((p.x - o) / pitch);
  const y = Math.floor((p.y - o) / pitch);
  if (x < 0 || y < 0 || x >= b.w || y >= b.h) return -1;
  const right = p.x - o - x * pitch >= ts;
  const below = p.y - o - y * pitch >= ts;
  if (right === below) return -1;
  const c = y * b.w + x;
  if (right) return x + 1 < b.w ? sp.edgeOf(c, c + 1) : -1;
  return y + 1 < b.h ? sp.edgeOf(c, c + b.w) : -1;
}

/** A key's step: the key, and the way it moves across and down. */
type KeyStep = readonly [number, number, number];

/** The clue of the next part from `(x, y)` the step's way, across its wall:
 * the first not the cursor's own; `null` past the board's edge. Its box is
 * not read, so any tile size serves. */
function nextPartClue(
  partClue: PartClueAt,
  b: FillBoard,
  x: number,
  y: number,
  step: KeyStep,
  own: { readonly kind: string; readonly k: number },
): { readonly kind: string; readonly k: number } | null {
  for (let [px, py] = [x + step[1], y + step[2]]; ; px += step[1], py += step[2]) {
    if (px < 0 || py < 0 || px >= b.w || py >= b.h) return null;
    const clue = partClue(KEY_TILE, b, py * b.w + px);
    if (clue !== null && (clue.kind !== own.kind || clue.k !== own.k)) return clue;
  }
}

/** The value whose margin clue the step names at that end of the cursor's row
 * (Left, Right) or column (Up, Down): the one value drawn there, or the
 * cursor's value where several are; `null` where it names none. */
function marginValue(
  sides: MarginSides,
  b: FillBoard,
  x: number,
  y: number,
  step: KeyStep,
): number | null {
  const back = step[1] < 0 || step[2] < 0;
  const there = back ? sides.start : sides.end;
  const v = there.length === 1 ? there[0] : b.values[y * b.w + x];
  return v === 0 || !there.includes(v) ? null : v;
}

/** The done mark's input: a press on a clue marks it done, and a drag on
 * marks those that looked the same; a Shift or Ctrl arrow is the mark's
 * alone, and moves no cursor. */
export function markingDone<D>(
  marks: DoneInput<D>,
  b: FillBoard,
  fillUi: FillUi,
  ds: D,
  p: Point,
  raw: number,
): DoneMove | UiUpdate | null | typeof PASS {
  const button = stripModifiers(raw);
  if (isMouseDrag(button)) return sweepTo(marks.verbs, b, fillUi, ds, p);
  if (isMouseRelease(button)) {
    endSweep(fillUi);
    return null;
  }
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    const clue = marks.verbs.geometry.pointerTarget(b, ds, p, fillUi);
    if (clue !== null) {
      beginSweep(marks.verbs, b, fillUi, clue, { button, at: p, applied: true });
      return clue;
    }
  }
  if (!marks.isKey(raw)) return PASS;
  // A hidden cursor is shown first, so the clue it marks is seen.
  if (showsCursor(fillUi)) return UI_UPDATE;
  return marks.keyed(b, fillUi, raw);
}
