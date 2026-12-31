/**
 * A start for the planner `pushes` (`pushes.ts`), dealt by playing its pushes
 * backward (upstream sokoban.c's `sokoban_generate` and `new_game_desc`).
 *
 * The board starts as a ring of wall round untouched rock, the token on one
 * square of it. Each round finds every pull there is, a piece drawn one square
 * toward the token as the token steps back, which may invent a piece on a goal
 * out of rock; picks one whose two squares the token can reach, carving the
 * route there through as little rock as it can; and plays it. Rock no round
 * touched is wall. A level made by unplaying finished pushes can be finished,
 * but some are past the planner's search, and a level it cannot see through
 * from the start is one whose hint never helps, so the deal keeps the first
 * level the search finishes within its budget.
 *
 * The `randomUpto` draws, and the order of upstream's binary min-heap keyed on
 * how much rock a route carves, are upstream's. Upstream also has a variant
 * with a deep pit in a corner that pieces are pulled out of, and scores each
 * pull by the rock it spoils; `new_game_desc` asks for neither, so neither is
 * here.
 */

import { type RandomState, randomUpto } from "../random/index.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { finishesWithin, type PushesMove } from "./planners/pushes.ts";
import type { StartKind } from "./start.ts";

/** The start a deal unplays: the pushes of the planner's move `unplay` played
 * backward, kept where its search finishes the level within `budget`
 * positions. Each layer of `zero`, which the planner does not read, holds 0. */
export interface Unplay {
  readonly unplay: string;
  readonly budget: number;
  readonly zero: readonly string[];
}

/** What a square of a level being unplayed is: rock no round has touched yet,
 * open ground, or wall. */
const ROCK = 0;
const OPEN = 1;
const WALL = 2;

/** The four ways as (dx, dy), in upstream's order. */
const WAYS = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
] as const;

/** A level unplayed on a `w` by `h` board: its ground, the goals, the pieces
 * and the token's square. */
interface Level {
  readonly kind: Uint8Array;
  readonly goal: Uint8Array;
  readonly piece: Uint8Array;
  readonly token: number;
}

/** A binary min-heap of squares by their `dist`, sifted as upstream's is: the
 * order squares of equal distance leave it decides which route is carved. */
class Heap {
  private readonly cells: Int32Array;
  private size = 0;

  constructor(
    n: number,
    private readonly dist: Int32Array,
  ) {
    this.cells = new Int32Array(n);
  }

  get empty(): boolean {
    return this.size === 0;
  }

  private swap(i: number, j: number): void {
    const t = this.cells[i];
    this.cells[i] = this.cells[j];
    this.cells[j] = t;
  }

  private above(i: number, j: number): boolean {
    return this.dist[this.cells[i]] > this.dist[this.cells[j]];
  }

  push(c: number): void {
    let i = this.size;
    this.cells[this.size++] = c;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.above(parent, i)) break;
      this.swap(parent, i);
      i = parent;
    }
  }

  pop(): number {
    const top = this.cells[0];
    this.cells[0] = this.cells[--this.size];
    let i = 0;
    for (;;) {
      const [l, r] = [2 * i + 1, 2 * i + 2];
      if (l >= this.size) break;
      if (r >= this.size) {
        if (this.above(i, l)) this.swap(i, l);
        break;
      }
      if (!this.above(i, l) && !this.above(i, r)) break;
      const child = this.above(l, r) ? r : l;
      this.swap(i, child);
      i = child;
    }
    return top;
  }
}

/** A pull: the piece on `from`, or one invented out of rock, drawn onto
 * `to` by a token that stands there and steps on one square more. */
interface Pull {
  readonly from: number;
  readonly to: number;
}

/** A level being unplayed on a `w` by `h` board. */
class Unplaying {
  readonly kind: Uint8Array;
  readonly goal: Uint8Array;
  readonly piece: Uint8Array;
  token: number;
  /** How much rock the route from the token to each square carves, and the
   * square before it on that route; -1 where no route reaches. */
  private readonly dist: Int32Array;
  private readonly prev: Int32Array;
  private readonly heap: Heap;

  constructor(
    private readonly w: number,
    private readonly h: number,
    rng: RandomState,
  ) {
    const n = w * h;
    this.kind = new Uint8Array(n);
    this.goal = new Uint8Array(n);
    this.piece = new Uint8Array(n);
    this.dist = new Int32Array(n);
    this.prev = new Int32Array(n);
    this.heap = new Heap(n, this.dist);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        this.kind[y * w + x] =
          x === 0 || y === 0 || x === w - 1 || y === h - 1 ? WALL : ROCK;
    const i = randomUpto(rng, (w - 2) * (h - 2));
    this.token = (1 + Math.floor(i / (w - 2))) * w + 1 + (i % (w - 2));
    this.kind[this.token] = OPEN;
  }

  /** The token may stand on c, or carve it. */
  private passable(c: number): boolean {
    return this.kind[c] !== WALL && this.piece[c] === 0;
  }

