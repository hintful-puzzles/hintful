/**
 * How a draw samples its answer, a sampler for each kind of `deal.sample`,
 * keyed by the key that names the kind. A sampler that deals its partition
 * with the answer (`search`) returns both; the others leave the partition to
 * `partition.ts`.
 */

import { drawRejected } from "../../contract/deal-census.ts";
import { isOn, settingOf } from "../../game-id/settings/settings.ts";
import { isUnder } from "../../game-id/settings/under.ts";
import { growIslands } from "../../generate/islands.ts";
import { growTour } from "../../generate/paths.ts";
import { rimWalk } from "../../generate/rim-walk.ts";
import { directionTo, growTrail } from "../../generate/trail.ts";
import { unlikeAreas } from "../../generate/unlike-areas.ts";
import { randomUpto } from "../../random/index.ts";
import { offOutline, outlineOn } from "../../solve/describe-runtime/outline.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import type { Clues } from "../board.ts";
import { dividePartition } from "../divide.ts";
import { elementsOf, topValue } from "../domain.ts";
import { sampleGroup } from "../group-table.ts";
import { sampleLoop, sampleTiledLoop } from "../loop-sample.ts";
import { piecesOf } from "../params/tally.ts";
import { probedAnswer } from "../probe-answer.ts";
import {
  type AreasSample,
  type LatinSample,
  type OnceSample,
  type PinnedSample,
  type Sample,
  type SpansSample,
  sampleAnswer,
  sampleDominoes,
  sampleLatin,
  sampleLines,
  sampleOnce,
  samplePicture,
  sampleUniform,
  type UniformSample,
  wallsOf,
} from "../sample.ts";
import { samplePieces } from "../sample-pieces.ts";
import { searchedPositions } from "../search.ts";
import { buildAnswer, climbBuild, DEAD_END } from "./build.ts";
import type { DealContext, Grown } from "./context.ts";
import { firstLaid } from "./first-laid.ts";
import { keepingAll } from "./keeping.ts";
import { mendedWalls } from "./mend-walls.ts";
import { divided } from "./partition.ts";
import { layDraw } from "./paths.ts";
import { fullAnswer } from "./thinned.ts";
import { drawTurned } from "./turned.ts";

/** The positions the search for an answer under a divided partition may try
 * (`sample: { search: true }`) before the draw is thrown away and the
 * partition divided again. */
const ANSWER_SEARCH_BUDGET = 2_000;

/** The tier the search for an answer deduces up to: the easiest, or none
 * where the easiest is the search tier. Any answer will do, and a stronger
 * technique costs more at every position than the branches it saves: Solo's
 * search over its whole ladder below Unreasonable, `latin.set`'s walk of
 * each line's subsets included, dealt 3x3 Unreasonable in 101 ms and at the
 * easiest tier in 19 (median of six seeds, bundled, 2026-11-27). */
const ANSWER_SEARCH_CAP = 0;

/** An answer drawn, and the partitions drawn with it; `null` where they are
 * left to be dealt round it. `blank` is the cells dealt no clue of a kind
 * the deal hides, where the sample leaves any. */
export interface Drawn {
  readonly g: Int16Array;
  /** The clue kinds the sample laid itself, over those the answer derives. */
  readonly own?: object;
  readonly grown: Grown | null;
  readonly blank?: readonly number[];
}

type SampleKey =
  | "areas"
  | "search"
  | "build"
  | "dominoes"
  | "group"
  | "lines"
  | "loop"
  | "picture"
  | "pieces"
  | "pinned"
  | "latin"
  | "once"
  | "paths"
  | "thinned"
  | "tour"
  | "trail"
  | "turned"
  | "scatter"
  | "spans"
  | "uniform"
  | "walk"
  | "walls"
  | "word"
  | "words";

type Sampler<S> = <C extends Clues<C>>(sample: S, cx: DealContext<C>) => Drawn | null;

