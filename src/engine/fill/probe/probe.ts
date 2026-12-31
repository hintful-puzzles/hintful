/**
 * A probed clue kind (`clues.<kind>.probed`): a board is dealt none of its
 * clues, and each probe, a move at a slot, reveals the one the board's held
 * answer gives there. The revealed clues are the board's own, so the rules,
 * the ladder and the hint read what the player has found out and no more, and
 * undo takes a probe back with the board it made.
 *
 * A kind at the board is probed by writing rows, which is `row-probe.ts`'s.
 * A kind at a slot is probed round the rim. A kind at a cell (`opens`) is
 * probed by opening the square, which then holds `opens` for good; opening
 * any other square is a death, which reveals nothing. A press on an opened
 * square whose clue the marks already account for opens the rest around it
 * (`chords`).
 */

import { need } from "../../contract/need.ts";
import type { PainterName } from "../../render/pieces/index.ts";
import {
  type ClueList,
  clueList,
  type GridSpace,
} from "../../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import { listOf } from "../clues.ts";
import type { DugSays, ProbedSays } from "./hint.ts";
import type { RowSays } from "./row-hint.ts";

/** What a compiled module says of its probed kind. */
export interface Probed {
  readonly kind: string;
  /** What a press on a slot does, for the Controls paragraph. */
  readonly does: string;
  /** What a hint says beyond the ladder's steps (`hint.ts`), of a kind
   * at a slot. */
  readonly says?: ProbedSays;
  /** The same of a kind at a cell (`dig-hint.ts`). */
  readonly dug?: DugSays;
  /** Of a kind at a cell, the value an opened square takes. */
  readonly opens?: number;
  /** Of a kind at a cell, the painter of a square opened that could not
   * be. */
  readonly trap?: PainterName;
  /** Of a kind at a cell, the clue value that opens the squares around it. */
  readonly floods?: number;
  /** Of a kind at a cell, what a chord does, for the Controls paragraph;
   * absent where a board takes none. */
  readonly chords?: string;
  /** Of a kind at the board, the field a row is written to, the size that
   * limits the rows, and the fields a row is scored by (`row-probe.ts`). */
  readonly row?: string;
  readonly limit?: string;
  readonly fields?: readonly string[];
  /** By rows, what one is called and several, and by rule why a row
   * breaking it cannot be submitted. */
  readonly called?: readonly [string, string];
  readonly refused?: Readonly<Record<string, string>>;
  /** By rows, the variation under which a row may leave squares blank. */
  readonly blank?: string;
  /** By rows, whether each scored field is a count over the squares, and what
   * a hint says in suggesting the next row (`row-hint.ts`). */
  readonly tallies?: true;
  readonly suggests?: RowSays;
  /** By rows scored a place at a time, the field holding the marks
   * (`describe-runtime/placed.ts`). */
  readonly places?: string;
  /** Where the values are slots, one past the last saying none: the letter
   * of a clue naming its own slot, and of one naming none. */
  readonly twins?: { readonly back: string; readonly none: string };
}

/** A probed kind at cells, which the player opens. */
export type OpenedProbed = Probed & Required<Pick<Probed, "opens">>;

/** Whether the probed kind is at cells, which the player opens. */
export const opensCells = (probed?: Probed): probed is OpenedProbed =>
  probed?.opens !== undefined;

/** The elements a probed kind's clues sit at. */
const sites = (probed: Probed, sp: GridSpace): number =>
  opensCells(probed) ? sp.cells.length : sp.slots.length;

/** The clues a fresh board holds of the probed kind: none. */
export const unprobed = (probed: Probed, sp: GridSpace): ClueList =>
  clueList([], [], sites(probed, sp));

/** `board`'s clues of the probed kind. */
export const probedList = (probed: Probed, board: FillBoard): ClueList =>
  listOf(board.dealt, probed.kind);

/** The board after a probe of each of `at`, cells or slots. */
export const probe = (
  module: FillModule,
  board: FillBoard,
  at: readonly number[],
): FillBoard =>
  opensCells(module.probed)
    ? openCells(module, board, at)
    : probeSlots(module, board, at);

/** The probed kind, the answer the board holds, and every clue of the kind it
 * gives. */
function answered(
  module: FillModule,
  board: FillBoard,
): { readonly probed: Probed; readonly held: Int16Array; readonly all: ClueList } {
  const { probed, deriveClues } = module;
  const { held } = board;
  if (probed === undefined || deriveClues === undefined || held === null)
    throw new Error("edit: the board probes nothing");
  // The sizes the params give are among the board's clues.
  const clues = deriveClues(held, spaceOf(module, board), {}, board.dealt);
  return { probed, held, all: listOf(clues, probed.kind) };
}

/** The squares touching cell `c`, by side or corner. */
export function touching(w: number, h: number, c: number): number[] {
  const x = c % w;
  const y = Math.floor(c / w);
  const out: number[] = [];
  for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++)
    for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++)
      if (i !== x || j !== y) out.push(j * w + i);
  return out;
}

/**
 * The move a press on the opened square `c` makes: a probe of the empty
 * squares touching it, where the squares touching it that hold
 * `play.secondary` number what its clue counts; `null` anywhere else.
 */
