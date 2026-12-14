/**
 * An answer dealt at the first probe, mended until the ladder finishes its
 * board from that probe: every cell it proves to be opened is opened, and the
 * clues that shows are what it goes on from. Where it stops short, the listed
 * values round one of the clues it stopped at are moved elsewhere, or as many
 * moved in, and the ladder goes on from what it had that the move left true.
 * What it finishes that way it solves once more from the first probe, so the
 * answer kept is one it finishes with what the player will have. Mines'
 * generator, which moves mines the same way.
 */

import { retryLimit } from "../../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { ladderTechniques, runLadder } from "../../solve/ladder-runtime.ts";
import type { FillBoard, LadderedFillModule } from "../board.ts";
import { type Probed, probe, probedList, touching } from "../probe.ts";
import { capsOf, marksOf } from "../solving.ts";

/** The perturbations in a row that leave no more cells opened than before,
 * after which the answer is drawn afresh: one more than the board is wide. */
const staleLimit = (w: number): number => w + 1;

/** The draws after which a board whose ladder stopped with no clue beside an
 * undecided cell has all its undecided cells perturbed at once; before that it
 * is drawn afresh, which gives a better board. */
const WHOLE_AFTER = 100;

export interface Mending<C> {
  readonly module: LadderedFillModule<C>;
  /** The board's cells. */
  readonly cells: number;
  /** How many of them hold `of`, the rest holding `rest`. */
  readonly n: number;
  readonly of: number;
  readonly rest: number;
  readonly rs: RandomState;
  /** `board` holding `answer` with the first probe made, or `null` where
   * the answer may not be dealt. */
  opened(answer: Int16Array): FillBoard<C> | null;
  /** The cells an answer may hold `of` in: none the first probe reaches. */
  readonly open: readonly number[];
}

/** What a ladder that stopped short had of its board: by cell, the value it
 * held, 0 where none, and whether it was opened. */
interface Stopped {
  readonly values: ArrayLike<number>;
  readonly opened: ArrayLike<number>;
}