/** An answer alone, or the draw refused where there is none. */
const answer = (g: Int16Array | null): Drawn | null =>
  g === null ? drawRejected("fill: the sample drew no answer") : { g, grown: null };

/** The squares a `pinned` sample tries for each value before it gives the
 * draw up. */
const PINNED_TRIES = 30;

/** An answer as `sample` puts it down, or `null` where no square tried kept
 * the board one answer. A board partly laid is judged at the count it has,
 * the last against the sizes' whole range. */
function pinnedAnswer<C extends Clues<C>>(
  sample: PinnedSample,
  cx: DealContext<C>,
): Int16Array | null {
  const { value, from, to } = sample.pinned;
  const { sp, sizes, given, rs } = cx;
  const least = sizes[from];
  const most = sizes[to];
  const n = most > least ? least + randomUpto(rs, most - least + 1) : least;
  const g = new Int16Array(sp.cells.length).fill(sample.rest);
  const keepsOne = (count: number): boolean => {
    const on = count === n ? sizes : { ...sizes, [from]: count, [to]: count };
    const clues = { ...cx.module.deriveClues(g, sp, {}, given), ...on };
    return probedAnswer(cx.module, { ...cx.board(clues), held: g }) === "one";
  };
  for (let count = 1; count <= n; count++) {
    let placed = false;
    for (let t = 0; t < PINNED_TRIES && !placed; t++) {
      const free = sp.cells.filter((c) => g[c] === sample.rest);
      const c = free[randomUpto(rs, free.length)];
      g[c] = value;
      placed = keepsOne(count);
      if (!placed) g[c] = sample.rest;
    }
    if (!placed) return null;
  }
  return g;
}

