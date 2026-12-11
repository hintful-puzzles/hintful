/**
 * A clue kind every part of the answer holds each value of once
 * (`deal.onceEach`), never derived from the answer: each part's cells take
 * the kind's values from its least, in a random order, and two clues inside
 * a part are then swapped until the lowest tier finishes the board, which a
 * swap inside a part leaves the answer's (Separate's letters).
 *
 * Upstream's unfinished separate.c filled the parts at random, kept the
 * letters a deduction had read and filled the rest again until the solver
 * finished or a fill gave it nothing new. Measured on Separate 2026-10-10,
 * that finished 2 divisions in 400 at 6x6 in fours and none in 400 at 8x8,
 * so the swaps are kept by how many elements they leave undecided.
 */

import { Dsf } from "../../board/dsf.ts";
import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import { randomUpto } from "../../random/index.ts";
import { dealUnreasonable } from "../../solve/answer-search.ts";
import {
  type ClueList,
  clueList,
  type GridSpace,
} from "../../solve/describe-runtime.ts";
import { encodeAnswer } from "../answer.ts";
import { type Clues, heldValues } from "../board.ts";
import { encodeDesc } from "../desc.ts";
import type { WallsSample } from "../sample.ts";
import { searchAgainst } from "../search.ts";
import { readingRun } from "./clues-read.ts";
import type { DealContext } from "./context.ts";
import type { Draw } from "./search-tier.ts";

/** The swaps of read clues that may go by without leaving fewer elements
 * undecided before the draw is refused. More bought nothing on Separate:
 * measured 2026-10-10 at 12x12 in twelves, the edges left open when a
 * division was given up were a median of 66 at 100, 63 at 400 and 61 at
 * 1,600. */
const STALLED_SWAPS = 100;

/** One swap of read clues in this many may leave more elements undecided,
 * by up to {@link WORSE_BY}. */
const WORSE_ONE_IN = 8;
const WORSE_BY = 2;

/** Each cell's part of the answer `g`, the walls `sample` paints: the cells
 * its `rest` edges join. */
export function partsOf(sample: WallsSample, sp: GridSpace, g: Uint8Array): number[][] {
  const dsf = new Dsf(sp.cells.length);
  for (const e of sp.edges)
    if (g[e] === sample.walls.rest)
      dsf.merge(sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]);
  const byRoot = new Map<number, number[]>();
  for (const c of sp.cells) {
    const root = dsf.canonify(c);
    byRoot.set(root, [...(byRoot.get(root) ?? []), c]);
  }
  return [...byRoot.values()];
}

/**
 * The clues with kind `kind` dealt once each a part of answer `g`, mended
 * until the lowest tier finishes the board; `null`, the draw refused, where
 * {@link STALLED_SWAPS} swaps of read clues go by with no fewer elements
 * left undecided.
 *
 * Two kinds of swap. While a swap of two clues no firing has read is left,
 * the ladder goes on from where it stopped, since every fact it found rests
 * on clues it read: one gives the group at one end of an undecided edge a
 * value the other end's group holds, which sets them apart, and is kept
 * where fewer edges are left undecided ({@link unreadSwap}). Where none does,
 * two clues of such a part are swapped, read or not, the board is solved
 * from nothing, and the swap kept unless more are left undecided than
 * before.
 */
