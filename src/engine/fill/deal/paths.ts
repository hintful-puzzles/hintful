/**
 * The deal of an answer drawn as paths (`deal.sample`'s `paths`). The sample
 * hides nothing: it is edited. Where the lowest tier stops short, a path is
 * cut at an edge left open, or a cell of the single path numbered beside
 * one; then paths are joined again, or numbers taken away, wherever a tier
 * still finishes the board without them. A cut or a number only says more of
 * the paths laid, so the answer the ladder finds is theirs.
 *
 * Upstream's path.c laid paths and had no solver to tell that its boards had
 * other answers; the ladder is that solver.
 */

import { shuffle } from "../../board/shuffle.ts";
import {
  edgeBetween,
  type SquareEdges,
  squareEdges,
} from "../../board/square-edges.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import { isUnder } from "../../game-id/settings/under.ts";
import {
  boring,
  joins,
  layLine,
  layPaths,
  MIN_PATH_LENGTH,
  type Path,
  withJoin,
} from "../../generate/paths.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { dealUnreasonable } from "../../solve/answer-search.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import { encodeAnswer } from "../answer.ts";
import type { Clue, Clues } from "../clues.ts";
import { encodeDesc } from "../desc.ts";
import type { PathsSample } from "../sample.ts";
import { searchAgainst, searches } from "../search.ts";
import { solveBoard } from "../solving.ts";
import { refusalOf } from "./accept.ts";
import type { DealContext } from "./context.ts";
import { rulesHeld } from "./rules-held.ts";

/** Paths as laid on a board, and the edits a deal makes to them. */
export interface Laid {
  /** The answer they make, a value an edge. */
  answer(): Int16Array;
  /** The clue kinds the sample lays itself. */
  own(): Clues;
  /** Cut or number where the lowest tier stops short until it finishes the
   * board; `false` where nothing is left to say. */
  mend(): boolean;
  /** Join paths, or take numbers away, in a random order, while `keeps`
   * holds. */
  strip(keeps: () => boolean): void;
  /** Take each wall away that `keeps` holds without. */
  stripWalls(keeps: () => boolean): void;
  /** The tiers the board is stripped at in turn, on the way to `tier`. */
  tiers(tier: number): readonly number[];
}

/** The clues of the board `laid` makes: those its answer derives, and its
 * own. */
function laidClues(cx: DealContext, laid: Laid): Clues {
  const derived = cx.module.deriveClues(laid.answer(), cx.sp, {}, cx.given);
  return { ...derived, ...laid.own() };
}

/** The values the lowest tier reaches on the board `laid` makes, or `null`
 * where it finishes it. */
function leftOpen(cx: DealContext, laid: Laid): Int16Array | null {
  const { verdict, values } = solveBoard(cx.module, cx.board(laidClues(cx, laid)), 0);
  return verdict === "solved" ? null : values;
}

/** What a shape of paths reads of the board it is laid on. */
interface On {
  readonly cx: DealContext;
  readonly sample: PathsSample;
  readonly g: SquareEdges;
  /** The board's edge between two cells side by side. */
  edge(a: number, b: number): number;
}

/** The numbers `at` holds, one a cell, as the sample's kind of clue. */
function numberList({ cx, sample }: On, at: Int16Array) {
  const cells = cx.sp.cells.filter((c) => at[c] !== 0);
  const most = cells.reduce((m, c) => Math.max(m, at[c]), 0);
  const limit = cx.module.clueMax[sample.paths.number];
  if (limit !== undefined && cells.length > 0 && most > limit(cx.sp, 0, {}))
    throw new Error(`deal paths: a number ${most} past the kind's largest`);
  return {
    [sample.paths.number]: clueList(
      cells,
      cells.map((c) => at[c]),
      cx.sp.cells.length,
    ),
  };
}

/** The edges `values` leaves open that each of `paths` can be cut at into two
 * worth drawing. */
function cutsAt({ g, edge }: On, paths: readonly Path[], values: Int16Array) {
  const cuts: { path: number; at: number }[] = [];
  paths.forEach((path, k) => {
    for (let at = MIN_PATH_LENGTH; at <= path.length - MIN_PATH_LENGTH; at++) {
      if (values[edge(path[at - 1], path[at])] !== 0) continue;
      if (boring(g, path.slice(0, at)) || boring(g, path.slice(at))) continue;
      cuts.push({ path: k, at });
    }
  });
  return cuts;
}