const SAMPLERS: {
  readonly [K in SampleKey]: Sampler<Extract<Sample, Readonly<Record<K, unknown>>>>;
} = {
  areas<C extends Clues<C>>(_: AreasSample, cx: DealContext<C>) {
    if (cx.sp.cells.length !== cx.sp.w * cx.sp.h)
      throw new Error("deal sample areas: a board with holes");
    const top = topValue(cx.module, cx.sp, cx.sizes as unknown as C);
    return answer(Int16Array.from(unlikeAreas(cx.sp, top, cx.rs)));
  },
  word(_, cx) {
    const list = cx.module.wordList;
    if (list === undefined) throw new Error("deal sample word: no word list");
    const word = list.draw(cx.sp.cells.length, cx.rs);
    return answer(Int16Array.from(word, (ch) => ch.charCodeAt(0) - 96));
  },
  search(_, cx) {
    const grown = divided(cx);
    if (grown === null) return null;
    const blank = new Uint8Array(cx.sp.cells.length);
    const found = searchedPositions(
      cx.module,
      cx.board(cx.module.deriveClues(blank, cx.sp, grown, cx.given)),
      {
        budget: ANSWER_SEARCH_BUDGET,
        random: cx.rs,
        cap: Math.min(ANSWER_SEARCH_CAP, cx.module.tiers.length - 2),
      },
      1,
    );
    if (found === null || found.length === 0)
      return drawRejected("fill: the search found no answer under the partition");
    return { g: found[0], grown };
  },
  // A partition divided apart from the answer is divided first, and the
  // answer built on it (Magnets' tiles).
  build(sample, cx) {
    const grown = cx.deal.divide === undefined ? {} : divided(cx);
    if (grown === null) return null;
    const g = buildAnswer(
      cx.module,
      cx.deal,
      sample,
      cx.sp,
      cx.p,
      cx.rs,
      cx.layouts++,
      cx.buildTier,
      grown,
    );
    if (g === DEAD_END) return climbBuild(cx, "fill: the build met a dead end");
    if (g === null) return drawRejected("fill: the sample drew no answer");
    return { g, grown: cx.deal.divide === undefined ? null : grown };
  },
  dominoes: (sample, cx) => answer(sampleDominoes(sample, cx.sp, cx.rs)),
  group(sample, cx) {
    const { hidden } = sample.group;
    const got = sampleGroup(
      sample,
      cx.sp,
      cx.rs,
      hidden !== undefined && isUnder(cx.deal, cx.p, cx.variations, hidden),
    );
    return { g: got.g, grown: null, blank: got.blank };
  },
  lines: (sample, cx) => answer(sampleLines(sample, cx.sp, cx.sizes, cx.rs)),
  loop: (sample, cx) =>
    answer(
      cx.tiling === undefined
        ? sampleLoop(sample, cx.sp, cx.rs, cx.module.loopSites)
        : sampleTiledLoop(sample, cx.tiling, cx.rs),
    ),
  thinned: (sample, cx) => answer(fullAnswer(sample, cx.sp, cx.rs)),
  paths(sample, cx) {
    const laid = layDraw(sample, cx);
    return laid === null
      ? drawRejected("fill: the sample drew no answer")
      : { g: laid.answer(), grown: null, own: laid.own() };
  },
  picture: (sample, cx) => answer(samplePicture(sample, cx.sp, cx.rs)),
  pieces: (sample, cx) =>
    answer(samplePieces(sample, cx.sp.w, cx.sp.h, piecesOf(cx.deal, cx.p), cx.rs)),
  // The domain is read off the sizes, which the clues hold where a deal
  // keeps them.
  latin<C extends Clues<C>>(_: LatinSample, cx: DealContext<C>) {
    const top = topValue(cx.module, cx.sp, cx.sizes as unknown as C);
    return answer(sampleLatin(cx.sp, cx.rs, top));
  },
  once<C extends Clues<C>>(_: OnceSample, cx: DealContext<C>) {
    const top = topValue(cx.module, cx.sp, cx.sizes as unknown as C);
    return answer(sampleOnce(cx.sp.cells.length, top, cx.rs));
  },
  spans<C extends Clues<C>>(sample: SpansSample, cx: DealContext<C>) {
    const { number, islands, expansion, unlooped } = sample.spans;
    const { sp } = cx;
    if (sp.cells.length !== sp.w * sp.h)
      throw new Error("deal sample spans: a board with holes");
    const set = (id: string) => settingOf(cx.deal, cx.p, id);
    const grown = growIslands(
      sp.w,
      sp.h,
      {
        share: set(islands),
        expansion: set(expansion),
        // An edge's values are one more than the lines it may carry.
        most: topValue(cx.module, sp, cx.sizes as unknown as C) - 1,
        loops: unlooped === undefined || !cx.variations.includes(unlooped),
      },
      cx.rs,
    );
    if (grown === null) return drawRejected("fill: the islands grown miss an edge");
    const g = new Int16Array(sp.edges.length).fill(sample.rest);
    const count = new Map<number, number>(grown.islands.map((c) => [c, 0]));
    for (const { a, b, n } of grown.joins) {
      const step = Math.floor(a / sp.w) === Math.floor(b / sp.w) ? 1 : sp.w;
      for (let c = a; c < b; c += step) g[sp.edgeOf(c, c + step)] = n + 1;
      count.set(a, (count.get(a) ?? 0) + n);
      count.set(b, (count.get(b) ?? 0) + n);
    }
    const own = {
      [number]: clueList(
        grown.islands,
        grown.islands.map((c) => count.get(c) ?? 0),
        sp.cells.length,
      ),
    };
    return { g, grown: null, own };
  },
  walk(sample, cx) {
    const { value, ends, spread } = sample.walk;
    const { sp } = cx;
    if (sp.cells.length !== sp.w * sp.h)
      throw new Error("deal sample walk: a board with holes");
    const bent = spread !== undefined && isOn(cx.deal, cx.p, spread);
    const { path } = rimWalk(sp.w, sp.h, cx.rs, bent);
    const g = new Int16Array(sp.edges.length).fill(sample.rest);
    for (let k = 1; k < path.length; k++) g[sp.edgeOf(path[k - 1], path[k])] = value;
    // In by the left side (3), out by the bottom (2).
    const at = [path[0], path[path.length - 1]];
    return { g, grown: null, own: { [ends]: clueList(at, [3, 2], sp.cells.length) } };
  },
  turned: (sample, cx) => drawTurned(sample, cx),
  tour(_, cx) {
    const { tourSteps } = cx.module;
    if (tourSteps === undefined) throw new Error("deal sample tour: no tourSteps");
    const off = new Set(offCells(cx));
    const open = cx.sp.cells.filter((c) => !off.has(c));
    // What the deal holds before it draws: the sizes and the off squares.
    const before = cx.given as unknown as Parameters<typeof tourSteps>[1];
    const path = growTour(tourSteps(cx.sp, before), open, cx.rs);
    if (path === null) return answer(null);
    // A square off the board holds one past the path's last number.
    const g = new Int16Array(cx.sp.cells.length);
    for (const c of off) g[c] = open.length + 1;
    path.forEach((c, k) => {
      g[c] = k + 1;
    });
    return answer(g);
  },
  trail(sample, cx) {
    const { follow } = cx.module.play ?? {};
    const { sp } = cx;
    if (follow === undefined || sp.cells.length !== sp.w * sp.h)
      throw new Error("deal sample trail: a board of chains with no holes");
    const n = sp.cells.length;
    const { corners } = sample.trail;
    let head = 0;
    let tail = n - 1;
    if (corners !== undefined && !isOn(cx.deal, cx.p, corners)) {
      head = randomUpto(cx.rs, n);
      tail = (head + 1 + randomUpto(cx.rs, n - 1)) % n;
    }
    const trail = growTrail(sp.w, sp.h, cx.rs, head, tail);
    if (trail === null) return answer(null);
    // The last square links to none, its value 1, and its arrow points up.
    const g = new Int16Array(n).fill(1);
    const arrows = new Array<number>(n).fill(1);
    const numbers = new Array<number>(n);
    trail.forEach((c, k) => {
      numbers[c] = k + 1;
      const to = trail[k + 1];
      if (to === undefined) return;
      arrows[c] = directionTo(sp.w, c, to);
      g[c] =
        1 +
        Math.max(
          Math.abs((to % sp.w) - (c % sp.w)),
          Math.abs(Math.floor(to / sp.w) - Math.floor(c / sp.w)),
        );
    });
    const own = {
      [follow.number]: clueList(sp.cells, numbers, n),
      [follow.arrow]: clueList(sp.cells, arrows, n),
    };
    return { g, grown: null, own };
  },
  walls(sample, cx) {
    const parts = dividePartition(sample.walls.division, cx.sp, cx.sizes, cx.rs, (id) =>
      settingOf(cx.deal, cx.p, id),
    );
    if (parts === null) return answer(null);
    return answer(
      sample.mend === true
        ? mendedWalls(sample, cx, parts)
        : wallsOf(sample, cx.sp, parts),
    );
  },
  words(sample, cx) {
    const { forth, back, letters, lengths, count, cover, shortest, longest } =
      sample.words;
    const { sp } = cx;
    if (sp.cells.length !== sp.w * sp.h)
      throw new Error("deal sample words: a board with holes");
    const lay = cx.module.layWords;
    if (lay === undefined) throw new Error("deal sample words: no word list");
    const laid = lay(
      sp.w,
      sp.h,
      { count: cx.sizes[count], shortest, longest, cover },
      cx.rs,
    );
    if (typeof laid === "string") return drawRejected(`fill: ${laid}`);
    const g = new Int16Array(sp.edges.length).fill(sample.rest);
    const long = new Map<number, number>();
    for (const trail of laid.trails) {
      long.set(trail.length, (long.get(trail.length) ?? 0) + 1);
      for (let k = 1; k < trail.length; k++) {
        const e = sp.edgeOf(trail[k - 1], trail[k]);
        g[e] = sp.edgeEnds[2 * e] === trail[k - 1] ? forth : back;
      }
    }
    const open = sp.cells.filter((c) => laid.letters[c] !== 0);
    const len = [...long.keys()].sort((a, b) => a - b);
    return {
      g,
      grown: null,
      own: {
        [letters]: clueList(
          open,
          open.map((c) => laid.letters[c]),
          sp.cells.length,
        ),
        [lengths]: { n: len.length, len, num: len.map((n) => long.get(n)) },
      },
    };
  },
  uniform<C extends Clues<C>>(sample: UniformSample, cx: DealContext<C>) {
    const first =
      sample.first === undefined
        ? null
        : firstLaid(sample.first, cx.deal, cx.p, cx.rs, cx.layouts++);
    // The domain may read what the first cells deal (Crossing's digits, on
    // squares that are no wall), so its top is read with them.
    const laid =
      first === null
        ? (cx.sizes as unknown as C)
        : firstClues(cx, sample.reads ?? [], first);
    if (first !== null && cx.module.firstKeeps?.(cx.sp, laid, cx.p.diff) === false)
      return drawRejected("fill: the first cells' keep refuses them");
    const top = topValue(cx.module, cx.sp, laid);
    return answer(sampleUniform(sample, cx.sp.cells.length, top, first, cx.rs));
  },
  pinned<C extends Clues<C>>(sample: PinnedSample, cx: DealContext<C>) {
    return answer(pinnedAnswer(sample, cx));
  },
  scatter: (sample, cx) => {
    const first =
      sample.first === undefined
        ? null
        : firstLaid(sample.first, cx.deal, cx.p, cx.rs, cx.layouts++);
    return answer(
      sampleAnswer(
        sample,
        cx.sp,
        cx.rs,
        outsideKept(sample, cx, first),
        elementsOf(cx.module, cx.sp),
      ),
    );
  },
};