  /** Every pull there is. */
  pulls(): Pull[] {
    const w = this.w;
    const h = this.h;
    const pulls: Pull[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (const [dx, dy] of WAYS) {
          const [bx, by] = [x + 2 * dx, y + 2 * dy];
          if (bx < 0 || bx >= w || by < 0 || by >= h) continue;
          const from = y * w + x;
          const to = from + dy * w + dx;
          if (this.piece[from] === 0 && this.kind[from] !== ROCK) continue;
          if (this.passable(to) && this.passable(by * w + bx)) pulls.push({ from, to });
        }
    return pulls;
  }

  /** Find the routes from the token that carve the least rock. */
  route(): void {
    const w = this.w;
    const h = this.h;
    const heap = this.heap;
    const { dist, prev } = this;
    dist.fill(-1);
    prev.fill(-1);
    dist[this.token] = 0;
    heap.push(this.token);
    while (!heap.empty) {
      const c = heap.pop();
      const [x, y] = [c % w, Math.floor(c / w)];
      for (const [dx, dy] of WAYS) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const next = ny * w + nx;
        if (!this.passable(next) || dist[next] !== -1) continue;
        dist[next] = dist[c] + (this.kind[next] === ROCK ? 1 : 0);
        prev[next] = c;
        heap.push(next);
      }
    }
  }

  /** Whether the token can reach pull `p`'s squares: a route through the
   * pull's own rock would carve the piece it invents, and where it does,
   * that rock is the step before the route's end. */
  reaches({ from, to }: Pull): boolean {
    return this.dist[to] >= 0 && this.prev[to] !== from;
  }

  /** Carve the route to pull `p` and play it. */
  play({ from, to }: Pull): void {
    const { kind, piece, prev } = this;
    for (let k = to; prev[k] >= 0; k = prev[k]) if (kind[k] === ROCK) kind[k] = OPEN;
    this.token = 2 * to - from;
    if (kind[this.token] === ROCK) kind[this.token] = OPEN;
    kind[to] = OPEN;
    piece[to] = 1;
    // A piece invented out of rock was on a goal.
    if (kind[from] === ROCK) this.goal[from] = 1;
    kind[from] = OPEN;
    piece[from] = 0;
  }
}

/** A level unplayed on a `w` by `h` board. */
function unplayLevel(w: number, h: number, rng: RandomState): Level {
  const n = w * h;
  const level = new Unplaying(w, h, rng);
  for (let round = 0; round <= n; round++) {
    const pulls = level.pulls();
    if (pulls.length === 0) break;
    level.route();
    const feasible = pulls.filter((p) => level.reaches(p));
    if (feasible.length === 0) break;
    level.play(feasible[randomUpto(rng, feasible.length)]);
  }
  const { kind, goal, piece, token } = level;
  for (let c = 0; c < n; c++) if (kind[c] === ROCK) kind[c] = WALL;
  return { kind, goal, piece, token };
}

/** The level as a position of the layers `how` reads, and each of `zero`. */
function positionOf<P extends Layers>(
  how: PushesMove,
  zero: readonly string[],
  { kind, goal, piece, token }: Level,
): P {
  const n = kind.length;
  const wall = how.ground.walls[0];
  const at = new Int32Array(n);
  at[token] = 1;
  const p: Record<string, Int32Array> = {
    [how.ground.layer]: Int32Array.from(kind, (k) => (k === WALL ? wall : 0)),
    [how.goals]: Int32Array.from(goal),
    [how.pieces]: Int32Array.from(piece),
    [how.token]: at,
  };
  for (const layer of zero) p[layer] = new Int32Array(n);
  return p as unknown as P;
}

/**
 * Levels a deal may unplay on a board of `area` squares: five times the mean
 * the search needs there, and eight at least. How often the search finishes a
 * level follows the area. Measured 2026-10-06 with Sokoban's search over 100
 * to 200 levels a size, it finished 74 in 100 at 16×20, 47 at 20×20, 31 at
 * 20×24, 14 at 24×25 and at 24×30, 9 at 30×30, 5 at 30×40 and 3 at 40×40,
 * and the levels to a finished one are within a fifth of `(area / 260)²` at
 * each. Eight levels at every size would deal a 30×30 unchecked one time in
 * two. A level the search gives up on costs 0.1 s at 16×20 and 0.6 s at
 * 30×40, so the mean deal there is 12 s and one that unplays every level it
 * may is a minute.
 */
export function unplayTries(area: number): number {
  return Math.max(8, Math.ceil(5 * (area / 260) ** 2));
}

/** The start `start` deals for the planner `how` on a `w` by `h` board: the
 * first level unplayed that the search finishes, or after
 * {@link unplayTries} levels the last, since it can still be finished and a
 * deal has to end. */
export function unplayed<P extends Layers>(
  start: Unplay,
  how: PushesMove,
  w: number,
  h: number,
  rng: RandomState,
): P {
  const limit = unplayTries(w * h);
  let p = positionOf<P>(how, start.zero, unplayLevel(w, h, rng));
  for (let tries = 1; tries < limit; tries++) {
    if (finishesWithin(how, w, h, p, start.budget)) break;
    p = positionOf<P>(how, start.zero, unplayLevel(w, h, rng));
  }
  return p;
}

export const unplayKind: StartKind<Unplay> = {
  deal(start, { module: { planner }, p, rng }) {
    if (planner === undefined || !("pushes" in planner))
      throw new Error("position: a start unplayed, and no planner pushes");
    return { position: unplayed(start, planner, p.w, p.h, rng) };
  },
  room: null,
  tiers: null,
  finish: null,
};