/** `count` of `from`, drawn at random. */
function drawn(rs: RandomState, from: readonly number[], count: number): number[] {
  const pool = from.slice();
  for (let i = 0; i < count; i++) {
    const j = i + randomUpto(rs, pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** What the ladder has of each cell, 0 where nothing, after opening every
 * cell it proves is to be opened; `null` where that opens them all. */
function stall<C>(
  module: LadderedFillModule<C>,
  start: FillBoard<C>,
): (Stopped & { readonly count: number }) | null {
  const probed = module.probed as Probed;
  const opens = probed.opens as number;
  const kind = probed.kind;
  const held = start.held as Int16Array;
  // The ladder reads its clues off this object, which each probe writes to.
  const dealt = { ...start.dealt } as Record<string, unknown>;
  let board: FillBoard<C> = { ...start, dealt: dealt as C };
  const { marks, ok, entries } = marksOf(module, board);
  if (!ok) throw new Error("deal: the board's own clues contradict it");
  const techniques = ladderTechniques(
    marks,
    entries,
    capsOf(module, module.tiers.length - 1),
    {},
  );
  for (;;) {
    if (held.every((v, c) => v !== opens || board.fixed[c])) return null;
    if (runLadder(marks, techniques))
      throw new Error("deal: the ladder found its own answer inconsistent");
    const safe: number[] = [];
    for (let c = 0; c < held.length; c++)
      if (!board.fixed[c] && marks.known(c) && marks.value(c) === opens) safe.push(c);
    if (safe.length === 0) break;
    const next = probe(module, board, safe);
    if (next.dead !== null) throw new Error("deal: the ladder opened a listed cell");
    dealt[kind] = probedList(probed, next);
    board = { ...next, dealt: dealt as C };
    for (let c = 0; c < held.length; c++)
      if (board.fixed[c] && !marks.known(c)) marks.placeAt(c, opens);
  }
  const opened = Uint8Array.from(board.fixed);
  return {
    values: marks.grid,
    opened,
    count: opened.reduce((sum, f) => sum + f, 0),
  };
}

/** `board`, just opened, with what `had` of an earlier answer still holds of
 * this one: its opened cells opened again, showing their clues of this answer,
 * and the listed cells it held set. */
function resumed<C>(
  { module, of }: Mending<C>,
  board: FillBoard<C>,
  had: Stopped,
): FillBoard<C> {
  const held = board.held as Int16Array;
  const open: number[] = [];
  for (let c = 0; c < held.length; c++)
    if (had.opened[c] && held[c] !== of) open.push(c);
  const next = probe(module, board, open);
  const values = next.values.slice();
  for (let c = 0; c < held.length; c++)
    if (had.values[c] === of && held[c] === of) values[c] = of;
  return { ...next, values };
}

/**
 * `answer` with the listed values of the undecided cells round one clue the
 * ladder stopped at moved out of them, or the rest of them filled, the other
 * side of each move an undecided cell beside an opened one if there is one,
 * any undecided cell next, and a decided one last. `null` where there is
 * nothing to move.
 */
function perturbed<C>(
  { rs, of, rest, open }: Mending<C>,
  board: FillBoard<C>,
  answer: Int16Array,
  { values, opened }: Stopped,
  whole: boolean,
): Int16Array | null {
  const { w, h } = board;
  const unknown = (c: number) => !values[c] && !opened[c];
  const around = (c: number) => touching(w, h, c);
  const stalled: number[] = [];
  for (let c = 0; c < answer.length; c++)
    if (opened[c] && around(c).some(unknown)) stalled.push(c);
  let set: number[];
  if (stalled.length > 0)
    set = around(stalled[randomUpto(rs, stalled.length)]).filter(unknown);
  else if (whole) set = open.filter(unknown);
  else return null;
  const inSet = new Set(set);
  const ranked: number[][] = [[], [], []];
  for (const c of open) {
    if (inSet.has(c)) continue;
    const rank = !unknown(c) ? 2 : around(c).some((d) => !unknown(d)) ? 0 : 1;
    ranked[rank].push(c);
  }
  const outside = ranked.flatMap((cells) => drawn(rs, cells, cells.length));
  const listed = set.filter((c) => answer[c] === of);
  const others = set.filter((c) => answer[c] !== of);
  // Whichever side of the set can be moved whole first, of those with any
  // cells to move.
  const takes: number[] = [];
  const gives: number[] = [];
  for (const c of outside) {
    (answer[c] === of ? gives : takes).push(c);
    if (listed.length > 0 && takes.length === listed.length) break;
    if (others.length > 0 && gives.length === others.length) break;
  }
  const next = answer.slice();
  const move = (from: readonly number[], to: readonly number[]) => {
    for (const c of from) next[c] = rest;
    for (const c of to) next[c] = of;
  };
  if (listed.length > 0 && takes.length === listed.length) move(listed, takes);
  else if (others.length > 0 && gives.length === others.length) move(gives, others);
  // Too few cells outside for either: fill as many of the set as they allow.
  else if (gives.length > 0 && others.length > 0)
    move(gives, drawn(rs, others, gives.length));
  else return null;
  return next;
}

/** An answer whose board the ladder finishes from the first probe. */
export function mendedAnswer<C>(mending: Mending<C>): Int16Array {
  const { module, rs, cells, n, of, rest, open } = mending;
  const attempt = retryLimit("fill: deal mend");
  let draws = 0;
  for (;;) {
    attempt();
    draws++;
    let answer: Int16Array = new Int16Array(cells).fill(rest);
    for (const c of drawn(rs, open, n)) answer[c] = of;
    let had: Stopped | null = null;
    let best = 0;
    let stale = 0;
    const perturbing = retryLimit("fill: deal perturb");
    for (;;) {
      perturbing();
      const first = mending.opened(answer);
      if (first === null) break;
      const board: FillBoard<C> = had === null ? first : resumed(mending, first, had);
      const stopped: ReturnType<typeof stall> = stall(module, board);
      if (stopped === null) {
        if (had === null) return answer;
        had = null;
        best = 0;
        continue;
      }
      if (stopped.count > best) {
        best = stopped.count;
        stale = 0;
      } else if (++stale > staleLimit(board.w)) break;
      const next = perturbed(mending, board, answer, stopped, draws > WHOLE_AFTER);
      if (next === null) break;
      answer = next;
      had = stopped;
    }
  }
}
