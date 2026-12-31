/**
 * A board of spans (`play.spans`): each square with a number an island, and
 * between each two islands in a row or column with a square between them, a
 * line of edges played as one. Every edge of a line holds the same value,
 * one more than the lines running along it, so 1 is none; the player's count
 * is a floor (more may be to come), and their limit a ceiling.
 */

import { need } from "../../contract/need.ts";
import {
  type ClueList,
  describedSpace,
  type GridSpace,
} from "../../solve/describe-runtime.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { listOf } from "../clues.ts";
import type { FillPlay } from "../play.ts";
import { boardSlot } from "../state.ts";

/** A line two islands may be joined along. */
export interface Span {
  /** Its islands' cells, `a` above or left of `b`. */
  readonly a: number;
  readonly b: number;
  /** Its edges, from `a`. */
  readonly edges: readonly number[];
  /** The squares between the two islands, from `a`. */
  readonly middle: readonly number[];
  /** Whether it runs along a row. */
  readonly across: boolean;
}

export interface Spans {
  readonly list: readonly Span[];
  /** The span each edge is on, `-1` for none. */
  readonly of: Int32Array;
  /** The spans ending at each cell. */
  readonly at: readonly (readonly number[])[];
  /** Each island's number, by cell, 0 where a square has none. */
  readonly number: Int32Array;
  /** Each island's clue, by cell, `-1` where a square has none. */
  readonly clue: Int32Array;
}

/** A module's lines, by the dealt clue list, which every state of one game
 * shares. */
const found = new WeakMap<ClueList, Spans>();

/** The lines of board `board` of `module`'s. */
export function spansOf(module: FillModule, board: FillBoard): Spans {
  const list = listOf(board.dealt, need(module.play?.spans, "play spans").clue);
  const known = found.get(list);
  if (known !== undefined) return known;
  const spans = linesBetween(spaceFor(module, board), list);
  found.set(list, spans);
  return spans;
}

/** The squares and edges of a board of spans, which no variation changes. */
const spaceFor = (module: FillModule, board: FillBoard): GridSpace =>
  describedSpace(module.units, board.w, board.h);

function linesBetween(sp: GridSpace, list: ClueList): Spans {
  const n = sp.cells.length;
  const clue = new Int32Array(n).fill(-1);
  const number = new Int32Array(n);
  list.at.forEach((c, k) => {
    clue[c] = k;
    number[c] = list.v[k];
  });
  const out: Span[] = [];
  const of = new Int32Array(sp.edges.length).fill(-1);
  const at: number[][] = Array.from({ length: n }, () => []);
  for (let a = 0; a < n; a++) {
    if (clue[a] < 0) continue;
    for (const across of [true, false]) {
      const step = across ? 1 : sp.w;
      const run = across ? sp.w - (a % sp.w) : sp.h - Math.floor(a / sp.w);
      let k = 1;
      while (k < run && clue[a + k * step] < 0) k++;
      if (k >= run || k < 2) continue;
      const cells = Array.from({ length: k + 1 }, (_, i) => a + i * step);
      const edges = cells.slice(1).map((c, i) => sp.edgeOf(cells[i], c));
      const s = out.length;
      const b = cells[k];
      for (const e of edges) of[e] = s;
      at[a].push(s);
      at[b].push(s);
      out.push({ a, b, edges, middle: cells.slice(1, -1), across });
    }
  }
  return { list: out, of, at, number, clue };
}

/** The most lines one span may carry on `board`. */
export function spanMost(module: FillModule, board: FillBoard): number {
  // Every edge has the one domain, its values a line more than it counts.
  const domain = module.domainOf(spaceFor(module, board), board.dealt, 0);
  return 30 - Math.clz32(domain);
}

/** The lines drawn along `span`. */
export const drawnOn = (board: FillBoard, span: Span): number =>
  Math.max(board.values[span.edges[0]], 1) - 1;

/** For each edge one more than the most lines the player lets its span carry,
 * 0 where they set no limit. */
export const limitSlot = boardSlot<Uint8Array>("spans");

/** The player's limit on `span`, `most` where they set none. */
export const limitOn = (board: FillBoard, span: Span, most: number): number => {
  const v = limitSlot.of(board)[span.edges[0]];
  return v === 0 ? most : v - 1;
};

