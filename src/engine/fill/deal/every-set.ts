/**
 * A clue kind on every cell where each part of the answer holds a set of
 * values no other part holds, and every set a part can hold is held
 * (`deal.everySet`): a domino of each pair of numbers, one to each domino of
 * the tiling. Never derived from the answer: the sets are dealt to the parts
 * at random, and then two parts exchange theirs, or one turns its own, until
 * the ladder finishes the board, which either move leaves the answer's.
 *
 * Dominosa's, measured 2026-12-12: numbered at random, a tiling is the board
 * of a tier in 0.2% to 1.4% of draws at order 6; mended at the tier, one took
 * a median of 3 to 39 ms, and 11 to 64 at order 9, against 44 to 1,780 for
 * upstream's steered numbering.
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { randomUpto } from "../../random/index.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import { type Clues, heldValues } from "../board.ts";
import type { WallsSample } from "../sample.ts";
import { maxOf } from "../segments/segment.ts";
import { solveBoard } from "../solving.ts";
import type { DealContext } from "./context.ts";
import { partsOf } from "./once-each.ts";
import type { Exchange } from "./swapped.ts";

/** The exchanges that may go by without leaving fewer elements undecided
 * before the draw is refused. */
const STALLED = 100;

/** Every set of `k` values from `least` to `most`, a value in it as often as
 * a part may hold it, each ascending. */
export function setsOf(least: number, most: number, k: number): number[][] {
  if (k === 0) return [[]];
  const out: number[][] = [];
  for (let v = least; v <= most; v++)
    for (const rest of setsOf(v, most, k - 1)) out.push([v, ...rest]);
  return out;
}

/** The exchange of part `a`'s values with part `b`'s, each value of the one
 * taking the place of one of the other's in an order drawn here; where the
 * two are one part, two of its values turned about. */
function exchangeOf(a: number[], b: number[], rs: DealContext<never>["rs"]): Exchange {
  const to = [...b];
  if (a === b) {
    shuffle(to, rs);
    return [[to[0], to[1]]];
  }
  shuffle(to, rs);
  return a.map((c, i): [number, number] => [c, to[i]]);
}

/** A set of exchanges for a search tier's strip: each part with one other, or
 * itself, drawn at random, in a random order. */
export function setExchanges<C extends Clues<C>>(
  cx: DealContext<C>,
  sample: WallsSample,
  g: Int16Array,
): Exchange[] {
  const parts = partsOf(sample, cx.sp, g);
  const out = parts.map((a) =>
    exchangeOf(a, parts[randomUpto(cx.rs, parts.length)], cx.rs),
  );
  shuffle(out, cx.rs);
  return out;
}

/**
 * The clues with kind `kind` dealt a set a part of answer `g`, mended until
 * the ladder finishes the board at `tier`; `null`, the draw refused, where
 * {@link STALLED} exchanges go by with no fewer elements left undecided.
 */
export function everySetDealt<C extends Clues<C>>(
  cx: DealContext<C>,
  sample: WallsSample,
  g: Int16Array,
  clues: C,
  kind: string,
  tier: number,
): C | null {
  const { module, sp, rs } = cx;
  const n = sp.cells.length;
  const parts = partsOf(sample, sp, g);
  const k = parts[0].length;
  const least = cx.deal.least?.[kind] ?? 0;
  const most = maxOf(
    module.clueMax,
    kind as keyof C,
    sp,
    sp.cells[0],
    cx.sizes as unknown as Partial<C>,
  );
  const sets = setsOf(least, most, k);
  if (sets.length !== parts.length || parts.some((p) => p.length !== k))
    throw new Error(
      `fill: ${parts.length} parts of ${k} for ${sets.length} sets of ${kind}`,
    );
  shuffle(sets, rs);
  const partOf = new Int32Array(n);
  const v = new Int16Array(n);
  for (const [i, cells] of parts.entries()) {
    shuffle(sets[i], rs);
    cells.forEach((c, j) => {
      partOf[c] = i;
      v[c] = sets[i][j];
    });
  }
  const dealt = (): C => ({ ...clues, [kind]: clueList(sp.cells, Array.from(v), n) });

  /** Whether the ladder finishes the clues as they are, and the elements it
   * leaves undecided. */
  const run = () => {
    const b = cx.board(dealt());
    const got = solveBoard(module, b, tier);
    const held = heldValues(module, b, got.values);
    const open = sp.edges.filter((e) => held[e] === 0);
    return { solved: got.verdict === "solved", open };
  };

  let at = run();
  let fewest = at.open.length;
  for (let stalled = 0; !at.solved; stalled++) {
    if (stalled >= STALLED || at.open.length === 0)
      return drawRejected("fill: every-set mend stalled");
    const e = at.open[randomUpto(rs, at.open.length)];
    const a = partOf[sp.edgeEnds[2 * e + randomUpto(rs, 2)]];
    const moved = exchangeOf(parts[a], parts[randomUpto(rs, parts.length)], rs);
    const swap = ([x, y]: readonly [number, number]) => {
      const was = v[x];
      v[x] = v[y];
      v[y] = was;
    };
    for (const pair of moved) swap(pair);
    const next = run();
    if (next.open.length > at.open.length) {
      for (const pair of [...moved].reverse()) swap(pair);
      continue;
    }
    at = next;
    if (at.open.length < fewest) {
      fewest = at.open.length;
      stalled = 0;
    }
  }
  return dealt();
}
