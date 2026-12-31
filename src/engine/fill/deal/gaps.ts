/**
 * The deal of a board whose clues sit in the squares one loop leaves out
 * (`deal.sample.loop.gaps`), each of those a clue or a gap with none: a square
 * without a clue says something too, so what a clue counts turns on where the
 * others are, and no clue can be derived from the answer alone and then
 * hidden.
 *
 * **The loop first.** The clues say only which squares the loop leaves out, so
 * where two loops run round the same gaps, no clue tells them apart. The loop
 * is folded until the ladder, told every gap, draws it. Drawn without that, a
 * 6x6 board took a median of 454 loops (2026-12-25).
 *
 * **Then the clues.** Each gap starts with a clue or without, and is changed
 * while the ladder gets no less far. Then the clues are thinned: those the board
 * can do without taken off, and the rest changed toward fewer, and fewer of 0.
 *
 * The order, the loop and then its clues, is the generator's of
 * JoshMermel/yajilin (MIT).
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import {
  blocksOf,
  foldBlock,
  type GappedLoop,
  growGappedLoop,
  misfit,
} from "../../generate/gapped-loop.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { clueList, type GridSpace } from "../../solve/describe-runtime.ts";
import { encodeAnswer } from "../answer.ts";
import {
  ARROW_WAYS,
  type ArrowWay,
  arrowNumber,
  arrowValue,
  arrowWay,
} from "../arrow-clue.ts";
import type { Clues } from "../board.ts";
import { encodeDesc } from "../desc.ts";
import type { LoopGaps, LoopSample } from "../sample.ts";
import { maxOf } from "../segments/segment.ts";
import { solveBoard } from "../solving.ts";
import { applyParts } from "../states.ts";
import { refusalOf } from "./accept.ts";
import type { DealContext } from "./context.ts";

/** The folds the ladder is asked after before a loop is given up. */
const LOOP_FOLDS = 400;
/** How much worse than the best so far a fold may leave the loop's gaps. */
const LOOSE = 2;
/** How often a gap starts without a clue. */
const BARE = 0.8;
/** The changes of a gap tried before the loop is given up. */
const CHANGES = 80;
/** How often a clue tried is taken off, and not turned. */
const TAKEN_OFF = 0.4;
/** The changes tried to thin the clues, by the loop's gaps. */
const THINNINGS = 20;
/** How often a clue turned looks for a way that counts something. */
const COUNTING = 0.85;

const chance = (rs: RandomState, p: number): boolean =>
  randomUpto(rs, 1 << 20) < p * (1 << 20);
const oneOf = <T>(rs: RandomState, of: readonly T[]): T =>
  of[randomUpto(rs, of.length)];

/** The answer a loop is: `value` on the edges it crosses, `rest` on the
 * others. */
function answerOf(
  loop: GappedLoop,
  { loop: { value }, rest }: LoopSample,
  sp: GridSpace,
) {
  const g = new Int16Array(sp.edges.length).fill(rest);
  const { w, lines } = loop;
  for (let c = 0; c < lines.length; c++) {
    if (lines[c] & 2) g[sp.edgeOf(c, c + 1)] = value;
    if (lines[c] & 4) g[sp.edgeOf(c, c + w)] = value;
  }
  return g;
}

/** The squares a loop leaves out. */
const gapsOf = ({ lines }: GappedLoop): number[] =>
  [...lines.keys()].filter((c) => lines[c] === 0);

/** One draw of a board: its answer, its gaps, which of them hold a clue, and
 * the way each points. */
class Draw {
  private readonly held: Uint8Array;
  private readonly way: ArrowWay[];
  private readonly lines: number;

  constructor(
    private readonly cx: DealContext,
    private readonly gaps: LoopGaps,
    private readonly value: number,
    readonly g: Int16Array,
    private readonly at: readonly number[],
  ) {
    const { sp, rs } = cx;
    this.held = new Uint8Array(sp.cells.length);
    this.way = new Array<ArrowWay>(sp.cells.length).fill(1);
    this.lines = g.reduce((n, v) => n + Number(v === value), 0);
    for (const c of at) this.held[c] = 1;
    for (const c of this.shuffled()) if (chance(rs, BARE)) this.bare(c);
    for (const c of at) this.turn(c);
  }

  private shuffled(): number[] {
    const order = [...this.at];
    shuffle(order, this.cx.rs);
    return order;
  }