/** Many paths filling the board, each pair of ends taking one number. */
function joinedPaths(on: On, start: readonly Path[]): Laid {
  const { cx, sample, g, edge } = on;
  let paths = [...start];
  const laid: Laid = {
    answer() {
      const values = new Int16Array(cx.sp.edges.length).fill(sample.rest);
      for (const path of paths)
        for (let k = 1; k < path.length; k++)
          values[edge(path[k - 1], path[k])] = sample.paths.value;
      return values;
    },
    // Numbered in reading order of the first cell of either end.
    own() {
      const ends = paths
        .map((p) => [p[0], p[p.length - 1]] as const)
        .sort((x, y) => Math.min(...x) - Math.min(...y));
      const at = new Int16Array(cx.sp.cells.length);
      ends.forEach(([s, t], k) => {
        at[s] = at[t] = k + 1;
      });
      return numberList(on, at);
    },
    mend() {
      // Each cut makes one path more, and no board holds more paths than it
      // has cells.
      const cut = retryLimit("fill: deal paths mend", g.cells);
      for (;;) {
        cut();
        const values = leftOpen(cx, laid);
        if (values === null) return true;
        const cuts = cutsAt(on, paths, values);
        if (cuts.length === 0) return false;
        const { path, at } = cuts[randomUpto(cx.rs, cuts.length)];
        const whole = paths[path];
        paths.splice(path, 1, whole.slice(0, at), whole.slice(at));
      }
    },
    // A join refused is not tried again: joins elsewhere seldom make it one
    // that is kept, and trying every refused join on every pass costs a solve
    // each.
    strip(keeps) {
      // By the edge between the two ends a join meets at.
      const refused = new Set<number>();
      // Each pass but the last joins two paths into one.
      const pass = retryLimit("fill: deal paths strip", g.cells);
      for (let again = true; again; ) {
        pass();
        again = false;
        const candidates = joins(g, paths);
        shuffle(candidates, cx.rs);
        for (const j of candidates) {
          const at = edgeBetween(g, j.u, j.v);
          if (refused.has(at)) continue;
          const was = paths;
          paths = withJoin(paths, j);
          if (!keeps()) {
            paths = was;
            refused.add(at);
            continue;
          }
          again = true;
          break;
        }
      }
    },
    stripWalls() {},
    tiers: (tier) => Array.from({ length: tier + 1 }, (_, t) => t),
  };
  return laid;
}

/** The positions along `line` with no number, beside an edge `values` leaves
 * open. */
function besideOpen(
  {
    line,
    marks,
    values,
  }: {
    readonly line: readonly number[];
    readonly marks: ReadonlySet<number>;
    readonly values: Int16Array;
  },
  edge: On["edge"],
): number[] {
  const open: number[] = [];
  for (let k = 1; k < line.length - 1; k++) {
    if (marks.has(k)) continue;
    if (
      values[edge(line[k - 1], line[k])] === 0 ||
      values[edge(line[k], line[k + 1])] === 0
    )
      open.push(k);
  }
  return open;
}

/** One path through every cell, numbered along from 1 at one end to the
 * highest at the other, with walls on some edges off it. */
function singlePath(on: On, line: readonly number[]): Laid {
  const { cx, sample, g, edge } = on;
  const rs: RandomState = cx.rs;
  const walled = sample.paths.single?.walls;
  const limit = cx.module.clueMax[sample.paths.number];
  const most = limit === undefined ? g.cells : limit(cx.sp, 0, {});
  /** The positions along the path that are numbered. */
  const marks = new Set([0, line.length - 1]);
  const taken = new Set<number>();
  for (let k = 1; k < line.length; k++) taken.add(edge(line[k - 1], line[k]));
  const walls: number[] = [];
  if (walled !== undefined) {
    const free = cx.sp.edges.filter((e) => !taken.has(e));
    shuffle(free, rs);
    walls.push(...free.slice(0, Math.floor(g.cells / walled.every)));
  }
  const up = new Set(walls);
  const laid: Laid = {
    answer() {
      const values = new Int16Array(cx.sp.edges.length).fill(sample.rest);
      for (const e of taken) values[e] = sample.paths.value;
      return values;
    },
    own() {
      const at = new Int16Array(cx.sp.cells.length);
      let n = 0;
      line.forEach((c, k) => {
        if (marks.has(k)) at[c] = ++n;
      });
      const out: Record<string, Clue> = numberList(on, at);
      if (walled !== undefined) {
        const list = [...up].sort((a, b) => a - b);
        out[walled.kind] = clueList(
          list,
          list.map(() => 1),
          cx.sp.edges.length,
        );
      }
      return out;
    },
    mend() {
      // Each pass numbers one more cell, and a board with every cell
      // numbered says all of the path.
      const mark = retryLimit("fill: deal path mend", g.cells);
      for (;;) {
        mark();
        const values = leftOpen(cx, laid);
        if (values === null) return true;
        if (marks.size >= most) return false;
        const open = besideOpen({ line, marks, values }, edge);
        // Only the edge between the two ends can be left open with nothing
        // beside it to number.
        if (open.length === 0) return false;
        marks.add(open[randomUpto(rs, open.length)]);
      }
    },
    // Taking a number away only loosens which pieces may meet, so one the
    // board needs it still needs after others go, and one pass finds them
    // all.
    strip(keeps) {
      const inner = [...marks].filter((k) => k !== 0 && k !== line.length - 1);
      shuffle(inner, rs);
      for (const k of inner) {
        marks.delete(k);
        if (!keeps()) marks.add(k);
      }
    },
    stripWalls(keeps) {
      for (const e of walls) {
        if (!up.delete(e)) continue;
        if (!keeps()) up.add(e);
      }
    },
    // A strip at each tier between costs far more than it finds: at Tricky a
    // strip at Normal first made a 6x6 board take a median 3.3 s against
    // 0.2 s, with as many numbers kept (2026-10-23).
    tiers: (tier) => (tier === 0 ? [0] : [0, tier]),
  };
  return laid;
}