/** Whether the island at `c` is marked done, which locks its lines. */
export function lockedAt(play: FillPlay, board: FillBoard, c: number): boolean {
  const kind = play.spans?.clue ?? "";
  const list = listOf(board.dealt, kind);
  const k = list.at.indexOf(c);
  return k >= 0 && board.done[kind]?.[k] === 1;
}

/** Whether a line drawn across `span` runs through one of its squares. */
export function crossedByDrawn(spans: Spans, board: FillBoard, span: Span): boolean {
  const middle = new Set(span.middle);
  return spans.list.some(
    (other) =>
      other.across !== span.across &&
      drawnOn(board, other) > 0 &&
      other.middle.some((c) => middle.has(c)),
  );
}

/** The mask of the values from `lo` to `hi` lines. */
const linesMask = (lo: number, hi: number): number =>
  ((1 << (hi + 2)) - 1) & ~((1 << (lo + 1)) - 1);

/** What a line holds on the player's own marks alone: the lines drawn and at
 * most their limit, which is all a hint may walk from. */
function spanMarks(
  board: FillBoard,
  span: Span,
  most: number,
): { lo: number; hi: number } {
  const lo = drawnOn(board, span);
  return { lo, hi: Math.max(lo, limitOn(board, span, most)) };
}

/**
 * The board as the rules and the live errors read it: each edge's value
 * where certain, else 0, and the mask of values it may still hold. A line
 * holds at least the lines drawn and at most its limit, none past a line
 * drawn across it, and no more than either island still needs, since every
 * other line of that island holds at least what it has: so a line at an
 * island with all its lines, or at one the player marked done, holds what it
 * has, and a group of islands each with all its lines is finished as it
 * stands. An edge on no line holds none.
 */
export function spanReading(
  module: FillModule,
  board: FillBoard,
): { values: Int16Array; cands: Int32Array } {
  const play = need(module.play, "play");
  const spans = spansOf(module, board);
  const most = spanMost(module, board);
  const values = new Int16Array(board.values.length).fill(1);
  const cands = new Int32Array(board.values.length).fill(1 << 1);
  const wants = Int32Array.from(spans.number);
  for (const span of spans.list) {
    const lo = drawnOn(board, span);
    wants[span.a] -= lo;
    wants[span.b] -= lo;
  }
  for (const span of spans.list) {
    const { lo, hi: marked } = spanMarks(board, span, most);
    const shut =
      crossedByDrawn(spans, board, span) ||
      lockedAt(play, board, span.a) ||
      lockedAt(play, board, span.b);
    const hi = shut
      ? lo
      : Math.max(lo, Math.min(marked, lo + wants[span.a], lo + wants[span.b]));
    for (const e of span.edges) {
      values[e] = lo === hi ? lo + 1 : 0;
      cands[e] = linesMask(lo, hi);
    }
  }
  return { values, cands };
}

/** The values a finished board of spans has by the ladder's candidates
 * `cands`, every line at the fewest it may hold, or `null` while an island is
 * short. A board whose islands all have their numbers is finished, though the
 * ladder has not ruled out a line more on some span. */
export function spanFinish(
  module: FillModule,
  board: FillBoard,
  cands: ArrayLike<number>,
): Int16Array | null {
  const spans = spansOf(module, board);
  const values = new Int16Array(board.values.length).fill(1);
  const wants = Int32Array.from(spans.number);
  for (const span of spans.list) {
    const c = cands[span.edges[0]];
    const v = 31 - Math.clz32(c & -c);
    for (const e of span.edges) values[e] = v;
    wants[span.a] -= v - 1;
    wants[span.b] -= v - 1;
  }
  return wants.every((n) => n <= 0) ? values : null;
}

/** Readies a ladder's run on a board of spans, whose drawn count is a floor
 * and so no value placed until the player's limit meets it: writes into
 * `values` the edges certain and clears the rest, and hands back what narrows
 * the marks' candidates once those values are seeded. */
export function holdSpans(
  module: FillModule,
  board: FillBoard,
  values: Int16Array,
): (cands: Int32Array) => void {
  const { list } = spansOf(module, board);
  const most = spanMost(module, board);
  const held = list.map((span) => spanMarks(board, span, most));
  held.forEach(({ lo, hi }, n) => {
    for (const e of list[n].edges) values[e] = lo === hi ? lo + 1 : 0;
  });
  return (cands) => {
    held.forEach(({ lo, hi }, n) => {
      for (const e of list[n].edges) cands[e] &= linesMask(lo, hi);
    });
  };
}