export function onceEachDealt<C extends Clues<C>>(
  cx: DealContext<C>,
  sample: WallsSample,
  g: Uint8Array,
  clues: C,
  kind: string,
): C | null {
  const { module, sp, rs } = cx;
  const n = sp.cells.length;
  const least = cx.deal.least?.[kind] ?? 0;
  const parts = partsOf(sample, sp, g);
  const partOf = new Int32Array(n);
  const v = new Uint8Array(n);
  for (const [i, cells] of parts.entries()) {
    const order = cells.map((_, j) => least + j);
    shuffle(order, rs);
    cells.forEach((c, j) => {
      partOf[c] = i;
      v[c] = order[j];
    });
  }
  const dealt = (): C => ({ ...clues, [kind]: clueList(sp.cells, Array.from(v), n) });
  const tier = cx.hide.lowest;

  /** The ladder run on the clues as they are, from the values `from` or
   * from nothing: the values it reached,
   * the edges between two parts it left undecided, and the cells whose clue
   * a firing read. */
  const run = (from: Uint8Array | null) => {
    const b = cx.board(dealt());
    const got = readingRun(module, from === null ? b : { ...b, values: from }, tier, [
      kind,
    ]);
    const held = heldValues(module, b, got.values);
    // An edge inside a part is the ladder's once the walls round it are
    // placed, so a swap is scored by the walls alone.
    const open = sp.edges.filter(
      (e) =>
        held[e] === 0 && partOf[sp.edgeEnds[2 * e]] !== partOf[sp.edgeEnds[2 * e + 1]],
    );
    return {
      values: got.values,
      open,
      solved: !held.includes(0),
      read: [...got.read].map((i) => sp.cells[i]),
    };
  };
  const swap = (a: number, b: number) => {
    const was = v[a];
    v[a] = v[b];
    v[b] = was;
  };

  let at = run(null);
  const read = new Uint8Array(n);
  for (const c of at.read) read[c] = 1;

  /** The group of `c` that the values `at` reached join. */
  const groupOf = (c: number): Set<number> => {
    const group = new Set([c]);
    const stack = [c];
    for (let x = stack.pop(); x !== undefined; x = stack.pop())
      for (const y of sp.adj4[x])
        if (!group.has(y) && at.values[sp.edgeOf(x, y)] === sample.walls.rest) {
          group.add(y);
          stack.push(y);
        }
    return group;
  };

  /** How near each cell's group is to being forced, lower nearer: the
   * undecided edges from it to other parts, and far behind where it has
   * other than one undecided edge left into its own part, which the ladder
   * takes once the rest are walls. */
  const nearness = (): Int32Array => {
    const out = new Int32Array(n);
    const seen = new Uint8Array(n);
    for (const c of sp.cells) {
      if (seen[c]) continue;
      const group = groupOf(c);
      let apart = 0;
      let inside = 0;
      for (const x of group) {
        seen[x] = 1;
        for (const y of sp.adj4[x]) {
          if (group.has(y) || at.values[sp.edgeOf(x, y)] !== 0) continue;
          if (partOf[x] === partOf[y]) inside++;
          else apart++;
        }
      }
      for (const x of group) out[x] = apart + (inside === 1 ? 0 : 4 * n);
    }
    return out;
  };

  /** The undecided edges between two parts, those of the groups nearest
   * to being forced first ({@link nearness}). */
  const aimed = (): number[] => {
    const near = nearness();
    const end = (e: number, i: number) => sp.edgeEnds[2 * e + i];
    const open = at.open.slice();
    shuffle(open, rs);
    const nearOf = (e: number) => Math.min(near[end(e, 0)], near[end(e, 1)]);
    return open.sort((a, b) => nearOf(a) - nearOf(b));
  };

  /** The ends of edge `e` in a random order, then the other. */
  const sides = (e: number): [number, number][] => {
    const [a, b] = [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]];
    return randomUpto(rs, 2) === 0
      ? [
          [a, b],
          [b, a],
        ]
      : [
          [b, a],
          [a, b],
        ];
  };

  /**
   * The swaps that give `x`'s group a value `y`'s group holds, which no part
   * holds twice, so the two are apart: a cell of `x`'s group, at random, and
   * the cell of its part holding the value, each holder of `y`'s group in
   * turn; with `unread`, of cells no firing has read, those holders read
   * first, as one fewer newly read.
   */
  function* shares(x: number, y: number, unread: boolean) {
    const mine = [...groupOf(x)].filter((c) => !(unread && read[c]));
    if (mine.length === 0) return;
    const theirs = [...groupOf(y)];
    shuffle(theirs, rs);
    if (unread) theirs.sort((a, b) => read[b] - read[a]);
    const part = parts[partOf[x]];
    for (const holder of theirs) {
      const from = part.find((c) => v[c] === v[holder]);
      if (from === undefined || (unread && read[from]) || mine.includes(from)) continue;
      yield [mine[randomUpto(rs, mine.length)], from] as const;
    }
  }

  /** A swap of two unread clues that sets the ends of an undecided edge
   * apart ({@link shares}) and leaves fewer edges undecided, kept; false
   * where none does. */
  const unreadSwap = (): boolean => {
    for (const e of aimed())
      for (const [x, y] of sides(e))
        for (const [to, from] of shares(x, y, true)) {
          swap(to, from);
          const next = run(at.values);
          if (next.open.length < at.open.length) {
            at = next;
            for (const c of next.read) read[c] = 1;
            return true;
          }
          swap(to, from);
        }
    return false;
  };

  const step = retryLimit(`fill: once-each mend (${sp.w}x${sp.h})`);
  let fewest = at.open.length;
  let stalled = 0;
  for (;;) {
    step();
    if (at.open.length === 0) {
      // The ladder went on from facts found before a swap: solved from
      // nothing, it must finish too, every edge decided.
      const fresh = run(null);
      if (fresh.open.length === 0 && fresh.solved) return dealt();
      at = fresh;
      read.fill(0);
      for (const c of fresh.read) read[c] = 1;
    }
    if (unreadSwap()) {
      if (at.open.length < fewest) {
        fewest = at.open.length;
        stalled = 0;
      }
      continue;
    }
    if (stalled++ >= STALLED_SWAPS) return drawRejected("fill: once-each mend stalled");
    // Read clues swapped, at an edge likelier near the front.
    const open = aimed();
    if (open.length === 0) continue;
    const e = open[randomUpto(rs, randomUpto(rs, open.length) + 1)];
    const [x, y] = sides(e)[0];
    const got = shares(x, y, false).next();
    if (got.done === true) continue;
    const [to, from] = got.value;
    swap(to, from);
    const next = run(null);
    const worse = randomUpto(rs, WORSE_ONE_IN) === 0 ? WORSE_BY : 0;
    if (next.open.length > at.open.length + worse) {
      swap(to, from);
      continue;
    }
    at = next;
    read.fill(0);
    for (const c of next.read) read[c] = 1;
    if (at.open.length < fewest) {
      fewest = at.open.length;
      stalled = 0;
    }
  }
}