/** The clues `first` derives of the kinds `reads` names, with the sizes:
 * every other kind derived from first cells alone is no answer's. */
function firstClues<C extends Clues<C>>(
  cx: DealContext<C>,
  reads: readonly string[],
  first: Int16Array,
): C {
  const laid = keepingAll(
    cx.module.deriveClues(first, cx.sp, {}, cx.given),
    cx.deal,
    Object.keys(cx.deal.universes).filter((k) => !reads.includes(k)),
    cx.sp,
    [],
  );
  return { ...laid, ...cx.sizes };
}

/**
 * `kept`, with each cell off the board's outline holding the value the scatter
 * leaves a cell: drawn there, a scattered value broke the off kind's meaning
 * on all but one draw in hundreds (`shearing`, 5 high, 2026-11-24). `kept` as
 * it is on a board with no outline, and for a scatter not drawn a cell at a
 * time, which keeps no cell.
 */
function outsideKept<C extends Clues<C>>(
  sample: Extract<Sample, { scatter: unknown }>,
  cx: DealContext<C>,
  kept: Int16Array | null,
): Int16Array | null {
  const off = offCells(cx);
  if (off === null || sample.scatter.each !== true) return kept;
  const out = kept === null ? new Int16Array(cx.sp.cells.length) : kept.slice();
  for (const c of off) out[c] = sample.rest;
  return out;
}

/** The cells off the board's outline, or `null` on a board with none. */
function offCells<C extends Clues<C>>(cx: DealContext<C>): readonly number[] | null {
  const { outline } = cx.deal;
  if (outline === undefined) return null;
  return offOutline(outlineOn(outline, cx.sizes, cx.variations), cx.sp.w, cx.sp.h);
}

/** A draw of `sample`'s answer by its kind's sampler. */
export function drawSample<C extends Clues<C>>(
  sample: Sample,
  cx: DealContext<C>,
): Drawn | null {
  const key = (Object.keys(SAMPLERS) as SampleKey[]).find((k) => k in sample);
  if (key === undefined) throw new Error("deal: a sample of no kind");
  return (SAMPLERS[key] as Sampler<Sample>)(sample, cx);
}