  /** The clue at `c` pointing `way`, or `null` where none holds. */
  private valueAt(c: number, way: ArrowWay): number | null {
    const { module, sp } = this.cx;
    const { gapHolds } = module;
    if (gapHolds === undefined) throw new Error("deal gaps: no gapHolds");
    const cl = this.placed();
    const most = maxOf(module.clueMax, this.gaps.clue, sp, c, cl);
    for (let v = way - 1; v <= most; v += 4)
      if (gapHolds(this.g, sp, cl, c, v)) return v;
    return null;
  }

  /** The board's clues by their squares alone, which is all a clue's meaning
   * reads of the others. */
  private placed(): Clues {
    const { cx } = this;
    const at = this.at.filter((c) => this.held[c] === 1);
    return this.withClues(
      at,
      at.map(() => 0),
      cx,
    );
  }

  private withClues(
    at: number[],
    v: number[],
    { module, sp, given }: DealContext,
  ): Clues {
    return {
      ...module.deriveClues(this.g, sp, {}, given),
      [this.gaps.clue]: clueList(at, v, sp.cells.length),
    };
  }

  /** The board's clues. A way that holds nowhere is never kept (`turn`). */
  clues(): Clues {
    const at = this.at.filter((c) => this.held[c] === 1);
    return this.withClues(
      at,
      at.map((c) => this.valueAt(c, this.way[c]) ?? 0),
      this.cx,
    );
  }

  /** How many of the loop's lines the ladder leaves undrawn. */
  left(): number {
    return linesLeft(this.cx, this.clues(), null, this.value, this.lines);
  }

  /** Takes the clue at `c` off, where the rules let it be a gap without. */
  bare(c: number): boolean {
    if (this.held[c] === 0) return false;
    this.held[c] = 0;
    const { module, sp, variations } = this.cx;
    // The clues are valued by the gaps as they now are, so only the rules can
    // refuse the board.
    if (module.isAnswer(this.g, sp, this.clues(), variations)) return true;
    this.held[c] = 1;
    return false;
  }

  /** Turns the clue at `c` a random way it can point, mostly one that counts
   * something. */
  turn(c: number): void {
    const { rs } = this.cx;
    const ways = ARROW_WAYS.flatMap((way) => this.valueAt(c, way) ?? []);
    const counting = ways.filter((v) => arrowNumber(v) > 0);
    this.way[c] = arrowWay(
      oneOf(rs, counting.length > 0 && chance(rs, COUNTING) ? counting : ways),
    );
  }

  /** Changes one gap at a time, keeping what leaves no more undrawn; whether
   * the ladder then draws the loop. */
  climb(): boolean {
    const { rs } = this.cx;
    let left = this.left();
    for (let i = 0; i < CHANGES && left > 0; i++) {
      const c = oneOf(rs, this.at);
      const held = this.held[c];
      const way = this.way[c];
      if (held === 0) this.held[c] = 1;
      if (held === 0 || !chance(rs, TAKEN_OFF) || !this.bare(c)) this.turn(c);
      const now = this.left();
      if (now <= left) left = now;
      else {
        this.held[c] = held;
        this.way[c] = way;
      }
    }
    return left === 0;
  }

  /** Takes off every clue the board can do without, then changes a gap at a
   * time, keeping each board still finished that shows no more clues, one of 0
   * counted twice: a 0 says little, and a board of many reads as filled in. */
  thin(): void {
    const { rs } = this.cx;
    for (const c of this.shuffled())
      if (this.bare(c) && this.left() > 0) this.held[c] = 1;
    let shown = this.shown();
    for (let i = this.at.length * THINNINGS; i > 0; i--) {
      const held = this.held.slice();
      const way = this.way.slice();
      const c = oneOf(rs, this.at);
      if (this.held[c] === 0 || !chance(rs, TAKEN_OFF)) {
        this.held[c] = 1;
        this.turn(c);
      } else this.swapOff(c);
      const now = this.shown();
      if (now <= shown && this.left() === 0) shown = now;
      else {
        this.held.set(held);
        way.forEach((w, k) => {
          this.way[k] = w;
        });
      }
    }
  }

  /** Takes the clue at `c` off, a clue put in each gap beside it without one,
   * which the rules may refuse. */
  private swapOff(c: number): void {
    const { sp } = this.cx;
    const beside = sp.adj4[c].filter((x) => this.at.includes(x) && this.held[x] === 0);
    for (const x of beside) this.held[x] = 1;
    if (this.bare(c)) for (const x of beside) this.turn(x);
  }