/** Paths laid at random for `cx`'s board, or `null` where this draw left a
 * path too short to stand. */
export function layDraw(sample: PathsSample, cx: DealContext): Laid | null {
  const { sp } = cx;
  if (sp.cells.length !== sp.w * sp.h)
    throw new Error("deal sample paths: a board with holes");
  const g = squareEdges(sp.w, sp.h);
  const on: On = {
    cx,
    sample,
    g,
    edge: (a, b) => sp.edgeOf(a, b),
  };
  const { single } = sample.paths;
  if (single !== undefined && isUnder(cx.deal, cx.p, cx.variations, single.on))
    return singlePath(on, layLine(g, cx.rs));
  const paths = layPaths(g, cx.rs);
  return paths === null ? null : joinedPaths(on, paths);
}

/** A mended board stripped at the lowest tier, or `null` where this draw
 * made none. */
function mended(sample: PathsSample, cx: DealContext): Laid | null {
  const laid = layDraw(sample, cx);
  if (laid === null || !laid.mend())
    return drawRejected("fill: no paths the lowest tier finishes");
  return laid;
}

/**
 * A board at exactly the asked tier: mended, then stripped at each of the
 * shape's tiers in turn, so that each strip pushes the board past the last.
 */
export function dealPaths(
  cx: DealContext,
  sample: PathsSample,
): { desc: string; aux: string } {
  const { module, deal, p, sp, finishes, variations } = cx;
  const holds = rulesHeld(module, "fill: deal");
  const finishesAt = (laid: Laid, tier: number) => () =>
    finishes(laidClues(cx, laid), tier);
  const encoded = (laid: Laid) => ({
    desc: encodeDesc(module, deal, sp, laidClues(cx, laid)),
    aux: encodeAnswer(laid.answer()),
  });
  if (searches(module) && p.diff === module.tiers.length - 1) {
    const top = p.diff - 1;
    return encoded(
      dealUnreasonable<Laid>({
        label: `fill: ${module.tiers[p.diff]} deal (${p.w}x${p.h})`,
        draw() {
          const laid = mended(sample, cx);
          laid?.strip(finishesAt(laid, 0));
          return laid;
        },
        strip(laid, one) {
          laid.strip(one);
          laid.stripWalls(one);
        },
        deduced: (laid) => finishes(laidClues(cx, laid), top),
        answer: (laid, budget) =>
          searchAgainst(module, cx.board(laidClues(cx, laid)), laid.answer(), budget),
      }),
    );
  }
  const refusal = refusalOf(cx);
  const attempt = retryLimit("fill: deal");
  for (;;) {
    attempt();
    const laid = mended(sample, cx);
    if (laid === null) continue;
    for (const tier of laid.tiers(p.diff)) laid.strip(finishesAt(laid, tier));
    laid.stripWalls(finishesAt(laid, p.diff));
    const clues = laidClues(cx, laid);
    const answer = laid.answer();
    const refused = !holds(answer, sp, clues, variations)
      ? "fill: the paths break a rule"
      : module.dealKeeps?.(sp, { ...clues, ...cx.sizes }, p.diff) === false
        ? "fill: the deal's keep refuses the board"
        : refusal(clues, answer);
    if (refused !== null) {
      drawRejected(refused);
      continue;
    }
    return encoded(laid);
  }
}