export function chord(
  module: FillModule,
  board: FillBoard,
  c: number,
): { readonly probe: readonly number[] } | null {
  const { probed } = module;
  if (probed?.chords === undefined || board.values[c] !== probed.opens) return null;
  const marked = module.play?.secondary;
  const near = touching(board.w, board.h, c);
  const count = near.filter((n) => board.values[n] === marked).length;
  if (count !== probedList(probed, board).valueAt[c]) return null;
  const open = near.filter((n) => board.values[n] === 0);
  return open.length > 0 ? { probe: open } : null;
}

/** The board with each of `cells` opened, and from each clue of `floods`
 * the squares around it. A square already open is left. Where the answer of
 * any of `cells` is not `opens` the board dies on those, and none opens.
 * Once no square is left to open, the rest take the
 * other value: the player has found them all. */
function openCells(
  module: FillModule,
  board: FillBoard,
  cells: readonly number[],
): FillBoard {
  const { probed, held, all } = answered(module, board);
  const opens = need(probed.opens, "the value an opened square takes");
  const had = probedList(probed, board);
  const at = Array.from(had.at);
  const v = Array.from(had.v);
  const values = board.values.slice();
  const fixed = board.fixed.slice();
  const dead: number[] = [];
  const todo: number[] = [];
  for (const c of cells) {
    if (!Number.isInteger(c) || c < 0 || c >= values.length)
      throw new Error(`edit: no cell ${c}`);
    if (held[c] !== opens) dead.push(c);
    else todo.push(c);
  }
  if (dead.length > 0) return { ...board, dead };
  for (let c = todo.shift(); c !== undefined; c = todo.shift()) {
    if (fixed[c]) continue;
    const value = all.valueAt[c];
    values[c] = opens;
    fixed[c] = 1;
    at.push(c);
    v.push(value);
    // A flood leaves a square the player marked as it is.
    if (value === probed.floods)
      todo.push(...touching(board.w, board.h, c).filter((n) => values[n] === 0));
  }
  if (held.every((d, c) => d !== opens || fixed[c]))
    held.forEach((d, c) => {
      values[c] = d;
    });
  return {
    ...board,
    dealt: {
      ...board.dealt,
      [probed.kind]: clueList(at, v, sites(probed, spaceOf(module, board))),
    },
    values,
    fixed,
    dead: null,
  };
}

/** The board with the clue at each of `slots` revealed, and at each one's
 * twin, in that order after those already revealed. */
function probeSlots(
  module: FillModule,
  board: FillBoard,
  slots: readonly number[],
): FillBoard {
  const { probed, all } = answered(module, board);
  const sp = spaceOf(module, board);
  const had = probedList(probed, board);
  const at = Array.from(had.at);
  const v = Array.from(had.v);
  const reveal = (s: number): number => {
    const value = all.valueAt[s];
    if (value < 0) throw new Error(`edit: no ${probed.kind} at slot ${s}`);
    if (!at.includes(s)) {
      at.push(s);
      v.push(value);
    }
    return value;
  };
  for (const s of slots) {
    if (!Number.isInteger(s) || s < 0 || s >= sp.slots.length)
      throw new Error(`edit: no slot ${s}`);
    const value = reveal(s);
    if (probed.twins !== undefined && value < sp.slots.length) reveal(value);
  }
  return {
    ...board,
    dealt: { ...board.dealt, [probed.kind]: clueList(at, v, sp.slots.length) },
  };
}

/** `board` with the clues at `at`, cells or slots, revealed in that order and
 * no others, whatever it had revealed. Nothing is opened but what is named. */
export function withProbed(
  module: FillModule,
  board: FillBoard,
  at: readonly number[],
): FillBoard {
  const { probed, all } = answered(module, board);
  const v = at.map((s) => {
    const value = all.valueAt[s] ?? -1;
    if (value < 0) throw new Error(`played: no ${probed.kind} at ${s}`);
    return value;
  });
  const clues = clueList(at, v, sites(probed, spaceOf(module, board)));
  const shown = { ...board, dealt: { ...board.dealt, [probed.kind]: clues } };
  if (!opensCells(probed)) return shown;
  const values = board.values.slice();
  const fixed = board.fixed.slice();
  for (const c of probedList(probed, board).at) values[c] = fixed[c] = 0;
  for (const c of at) {
    values[c] = probed.opens;
    fixed[c] = 1;
  }
  return { ...shown, values, fixed };
}

/** The slots lit with slot `s`: itself, and its twin where its clue names
 * one. */
export function litWith(
  probed: Probed,
  board: FillBoard,
  s: number,
): readonly number[] {
  const value = probedList(probed, board).valueAt[s];
  return probed.twins !== undefined &&
    value >= 0 &&
    value in probedList(probed, board).byAt
    ? [s, value]
    : [s];
}

/** What is written at slot `s`: its number or letter, `null` where nothing
 * is revealed there. A pair of twins shares the number of its place among
 * the pairs, in the order they were revealed. */
export function probedText(probed: Probed, board: FillBoard, s: number): string | null {
  const list = probedList(probed, board);
  const value = list.valueAt[s];
  if (value < 0) return null;
  const { twins } = probed;
  if (twins === undefined) return String(value);
  if (value === s) return twins.back;
  if (value >= list.byAt.length) return twins.none;
  let pairs = 0;
  for (let k = 0; k < list.at.length; k++) {
    const a = list.at[k];
    const b = list.v[k];
    // A pair counts once, at the first of its two to be revealed.
    if (b === a || b >= list.byAt.length || list.byAt[b] < k) continue;
    pairs++;
    if (a === s || b === s) break;
  }
  return String(pairs);
}