  /** The clues, one of 0 counted twice. */
  private shown(): number {
    let n = 0;
    for (const c of this.at)
      if (this.held[c] === 1)
        n += arrowNumber(this.valueAt(c, this.way[c]) ?? 0) > 0 ? 1 : 2;
    return n;
  }
}

/** How many of `lines` lines the ladder at the asked tier leaves undrawn on a
 * board of `clues`, with the squares `square` marks where given. */
function linesLeft(
  { module, board, p }: DealContext,
  clues: Clues,
  square: readonly number[] | null,
  value: number,
  lines: number,
): number {
  const dealt = board(clues);
  const { verdict, values } = solveBoard(
    module,
    square === null ? dealt : applyParts(module, { square }, dealt),
    p.diff,
  );
  if (verdict === "solved") return 0;
  // A board drawn whole but refused is one line short of done.
  return Math.max(1, lines - values.reduce((n, v) => n + Number(v === value), 0));
}

/** How many of a loop's lines the ladder leaves undrawn on a board that tells
 * it every square the loop leaves out, each a clue that counts none of the
 * others. */
function leftAlone(
  cx: DealContext,
  sample: LoopSample,
  gaps: LoopGaps,
  loop: GappedLoop,
): number {
  const { sp, module } = cx;
  const { value } = sample.loop;
  const n = sp.cells.length;
  const g = answerOf(loop, sample, sp);
  const at = gapsOf(loop);
  const cl = module.deriveClues(g, sp, {}, cx.given);
  const zero = at.map(() => 0);
  const bare = { ...cl, [gaps.clue]: clueList(at, zero, n) };
  const v = at.map((c) => {
    const way = ARROW_WAYS.find((w) => module.gapHolds?.(g, sp, bare, c, w - 1));
    if (way === undefined) throw new Error("deal gaps: no clue of 0 among clues");
    return arrowValue(0, way);
  });
  const square = Array.from(loop.lines).flatMap((m, c) => (m === 0 ? [] : [c, 1]));
  const lines = g.reduce((k, x) => k + Number(x === value), 0);
  return linesLeft(
    cx,
    { ...cl, [gaps.clue]: clueList(at, v, n) },
    square,
    value,
    lines,
  );
}

/** A loop the ladder draws once it is told which squares it leaves out, or
 * `null` where the folds tried reach none. */
function loopAlone(cx: DealContext, sample: LoopSample, gaps: LoopGaps) {
  const { sp, rs } = cx;
  const loop = growGappedLoop(sp.w, sp.h, gaps.share, rs);
  const blocks = blocksOf(sp.w, sp.h);
  let fit = misfit(loop, gaps.share);
  let now = leftAlone(cx, sample, gaps, loop);
  for (let i = 0; i < LOOP_FOLDS && now > 0; i++) {
    const a = oneOf(rs, blocks);
    if (!foldBlock(loop, a)) continue;
    const nextFit = misfit(loop, gaps.share);
    const next =
      nextFit > fit + LOOSE
        ? Number.POSITIVE_INFINITY
        : leftAlone(cx, sample, gaps, loop);
    if (next <= now) {
      now = next;
      fit = nextFit;
    } else foldBlock(loop, a);
  }
  return now > 0 ? null : loop;
}

export function dealGaps(
  cx: DealContext,
  sample: LoopSample,
  gaps: LoopGaps,
): { desc: string; aux: string } {
  const { module, deal, sp } = cx;
  const refusal = refusalOf(cx);
  const attempt = retryLimit("fill: deal gaps");
  for (;;) {
    attempt();
    const loop = loopAlone(cx, sample, gaps);
    if (loop === null) {
      drawRejected("fill: the ladder draws no loop near the one grown");
      continue;
    }
    const g = answerOf(loop, sample, sp);
    const draw = new Draw(cx, gaps, sample.loop.value, g, gapsOf(loop));
    if (!draw.climb()) {
      drawRejected("fill: no clues in the loop's gaps finish the board");
      continue;
    }
    draw.thin();
    const clues = draw.clues();
    const refused = refusal(clues, g);
    if (refused !== null) {
      drawRejected(refused);
      continue;
    }
    return { desc: encodeDesc(module, deal, sp, clues), aux: encodeAnswer(g) };
  }
}
