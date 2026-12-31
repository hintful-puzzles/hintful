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
import { clueList, type GridSpace } from "../../solve/describe-runtime.ts";
import { heldValues } from "../board.ts";
import type { Clues } from "../clues.ts";
import type { WallsSample } from "../sample.ts";
import { readingRun } from "./clues-read.ts";
import type { DealContext } from "./context.ts";
import type { Exchange } from "./swapped.ts";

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
export function partsOf(sample: WallsSample, sp: GridSpace, g: Int16Array): number[][] {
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

/** Where the ladder last stopped, and the clues the facts it has found read. */
class Standing {
  readonly read: Uint8Array;

  constructor(
    public at: ReturnType<typeof ladderRun>,
    n: number,
  ) {
    this.read = new Uint8Array(n);
    this.goOn(at);
  }

  /** The ladder gone on from where it stood, to `next`. */
  goOn(next: ReturnType<typeof ladderRun>): void {
    this.at = next;
    for (const c of next.read) this.read[c] = 1;
  }

  /** The board solved from nothing, to `next`. */
  restart(next: ReturnType<typeof ladderRun>): void {
    this.read.fill(0);
    this.goOn(next);
  }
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
export function onceEachDealt(
  cx: DealContext,
  sample: WallsSample,
  g: Int16Array,
  clues: Clues,
  kind: string,
): Clues | null {
  const { sp, rs } = cx;
  const n = sp.cells.length;
  const least = cx.deal.least?.[kind] ?? 0;
  const parts = partsOf(sample, sp, g);
  const { partOf, v } = valuesInParts(parts, n, least, rs);
  const dealt = () => ({ ...clues, [kind]: clueList(sp.cells, Array.from(v), n) });

  const run = (from: Int16Array | null) =>
    ladderRun(cx, { kind, partOf }, dealt(), from);
  const swap = (a: number, b: number) => {
    [v[a], v[b]] = [v[b], v[a]];
  };

  const stood = new Standing(run(null), n);

  const groupOf = (c: number): Set<number> =>
    groupAt(sp, sample.walls.rest, stood.at.values, c);
  const aimed = (): number[] => aimedEdges(sp, rs, stood.at, sample.walls.rest, partOf);
  const sides = (e: number) => sidesOf(sp, rs, e);
  const shares = (x: number, y: number, unread: boolean) =>
    sharedSwaps(rs, { parts, partOf, v, read: stood.read, groupOf }, x, y, unread);

  /** A swap of two unread clues that sets the ends of an undecided edge
   * apart ({@link shares}) and leaves fewer edges undecided, kept; false
   * where none does. */
  const unreadSwap = (): boolean => {
    for (const e of aimed())
      for (const [x, y] of sides(e))
        for (const [to, from] of shares(x, y, true)) {
          swap(to, from);
          const next = run(stood.at.values);
          if (next.open.length < stood.at.open.length) {
            stood.goOn(next);
            return true;
          }
          swap(to, from);
        }
    return false;
  };

  const step = retryLimit(`fill: once-each mend (${sp.w}x${sp.h})`);
  let fewest = stood.at.open.length;
  let stalled = 0;
  const noteBest = (): void => {
    if (stood.at.open.length >= fewest) return;
    fewest = stood.at.open.length;
    stalled = 0;
  };
  for (;;) {
    step();
    if (stood.at.open.length === 0) {
      // The ladder went on from facts found before a swap: solved from
      // nothing, it must finish too, every edge decided.
      const fresh = run(null);
      if (fresh.open.length === 0 && fresh.solved) return dealt();
      stood.restart(fresh);
    }
    if (unreadSwap()) {
      noteBest();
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
    if (next.open.length > stood.at.open.length + worse) {
      swap(to, from);
      continue;
    }
    stood.restart(next);
    noteBest();
  }
}

/** Each cell's part, and a value for it: each part's cells take the values
 * from `least`, in a random order. */
function valuesInParts(
  parts: readonly (readonly number[])[],
  n: number,
  least: number,
  rs: DealContext["rs"],
): { partOf: Int32Array; v: Int16Array } {
  const partOf = new Int32Array(n);
  const v = new Int16Array(n);
  for (const [i, cells] of parts.entries()) {
    const order = cells.map((_, j) => least + j);
    shuffle(order, rs);
    cells.forEach((c, j) => {
      partOf[c] = i;
      v[c] = order[j];
    });
  }
  return { partOf, v };
}

/** The ladder run on `clues`, kind `kind` dealt once each a part, from the
 * values `from` or from nothing: the values it reached, the edges between two
 * parts it left undecided, and the cells whose clue a firing read. */
function ladderRun(
  cx: DealContext,
  { kind, partOf }: { readonly kind: string; readonly partOf: Int32Array },
  clues: Clues,
  from: Int16Array | null,
) {
  const { module, sp } = cx;
  const b = cx.board(clues);
  const got = readingRun(
    module,
    from === null ? b : { ...b, values: from },
    cx.hide.lowest,
    [kind],
  );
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
}

/** The undecided edges between two parts `at`, those of the groups nearest
 * to being forced first ({@link nearness}). */
function aimedEdges(
  sp: DealContext["sp"],
  rs: DealContext["rs"],
  at: { readonly values: Int16Array; readonly open: readonly number[] },
  rest: number,
  partOf: Int32Array,
): number[] {
  const near = nearness(sp, rest, partOf, at.values);
  const end = (e: number, i: number) => sp.edgeEnds[2 * e + i];
  const open = at.open.slice();
  shuffle(open, rs);
  const nearOf = (e: number) => Math.min(near[end(e, 0)], near[end(e, 1)]);
  return open.sort((a, b) => nearOf(a) - nearOf(b));
}

/**
 * The swaps that give `x`'s group a value `y`'s group holds, which no part
 * holds twice, so the two are apart: a cell of `x`'s group, at random, and
 * the cell of its part holding the value, each holder of `y`'s group in
 * turn; with `unread`, of cells no firing has read, those holders read
 * first, as one fewer newly read.
 */
function* sharedSwaps(
  rs: DealContext["rs"],
  clues: {
    readonly parts: readonly (readonly number[])[];
    readonly partOf: Int32Array;
    readonly v: Int16Array;
    readonly read: Uint8Array;
    readonly groupOf: (c: number) => Set<number>;
  },
  x: number,
  y: number,
  unread: boolean,
) {
  const { v, read } = clues;
  const mine = [...clues.groupOf(x)].filter((c) => !(unread && read[c]));
  if (mine.length === 0) return;
  const theirs = [...clues.groupOf(y)];
  shuffle(theirs, rs);
  if (unread) theirs.sort((a, b) => read[b] - read[a]);
  const part = clues.parts[clues.partOf[x]];
  for (const holder of theirs) {
    const from = part.find((c) => v[c] === v[holder]);
    if (from === undefined || (unread && read[from]) || mine.includes(from)) continue;
    yield [mine[randomUpto(rs, mine.length)], from] as const;
  }
}

/** The group of `c` that the values `values` reached join: the cells
 * reached across edges valued `rest`. */
function groupAt(
  sp: DealContext["sp"],
  rest: number,
  values: Int16Array,
  c: number,
): Set<number> {
  const group = new Set([c]);
  const stack = [c];
  for (let x = stack.pop(); x !== undefined; x = stack.pop())
    for (const y of sp.adj4[x])
      if (!group.has(y) && values[sp.edgeOf(x, y)] === rest) {
        group.add(y);
        stack.push(y);
      }
  return group;
}

/** How near each cell's group is to being forced, lower nearer: the
 * undecided edges from it to other parts, and far behind where it has other
 * than one undecided edge left into its own part, which the ladder takes
 * once the rest are walls. */
function nearness(
  sp: DealContext["sp"],
  rest: number,
  partOf: Int32Array,
  values: Int16Array,
): Int32Array {
  const n = sp.cells.length;
  const out = new Int32Array(n);
  const seen = new Uint8Array(n);
  for (const c of sp.cells) {
    if (seen[c]) continue;
    const group = groupAt(sp, rest, values, c);
    let apart = 0;
    let inside = 0;
    for (const x of group) {
      seen[x] = 1;
      for (const y of sp.adj4[x]) {
        if (group.has(y) || values[sp.edgeOf(x, y)] !== 0) continue;
        if (partOf[x] === partOf[y]) inside++;
        else apart++;
      }
    }
    for (const x of group) out[x] = apart + (inside === 1 ? 0 : 4 * n);
  }
  return out;
}

/** The ends of edge `e` in a random order, then the other. */
function sidesOf(
  sp: DealContext["sp"],
  rs: DealContext["rs"],
  e: number,
): [number, number][] {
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
}

/** A search tier's exchanges: every two clues inside a part of answer `g`,
 * in a random order. */
export function insideExchanges(
  cx: DealContext,
  sample: WallsSample,
  g: Int16Array,
): Exchange[] {
  const out: Exchange[] = [];
  for (const cells of partsOf(sample, cx.sp, g))
    for (const [i, a] of cells.entries())
      for (const c of cells.slice(i + 1)) out.push([[a, c]]);
  shuffle(out, cx.rs);
  return out;
}