/**
 * A board of a kind once each a part (`deal.onceEach`): one the lowest tier
 * finishes, its clues then swapped two inside a part at a time, every pair
 * tried in a random order and each swap kept while the search still proves
 * one answer. A swap inside a part leaves the answer one.
 *
 * Separate's, measured 2026-10-10: stopping at the first swap that stops
 * the ladder left the hint less to do (27 edges of 60 undecided against 44
 * at 6x6 in fours), and a fill drawn at random and kept where it has one
 * answer needed a median of 85 positions at 6x6 in sixes against 13 to 23.
 */
export function dealSwapped<C extends Clues<C>>(
  cx: DealContext<C>,
  draw: Draw<C>,
  sample: WallsSample,
  kind: string,
): { desc: string; aux: string } {
  const { module, p, finishes, board, sp, rs } = cx;
  const top = p.diff - 1;
  type Held = { g: Uint8Array; clues: C };
  const got = dealUnreasonable<Held>({
    label: `fill: ${module.tiers[p.diff]} deal (${p.w}x${p.h})`,
    draw: () => draw(0),
    strip(b, one) {
      const list = b.clues[kind as keyof C] as ClueList;
      const v = Array.from(list.v);
      const pairs: [number, number][] = [];
      for (const cells of partsOf(sample, sp, b.g))
        for (const [i, a] of cells.entries())
          for (const c of cells.slice(i + 1)) pairs.push([list.byAt[a], list.byAt[c]]);
      shuffle(pairs, rs);
      const set = () => {
        b.clues = {
          ...b.clues,
          [kind]: clueList(Array.from(list.at), v, list.byAt.length),
        };
      };
      for (const [i, j] of pairs) {
        [v[i], v[j]] = [v[j], v[i]];
        set();
        if (one()) continue;
        [v[i], v[j]] = [v[j], v[i]];
        set();
      }
    },
    deduced: (b) => finishes(b.clues, top),
    answer: (b, budget) => searchAgainst(module, board(b.clues), b.g, budget),
  });
  return {
    desc: encodeDesc(module, cx.deal, sp, got.clues),
    aux: encodeAnswer(got.g),
  };
}
