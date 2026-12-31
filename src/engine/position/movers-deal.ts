/**
 * The start of a board of movers (`movers.ts`): walls laid and movers put down
 * at random, and the goal picked from the squares the marked mover comes to
 * rest on in as many slides as asked for and no fewer, found by one search for
 * all of them.
 *
 * A goal is taken only where a player can work back from it: the marked mover
 * cannot come there with the others standing still, there is one way there but
 * for the order of its slides, and no mover walks far to one purpose. That the
 * others' help forms a tree on nearly every board is measured by Hula, Adamczyk
 * and Janota ("Fast Heuristic for Ricochet Robots", ICAART 2023).
 */

import { shuffle } from "../board/shuffle.ts";
import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import type { RandomState } from "../random/index.ts";
import { randomUpto } from "../random/index.ts";
import {
  byWalks,
  type Floor,
  openFloor,
  putWall,
  type Slide,
  slideTo,
  WAYS,
  walksOf,
  wallsOf,
} from "./movers.ts";
import { everyLine, slidesToEach } from "./movers-search.ts";
import { boundsOf, type StartKind } from "./start.ts";

/** What a deal of movers asks for. */
export interface MoversAsked {
  readonly w: number;
  readonly h: number;
  readonly movers: number;
  /** The fewest slides that bring the marked mover to the goal. */
  readonly slides: number;
  /** How many right-angled pairs of walls are laid, where they fit. */
  readonly corners: number;
  /** The most slides a mover makes to one purpose. */
  readonly walk: number;
}

export interface DealtMovers {
  readonly floor: Floor;
  readonly at: readonly number[];
  readonly goal: number;
}

/** More lines than this of one board are not one way in several orders. */
const MOST_LINES = 200;

/** A floor of `corners` right-angled pairs of walls, no two touching, and a
 * stub of wall out from each side of the board, as the board game's boards
 * have them. */
function laidWalls(
  { w, h, corners }: Pick<MoversAsked, "w" | "h" | "corners">,
  rng: RandomState,
): Floor {
  const floor = openFloor(w, h);
  const near = new Uint8Array(w * h);
  // Squares off the edge in a random order, to as many as a corner fits on.
  const inner = Array.from(near.keys()).filter((c) => {
    const [x, y] = [c % w, Math.floor(c / w)];
    return x > 0 && y > 0 && x < w - 1 && y < h - 1;
  });
  shuffle(inner, rng);
  let left = corners;
  for (const c of inner) {
    if (left === 0) break;
    if (near[c]) continue;
    const way = randomUpto(rng, WAYS.length);
    putWall(floor, c, way);
    putWall(floor, c, (way + 1) % WAYS.length);
    for (const dy of [-w, 0, w]) for (const dx of [-1, 0, 1]) near[c + dy + dx] = 1;
    left--;
  }
  // A stub is off a corner by a square, so that a mover can rest on each side.
  const along = (n: number): number => 1 + randomUpto(rng, n - 3);
  putWall(floor, along(w), 1);
  putWall(floor, (h - 1) * w + along(w), 1);
  putWall(floor, along(h) * w, 2);
  putWall(floor, along(h) * w + w - 1, 2);
  return floor;
}

/** Whether the marked mover comes to rest on `goal` with the others standing
 * still. */
function comesAlone(floor: Floor, at: readonly number[], goal: number): boolean {
  const others = at.slice(1);
  const seen = new Set([at[0]]);
  for (const c of seen)
    for (let way = 0; way < WAYS.length; way++)
      seen.add(slideTo(floor, others, c, way));
  return seen.has(goal);
}

/** `line`'s slides in one order, so that two lines of the same slides are
 * equal. */
const inAnyOrder = (line: readonly Slide[]): string =>
  line
    .map((s) => `${s.mover}:${s.from}-${s.to}`)
    .sort()
    .join();

/** Whether the ways to `goal` are one but for the order of its slides, its
 * walks no longer than asked. */
function canBeWorkedBack(
  floor: Floor,
  at: readonly number[],
  goal: number,
  { slides, walk }: Pick<MoversAsked, "slides" | "walk">,
): boolean {
  if (comesAlone(floor, at, goal)) return false;
  const lines = everyLine(floor, at, goal, slides, MOST_LINES);
  if (lines.length >= MOST_LINES || new Set(lines.map(inAnyOrder)).size !== 1)
    return false;
  const told = byWalks(floor, at, lines[0]);
  return walksOf(floor, told).every((leg) => leg.slides.length <= walk);
}

/** A board of movers dealt as `asked`. */
export function dealtMovers(asked: MoversAsked, rng: RandomState): DealtMovers {
  const { w, h, movers, slides } = asked;
  const squares = Array.from({ length: w * h }, (_, c) => c);
  const attempt = retryLimit("position: movers as far from their goal as asked");
  for (;;) {
    attempt();
    const floor = laidWalls(asked, rng);
    shuffle(squares, rng);
    const at = squares.slice(0, movers);
    const goals: number[] = [];
    slidesToEach(floor, at, slides).forEach((far, c) => {
      if (far === slides) goals.push(c);
    });
    shuffle(goals, rng);
    for (const goal of goals) {
      if (canBeWorkedBack(floor, at, goal, asked)) return { floor, at, goal };
      drawRejected("position: movers whose goal cannot be worked back from");
    }
    drawRejected("position: movers with no goal as far as asked");
  }
}

/** The start a deal puts movers down for: their layers; the number setting that
 * says how many slides the goal takes; how many squares there are to a corner
 * of wall; and the most slides a mover makes to one purpose. */
export interface Movers {
  readonly movers: string;
  readonly walls: string;
  readonly goal: string;
  readonly slides: string;
  readonly corner: number;
  readonly walk: number;
}

export const moversKind: StartKind<Movers> = {
  deal(start, d) {
    const { module, p, rng } = d;
    const { w, h } = p;
    const slides = settingOf(module.play, p, start.slides);
    const [, movers] = boundsOf(d, start.movers, "dealt as movers");
    const corners = Math.round((w * h) / start.corner);
    const asked = { w, h, movers, slides, corners, walk: start.walk };
    const { floor, at, goal } = dealtMovers(asked, rng);
    const on = (cells: readonly number[]): Int32Array => {
      const layer = new Int32Array(w * h);
      for (const [i, c] of cells.entries()) layer[c] = i + 1;
      return layer;
    };
    return {
      position: {
        [start.movers]: on(at),
        [start.walls]: wallsOf(floor),
        [start.goal]: on([goal]),
      },
    };
  },
  room: null,
  tiers: null,
  finish: null,
};
