/**
 * The boards whose pieces of line take colors, with the squares' words the
 * edge values' and the numbers' layers draw them from: lines through numbers
 * (`play.trace.numbered`), each piece its number's color, with the numbers
 * whose lines are whole and the pieces a broken rule draws red whole
 * (`mechanics/line-chains.ts`); and lines that fill boxes (`play.boxes`),
 * each piece filling a slot that slot's color (`record-boxes.ts`).
 */

import { across, squareEdges } from "../../../board/square-edges.ts";
import {
  brokenEdges,
  brokenPieces,
  CHAIN_COLORS,
  chainColors,
  chainLook,
  chainSteps,
} from "../../../mechanics/line-chains.ts";
import { liveErrors } from "../../../render/live-errors.ts";
import {
  type Clues,
  type FieldClue,
  type FillBoard,
  listOf,
  spaceOf,
} from "../../board.ts";
import { numberedLines } from "../../numbered.ts";
import { isLineValue } from "../../play.ts";
import {
  filledSlots,
  recordSquares,
  type Slot,
  slotLengths,
} from "../../record-boxes.ts";
import type { FillSetup } from "../setup.ts";
import { dirTo } from "../tile-word.ts";

/** A square's word: its piece's color (0 for none, else one past the color),
 * the side its line changes color on (0 for none, else one past the
 * direction as the tile numbers it) and that side's color, and on a number's
 * square its own color and whether its lines are whole. A square of a piece
 * filling a box has its color as both, and counts as whole. */
export const PIECE_SHIFT = 0;
export const ARRIVES_SHIFT = 4;
export const ARRIVES_COLOR_SHIFT = 8;
export const NUMBER_COLOR_SHIFT = 12;
export const NUMBER_WHOLE = 1 << 16;
export const CHAIN_FIELD = 0xf;

export interface Chains {
  readonly words: Int32Array;
  /** The squares of the numbers whose lines are whole. */
  readonly whole: ReadonlySet<number>;
  /** The edges of the space whose lines are on a broken piece. */
  readonly broken: readonly number[];
  /** The boxes as filled, on a board with them. */
  readonly slots?: readonly Slot[];
}

const chainsOfBoard = new WeakMap<object, WeakMap<object, Chains>>();

/** What board `b`'s lines show, `null` on a board whose pieces take no
 * colors. A board is immutable, and a frame asks for its tiles and its status
 * bar. */
export function chainsOf<C extends Clues<C>>(
  cx: FillSetup<C>,
  b: FillBoard<C>,
): Chains | null {
  if (cx.numbered === null && cx.boxed === null) return null;
  let byBoard = chainsOfBoard.get(cx);
  if (byBoard === undefined) {
    byBoard = new WeakMap();
    chainsOfBoard.set(cx, byBoard);
  }
  let chains = byBoard.get(b);
  if (chains === undefined) {
    chains = cx.numbered === null ? boxedFor(cx, b) : chainsFor(cx, b, cx.numbered);
    byBoard.set(b, chains);
  }
  return chains;
}

function chainsFor<C extends Clues<C>>(
  { module, play, rules }: FillSetup<C>,
  b: FillBoard<C>,
  numbered: string,
): Chains {
  const lines = numberedLines(module, b, numbered, play.primary as number);
  const { g, numberAt } = lines;
  const sp = spaceOf(module, b);
  const list = listOf(b.dealt, numbered as keyof C);
  // A piece breaks where a rule breaks at one of its edges, or a number on it
  // no longer agrees with it.
  const errors = liveErrors(rules, b);
  const from: number[] = [];
  for (const [, violations] of errors.byRule)
    for (const at of violations)
      for (const e of at)
        if (b.values[e] === play.primary) from.push(sp.edgeEnds[2 * e]);
  for (const k of errors.clues.get(numbered) ?? []) from.push(list.at[k]);
  const bad = brokenPieces(lines, from);
  const look = chainLook(lines, bad);
  const colors = chainColors(
    b.w,
    Int32Array.from({ length: g.cells }, (_, i) => numberAt(i)),
    lines.ordered,
  );
  const words = new Int32Array(g.cells);
  const whole = new Set<number>();
  for (let i = 0; i < g.cells; i++) {
    let word = 0;
    if (look.reach[i] !== 0) word |= (colors[look.reach[i]] + 1) << PIECE_SHIFT;
    const side = look.arrives[i];
    if (side >= 0) {
      const next = across(g, g.around[i * 4 + side], i);
      word |= (dirTo(b.w, i, next) + 1) << ARRIVES_SHIFT;
      word |= (colors[look.arrivesFrom[i]] + 1) << ARRIVES_COLOR_SHIFT;
    }
    const n = numberAt(i);
    if (n !== 0) {
      word |= colors[n] << NUMBER_COLOR_SHIFT;
      if (look.done.has(n)) {
        word |= NUMBER_WHOLE;
        whole.add(i);
      }
    }
    words[i] = word;
  }
  const broken = brokenEdges(lines, bad).map((e) => sp.edgeOf(g.a[e], g.b[e]));
  return { words, whole, broken };
}

function boxedFor<C extends Clues<C>>(
  { module, play, boxed }: FillSetup<C>,
  b: FillBoard<C>,
): Chains {
  const { records, lengths } = boxed as NonNullable<FillSetup<C>["boxed"]>;
  const g = squareEdges(b.w, b.h);
  const sp = spaceOf(module, b);
  const valueAt = (e: number) => b.values[sp.edgeOf(g.a[e], g.b[e])];
  const back = play.trace?.back;
  const lines = {
    g,
    lined: (e: number) => isLineValue(play, valueAt(e)),
    runs: (e: number, from: number) =>
      back === undefined || from === (valueAt(e) === back ? g.b[e] : g.a[e]),
  };
  const slots = filledSlots(
    lines,
    recordSquares(b.dealt[records] as unknown as FieldClue),
    slotLengths(b.dealt[lengths] as unknown as FieldClue),
  );
  const words = new Int32Array(g.cells);
  slots.forEach(({ filled }, s) => {
    const color = s % CHAIN_COLORS;
    for (const i of filled ?? [])
      words[i] =
        ((color + 1) << PIECE_SHIFT) | (color << NUMBER_COLOR_SHIFT) | NUMBER_WHOLE;
  });
  return { words, whole: new Set(), broken: [], slots };
}

/** Each square's step along board `b`'s numbered lines, for the win flash;
 * `null` where the board has none, or they do not reach every square. */
export function chainOrder<C extends Clues<C>>(
  { module, play, numbered }: FillSetup<C>,
  b: FillBoard<C>,
): Int32Array | null {
  return numbered === null
    ? null
    : chainSteps(numberedLines(module, b, numbered, play.primary as number));
}
