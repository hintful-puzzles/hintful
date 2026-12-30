/**
 * The planner `tours`: a token that is sent one way of eight and goes on until
 * the rules stop it, collecting the cells of one value on its way (Inertia's
 * gems). The compiled move is the only copy of how it goes: the planner plays
 * it from every square the token can come to rest on and reads off where it
 * ends, which cells it collects and in what order, and whether it is lost.
 *
 * What it reads is a graph of two kinds of place. A token that rests on a
 * square may be sent any way, but one passing over a collectible cell does not
 * stop, so it cannot turn: the cell is one place for each way it is crossed,
 * and not the square it is. A tour is a walk that visits every such cell,
 * grown by splicing in a detour to one cell after another, then shortened
 * until it stops shrinking. It is not the shortest, which is a traveling
 * salesman's, and it comes home before it goes to a cell with no way back
 * (`endOnTheRest`), since the game ends on the last cell.
 *
 * The hint is the nearest cell the token can take without stranding the rest,
 * held as the goal of a leg of slides that reaches it: a plan recomputed after
 * each move must pick the same goal again, and the nearest is the one a step
 * toward it cannot lose. Solve is the whole tour.
 */

import { GAME_OVER } from "../../contract/hint-refusal.ts";
import type { Relation } from "../../contract/hint-words.ts";
import { judgeRivals } from "../../hint/rival-judging.ts";
import type { SearchOutcome, Unfinished } from "../../hint/search-outcome.ts";
import { searchRefusal, solveBySearch } from "../../hint/search-outcome.ts";
import { OCTANTS } from "../../input/octants.ts";
import { beamLength, keyOfWords, type Reached } from "../../solve/beam.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import { COMPASS } from "../planners.ts";
import { type Builder, parOf } from "./planner.ts";

/** The move `tours` plans, the game's one; its binders, the token's cell
 * (`from`) and the neighbor it is sent through (`to`); the once layer of the
 * token, and the layer whose cells of the value `collects` it gathers; the
 * dead-end claim, if any, whose witnesses are the cells a slide strands; and
 * how many moves the planner may play to find where the token can go. */
export interface ToursMove {
  readonly tours: string;
  readonly from: string;
  readonly to: string;
  readonly token: string;
  readonly layer: string;
  readonly collects: number;
  readonly strands?: string;
  readonly budget: number;
}

type Compass = (typeof COMPASS)[number];

/** What the planner says of a move of a leg, as the facts of the `tours`
 * planner (`planners.ts`) hold them. */
interface ToursFacts {
  readonly way: Compass;
  readonly grab: Compass;
  readonly grabs: boolean;
  readonly stranded: number;
  readonly sweeps: number;
  readonly left: number;
  readonly goal: number;
  readonly verdict: "unsettled" | "none" | "only";
  readonly relation: Relation | null;
}

/** A move from a square the token rests on, to the square it stops on. */
interface Edge<M> {
  readonly to: number;
  readonly move: M;
  /** The cells it collects, in the order it crosses them. */
  readonly gems: readonly number[];
  readonly dir: number;
}

/** A place: the token at rest on a square, or passing over a cell it
 * collects in one of eight ways. */
const AT_REST = 8;
const CONDITIONS = 9;

/** The directions' index by the step's `(dy + 1) * 3 + dx + 1`. */
const OCTANT_OF_STEP: readonly number[] = (() => {
  const table = new Array<number>(9).fill(-1);
  OCTANTS.forEach(({ x, y }, d) => {
    table[(y + 1) * 3 + (x + 1)] = d;
  });
  return table;
})();

/** The graph of what the token can do while some cells are yet to collect. */
class Places<M> {
  private readonly nodes: number[] = [];
  private readonly out: number[][] = [];
  private readonly into: number[][] = [];
  readonly gems: ReadonlySet<number>;

  constructor(
    rests: ReadonlyMap<number, readonly Edge<M>[]>,
    gems: ReadonlySet<number>,
    start: number,
  ) {
    this.gems = gems;
    const vertexOf = new Map<number, number>();
    const vertexFor = (node: number): number => {
      let v = vertexOf.get(node);
      if (v === undefined) {
        v = this.nodes.length;
        vertexOf.set(node, v);
        this.nodes.push(node);
        this.out.push([]);
        this.into.push([]);
      }
      return v;
    };
    const join = (a: number, b: number): void => {
      if (this.out[a].includes(b)) return;
      this.out[a].push(b);
      this.into[b].push(a);
    };
    vertexFor(start * CONDITIONS + AT_REST);
    // Breadth first; `nodes` is the queue, and only a place at rest has moves
    // of its own, a crossing place being carried on by the chain of the move
    // that made it.
    for (let v = 0; v < this.nodes.length; v++) {
      if (this.nodes[v] % CONDITIONS !== AT_REST) continue;
      const square = Math.floor(this.nodes[v] / CONDITIONS);
      for (const edge of rests.get(square) ?? []) {
        let at = v;
        for (const g of edge.gems) {
          if (!gems.has(g)) continue;
          const next = vertexFor(g * CONDITIONS + edge.dir);
          join(at, next);
          at = next;
        }
        join(at, vertexFor(edge.to * CONDITIONS + AT_REST));
      }
    }
  }

  get size(): number {
    return this.nodes.length;
  }

  squareOf(v: number): number {
    return Math.floor(this.nodes[v] / CONDITIONS);
  }

  isAtRest(v: number): boolean {
    return this.nodes[v] % CONDITIONS === AT_REST;
  }

  hasGem(v: number): boolean {
    return this.gems.has(this.squareOf(v));
  }

  /** The places the token goes on to from `v`. */
  next(v: number): readonly number[] {
    return this.out[v];
  }

  /** The places from `v` to where the token next rests, `v` left out: none
   * for a place at rest. */
  slideOut(v: number): number[] {
    const path: number[] = [];
    while (!this.isAtRest(v)) {
      [v] = this.out[v];
      path.push(v);
    }
    return path;
  }

  distancesFrom(seeds: Iterable<number>): Int32Array {
    return this.search(seeds, this.out);
  }

  distancesTo(seeds: Iterable<number>): Int32Array {
    return this.search(seeds, this.into);
  }

  private search(seeds: Iterable<number>, adjacent: number[][]): Int32Array {
    const dist = new Int32Array(this.size).fill(-1);
    const queue: number[] = [];
    for (const seed of seeds) {
      if (dist[seed] < 0) {
        dist[seed] = 0;
        queue.push(seed);
      }
    }
    for (let head = 0; head < queue.length; head++) {
      const v = queue[head];
      for (const w of adjacent[v]) {
        if (dist[w] < 0) {
          dist[w] = dist[v] + 1;
          queue.push(w);
        }
      }
    }
    return dist;
  }

  /** A shortest path from `from` to the places `distancesTo` was built for. */
  pathFrom(from: number, distancesTo: Int32Array): number[] {
    const path = [from];
    for (let v = from; distancesTo[v] > 0; ) {
      const next = this.out[v].find((w) => distancesTo[w] === distancesTo[v] - 1);
      if (next === undefined) throw new Error("tours: distances disagree");
      path.push(next);
      v = next;
    }
    return path;
  }

  /** A shortest path from the places `distancesFrom` was built for to `to`. */
  pathTo(to: number, distancesFrom: Int32Array): number[] {
    const path = [to];
    for (let v = to; distancesFrom[v] > 0; ) {
      const prev = this.into[v].find((w) => distancesFrom[w] === distancesFrom[v] - 1);
      if (prev === undefined) throw new Error("tours: distances disagree");
      path.push(prev);
      v = prev;
    }
    return path.reverse();
  }
}

/** Which uncollected cell a tour reaches for next: the one cheapest to go out
 * to and come back from, or the dearest, which lays down the far-flung ones
 * while the tour is short. Growing both and keeping the shorter beats either. */
const REACHES = ["nearest", "farthest"] as const;
type Reach = (typeof REACHES)[number];

/** A walk from place 0 passing over every cell of `gems`, one cell at a time:
 * the one a detour can reach and get back from most (or least) cheaply, its
 * detour spliced in where it costs the fewest moves. Null where some cell
 * cannot be worked in at all. */
function growTour<M>(g: Places<M>, reach: Reach): number[] | null {
  const uncollected = new Set(g.gems);
  let tour = [0];
  while (uncollected.size > 0) {
    const fromTour = g.distancesFrom(tour);
    const toTour = g.distancesTo(tour);
    let target = -1;
    let bestCost = reach === "nearest" ? Infinity : -Infinity;
    for (let v = 0; v < g.size; v++) {
      if (!uncollected.has(g.squareOf(v))) continue;
      if (fromTour[v] < 0 || toTour[v] < 0) continue;
      const cost = fromTour[v] + toTour[v];
      if (reach === "nearest" ? cost < bestCost : cost > bestCost) {
        bestCost = cost;
        target = v;
      }
    }
    if (target < 0) break;
    const grown = spliceDetour(g, tour, target);
    if (grown === null) break;
    tour = grown;
    for (const v of tour) uncollected.delete(g.squareOf(v));
  }
  return uncollected.size === 0 ? tour : endOnTheRest(g, tour, uncollected);
}

/** The tour with a last leg that does not come home, passing over every cell
 * still `uncollected`: the game ends on the last, so one with no way back may
 * be it. Null where no such leg is found. */
function endOnTheRest<M>(
  g: Places<M>,
  tour: number[],
  uncollected: Set<number>,
): number[] | null {
  const walk = [...tour];
  while (uncollected.size > 0) {
    const fromEnd = g.distancesFrom([walk[walk.length - 1]]);
    // The nearest of them the token can pass over and come to rest after: a
    // slide that takes the last cell and runs on to a loss is none.
    let target = -1;
    let rest: number[] = [];
    for (let v = 0; v < g.size; v++) {
      if (!uncollected.has(g.squareOf(v)) || fromEnd[v] < 0) continue;
      if (target >= 0 && fromEnd[v] >= fromEnd[target]) continue;
      target = v;
      rest = g.slideOut(v);
    }
    if (target < 0) return null;
    const leg = [...g.pathTo(target, fromEnd).slice(1), ...rest];
    walk.push(...leg);
    for (const v of leg) uncollected.delete(g.squareOf(v));
  }
  return walk;
}

/** The tour with a detour collecting `target` put in wherever it costs the
 * fewest extra moves: a step diverted through it, or a round trip out from
 * one place. Null where it cannot be worked in, there being no pair of
 * adjacent places of the tour that can both reach it and be reached. */
function spliceDetour<M>(
  g: Places<M>,
  tour: number[],
  target: number,
): number[] | null {
  const toTarget = g.distancesTo([target]);
  const fromTarget = g.distancesFrom([target]);
  let leave = -1;
  let rejoin = -1;
  let bestCost = Infinity;
  for (let i = 0; i < tour.length; i++) {
    const out = toTarget[tour[i]];
    if (out < 0) continue;
    const back = fromTarget[tour[i]];
    if (back >= 0 && out + back < bestCost) {
      bestCost = out + back;
      leave = i;
      rejoin = i;
    }
    const onwards = i + 1 < tour.length ? fromTarget[tour[i + 1]] : -1;
    if (onwards >= 0 && out + onwards - 1 < bestCost) {
      bestCost = out + onwards - 1;
      leave = i;
      rejoin = i + 1;
    }
  }
  if (leave < 0) return null;
  const detour = [
    ...g.pathFrom(tour[leave], toTarget),
    ...g.pathTo(tour[rejoin], fromTarget).slice(1),
  ];
  return [...tour.slice(0, leave), ...detour, ...tour.slice(rejoin + 1)];
}

/** The grown tour is wasteful: a detour spliced in for one cell may have been
 * made pointless by a later one that crosses it anyway. A place is pinned if
 * it makes the tour's only visit to some cell or ends it, and what lies
 * between two pinned places is replaced by the shortest way between them, the
 * sweep going both ways until the tour stops shrinking. */
function shortenTour<M>(g: Places<M>, tour: number[]): number[] {
  for (;;) {
    const before = tour.length;
    tour = shortenPass(g, tour, 1);
    tour = shortenPass(g, tour, -1);
    if (tour.length === before) return tour;
  }
}

function shortenPass<M>(g: Places<M>, tour: number[], step: 1 | -1): number[] {
  // How many times the tour visits each cell. The sweep spends a visit each
  // time it passes one collected elsewhere too, so the last it meets always
  // finds a count of one and pins its place: no cell can be lost.
  const visits = new Map<number, number>();
  for (const v of tour)
    if (g.hasGem(v)) visits.set(g.squareOf(v), (visits.get(g.squareOf(v)) ?? 0) + 1);
  let anchor = step > 0 ? 0 : tour.length - 1;
  for (let i = anchor; i >= 0 && i < tour.length; i += step) {
    const square = g.squareOf(tour[i]);
    const count = g.hasGem(tour[i]) ? visits.get(square) : undefined;
    if (count !== undefined && count > 1) {
      visits.set(square, count - 1);
      continue;
    }
    if (count === undefined && i !== tour.length - 1) continue;
    const from = Math.min(i, anchor);
    const to = Math.max(i, anchor);
    const distances = g.distancesTo([tour[to]]);
    const length = distances[tour[from]];
    if (length < 0 || length > to - from)
      throw new Error("tours: a tour's stretch has no shorter way");
    tour = [
      ...tour.slice(0, from),
      ...g.pathFrom(tour[from], distances),
      ...tour.slice(to + 1),
    ];
    for (let k = from + 1; k < from + length; k++)
      if (g.hasGem(tour[k]))
        visits.set(g.squareOf(tour[k]), (visits.get(g.squareOf(tour[k])) ?? 0) + 1);
    if (step > 0) i = from + length;
    anchor = i;
  }
  return tour;
}

/** What the planner works from: the move it plans, the board's width, the
 * board and its compiled rules, and every move from each square the token
 * can come to rest on, or null past the budget. */
interface Touring<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
> {
  readonly how: ToursMove;
  readonly w: number;
  readonly base: P;
  readonly rules: PositionRules<P, M, D>;
  readonly rests: Map<number, Edge<M>[]> | null;
}

const cellOf = <M>(m: M, name: string): number =>
  (m as unknown as Readonly<Record<string, number>>)[name];

const tokenAt = (how: ToursMove, p: Layers): number =>
  p[how.token].findIndex((v) => v !== 0);

const gemsOf = (how: ToursMove, p: Layers): number[] =>
  Array.from(p[how.layer].keys()).filter((c) => p[how.layer][c] === how.collects);

/** The octant the move `m` slides the token in. */
function octantOfMove<M>(how: ToursMove, w: number, m: M): number {
  const [a, b] = [cellOf(m, how.from), cellOf(m, how.to)];
  return OCTANT_OF_STEP[
    (Math.sign(Math.floor(b / w) - Math.floor(a / w)) + 1) * 3 +
      Math.sign((b % w) - (a % w)) +
      1
  ];
}

/** `p` with the token on `square`. */
function placed<P extends Layers>(how: ToursMove, p: P, square: number): P {
  if (tokenAt(how, p) === square) return p;
  const token = new Int32Array(p[how.token].length);
  token[square] = 1;
  return { ...p, [how.token]: token };
}

/** Every move from each square the token can come to rest on, played on the
 * board as it stands, or null past the budget; and how many moves it played
 * to find out. */
function restsOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  how: ToursMove,
  w: number,
  base: P,
  rules: PositionRules<P, M, D>,
): { readonly rests: Map<number, Edge<M>[]> | null; readonly played: number } {
  let played = 0;
  const out = new Map<number, Edge<M>[]>();
  const queue = [tokenAt(how, base)];
  const seen = new Set(queue);
  for (let at = 0; at < queue.length; at++) {
    const from = queue[at];
    const edges: Edge<M>[] = [];
    const here = placed(how, base, from);
    for (const move of rules.moves(here)) {
      if (move.move !== how.tours) continue;
      if (++played > how.budget) return { rests: null, played };
      const after = rules.play(here, move);
      if (rules.lost(after)) continue;
      const to = tokenAt(how, after);
      if (to === from) continue;
      // How far a square is along the slide, the larger of its two offsets.
      const along = (c: number): number =>
        Math.max(
          Math.abs((c % w) - (from % w)),
          Math.abs(Math.floor(c / w) - Math.floor(from / w)),
        );
      const crossed = gemsOf(how, here)
        .filter((c) => after[how.layer][c] !== how.collects)
        .sort((a, b) => along(a) - along(b));
      edges.push({ to, move, gems: crossed, dir: octantOfMove(how, w, move) });
      if (!seen.has(to)) {
        seen.add(to);
        queue.push(to);
      }
    }
    out.set(from, edges);
  }
  return { rests: out, played };
}

/** The slides a walk through `places` from its first place makes: one at
 * each place it rests on. */
function slidesOf<M>(
  rests: Map<number, Edge<M>[]> | null,
  places: Places<M>,
  walk: readonly number[],
  start: number,
): M[] {
  const moves: M[] = [];
  let at = start;
  for (const v of walk.slice(1)) {
    if (!places.isAtRest(v)) continue;
    const to = places.squareOf(v);
    const edge = (rests?.get(at) ?? []).find((e) => e.to === to);
    if (edge === undefined) throw new Error("tours: a tour step is no move");
    moves.push(edge.move);
    at = to;
  }
  return moves;
}

/** The moves of each tour that collects every cell of `gems`, from where the
 * token rests on `start`, one grown for each way of reaching and the
 * shorter first; none where none is found. A heuristic's: where it finds
 * none, one may still be. */
function routes<M>(
  rests: Map<number, Edge<M>[]> | null,
  gems: ReadonlySet<number>,
  start: number,
): M[][] {
  if (rests === null) return [];
  if (gems.size === 0) return [[]];
  const places = new Places(rests, gems, start);
  const found: M[][] = [];
  for (const reach of REACHES) {
    const grown = growTour(places, reach);
    if (grown === null) continue;
    const tour = shortenTour(places, grown);
    const collected = new Set(tour.map((v) => places.squareOf(v)));
    for (const g of gems)
      if (!collected.has(g)) throw new Error("tours: the tour lost a cell");
    found.push(slidesOf(rests, places, tour, start));
  }
  return found.sort((a, b) => a.length - b.length);
}

/** The fewest slides that collect every cell of `gems`, by a breadth-first
 * search of the places the token can be with the cells collected so far;
 * `"none"` where there is no such tour, `"over"` where the search spent its
 * budget in states first, or where the cells are too many to count. */
function exhaustive<M>(
  how: ToursMove,
  rests: Map<number, Edge<M>[]> | null,
  gems: ReadonlySet<number>,
  start: number,
): M[] | "none" | "over" {
  if (rests === null) return "over";
  const cells = [...gems].sort((a, b) => a - b);
  if (cells.length > 30) return "over";
  const bits = new Map(cells.map((c, i) => [c, 2 ** i]));
  const radix = 2 ** cells.length;
  const places = new Places(rests, gems, start);
  const bitOf = (v: number): number => bits.get(places.squareOf(v)) ?? 0;
  const at: number[] = [0];
  const had: number[] = [bitOf(0)];
  const from: number[] = [-1];
  const seen = new Set<number>([0 * radix + had[0]]);
  for (let i = 0; i < at.length; i++) {
    if (at.length > how.budget) return "over";
    if (had[i] === radix - 1) {
      const walk: number[] = [];
      for (let k = i; k >= 0; k = from[k]) walk.push(at[k]);
      walk.reverse();
      // The game ends on the last cell, at the rest the slide comes to.
      walk.push(...places.slideOut(walk[walk.length - 1]));
      return slidesOf(rests, places, walk, start);
    }
    for (const v of places.next(at[i])) {
      const mask = had[i] | bitOf(v);
      const key = v * radix + mask;
      if (seen.has(key)) continue;
      seen.add(key);
      at.push(v);
      had.push(mask);
      from.push(i);
    }
  }
  return "none";
}

/** The boards kept at each slide in the search for a par. */
const BEAM = 200;

/** Where the token rests, and the cells it has yet to collect as a bit set. */
interface Partway {
  readonly at: number;
  readonly left: Int32Array;
  readonly count: number;
}

/** How many slides a good tour of `gems` has. The one Solve makes is 20 to 40%
 * longer (2026-12-30). */
function tourLength<M>(
  rests: Map<number, Edge<M>[]> | null,
  gems: readonly number[],
  start: number,
): number | null {
  if (rests === null) return null;
  const bitOf = new Map(gems.map((c, i) => [c, i]));
  const left = new Int32Array(Math.ceil(gems.length / 32));
  gems.forEach((_, i) => {
    left[i >> 5] |= 1 << (i & 31);
  });
  const next = (s: Partway): Reached<Partway>[] =>
    (rests.get(s.at) ?? []).map(({ to, gems: crossed }) => {
      const after = s.left.slice();
      let { count } = s;
      for (const g of crossed) {
        const i = bitOf.get(g) as number;
        const bit = 1 << (i & 31);
        if ((after[i >> 5] & bit) === 0) continue;
        after[i >> 5] ^= bit;
        count--;
      }
      return {
        key: keyOfWords([to, ...after]),
        left: count,
        board: () => ({ at: to, left: after, count }),
      };
    });
  return beamLength<Partway>({
    start: {
      board: { at: start, left, count: gems.length },
      key: keyOfWords([start, ...left]),
    },
    next,
    width: BEAM,
    most: rests.size * gems.length,
  });
}

/** The tours from `start`, the heuristic's, else the one the search finds;
 * or that there is none, or that the budget was spent finding out. */
function toursOf<M>(
  how: ToursMove,
  rests: Map<number, Edge<M>[]> | null,
  gems: ReadonlySet<number>,
  start: number,
): { readonly kind: "found"; readonly tours: M[][] } | Unfinished {
  const grown = routes(rests, gems, start);
  if (grown.length > 0) return { kind: "found", tours: grown };
  const searched = exhaustive(how, rests, gems, start);
  if (searched === "over") return { kind: "out-of-reach" };
  return searched === "none" ? { kind: "lost" } : { kind: "found", tours: [searched] };
}

/** The slides to a first collecting one, shortest first, of the walks that
 * go over squares only: past a collecting slide the board is another. */
function* collectingLegs<M>(
  rests: Map<number, Edge<M>[]> | null,
  start: number,
): Generator<Edge<M>[]> {
  if (rests === null) return;
  const seen = new Set([start]);
  let frontier: { at: number; path: Edge<M>[] }[] = [{ at: start, path: [] }];
  while (frontier.length > 0) {
    const next: typeof frontier = [];
    for (const { at, path } of frontier)
      for (const edge of rests.get(at) ?? []) {
        // Past a collecting slide the board is another.
        if (edge.gems.length > 0) yield [...path, edge];
        else if (!seen.has(edge.to)) {
          seen.add(edge.to);
          next.push({ at: edge.to, path: [...path, edge] });
        }
      }
    frontier = next;
  }
}

/** How many unsafe legs to reject before falling back to the tour's own
 * first leg. Generous: the nearest cell is almost always safe. */
const MAX_UNSAFE_LEGS = 16;

/** The nearest leg to a collecting slide after which a tour of the cells
 * left is found, else the first leg of `tour`, which collects every cell
 * and so is safe. */
function safeLeg<M>(
  rests: Map<number, Edge<M>[]>,
  gems: ReadonlySet<number>,
  start: number,
  tour: readonly M[],
): Edge<M>[] {
  let rejected = 0;
  for (const edges of collectingLegs(rests, start)) {
    const left = new Set(gems);
    for (const g of edges[edges.length - 1].gems) left.delete(g);
    if (
      left.size === 0 ||
      routes(rests, left, edges[edges.length - 1].to)[0] !== undefined
    )
      return edges;
    if (++rejected >= MAX_UNSAFE_LEGS) break;
  }
  const edges: Edge<M>[] = [];
  let at = start;
  for (const move of tour) {
    const edge = (rests.get(at) ?? []).find((e) => e.move === move);
    if (edge === undefined) throw new Error("tours: a tour step is no move");
    edges.push(edge);
    at = edge.to;
    if (edge.gems.length > 0) break;
  }
  return edges;
}

/** The rival of `m` on `p` that collects `goal` without running the token
 * onto a loss, where `m` itself collects nothing and the rivals are not all
 * settled. */
function grabOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(t: Touring<P, M, D>, p: P, others: readonly M[], goal: number): M | null {
  const { how, rules } = t;
  for (const r of others) {
    const there = rules.play(p, r);
    if (rules.lost(there)) continue;
    if (p[how.layer][goal] === how.collects && there[how.layer][goal] !== how.collects)
      return r;
  }
  return null;
}

/** What is said of `m` played on `p`, a move of a leg going for `goal`
 * with `left` moves to make, counting this one. */
function factsOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(t: Touring<P, M, D>, p: P, m: M, goal: number, left: number): ToursFacts {
  const { how, rules } = t;
  const compass = (x: M): Compass => COMPASS[octantOfMove(how, t.w, x)];
  const after = rules.play(p, m);
  const sweeps = gemsOf(how, p).filter(
    (c) => after[how.layer][c] !== how.collects,
  ).length;
  const others = rules
    .moves(p)
    .filter((r) => r.move === how.tours && cellOf(r, how.to) !== cellOf(m, how.to));
  // Every rival that runs the token onto a loss is settled by that; nothing
  // else here settles one.
  const { claim } = judgeRivals(others, 0, (r) =>
    rules.lost(rules.play(p, r)) ? "lost" : "unknown",
  );
  const grab =
    sweeps === 0 && claim.kind !== "none" && claim.kind !== "only"
      ? grabOf(t, p, others, goal)
      : null;
  return {
    way: compass(m),
    grab: grab === null ? compass(m) : compass(grab),
    grabs: grab !== null,
    stranded:
      grab === null || how.strands === undefined
        ? 0
        : rules.witnesses(how.strands as D, rules.play(p, grab)).length,
    sweeps,
    left,
    goal,
    verdict:
      claim.kind === "none" ? "none" : claim.kind === "only" ? "only" : "unsettled",
    relation: claim.kind === "none" || claim.kind === "only" ? claim.relation : null,
  };
}

/** The leg to play next, and what is said of each of its moves. */
function legOf<P extends Layers, M extends { readonly move: string }, D extends string>(
  t: Touring<P, M, D>,
):
  | SearchOutcome<M>
  | {
      readonly kind: "leg";
      readonly line: readonly M[];
      readonly facts: ToursFacts[];
    } {
  const { how, base, rules, rests } = t;
  if (rests === null) return { kind: "out-of-reach" };
  const gems = new Set(gemsOf(how, base));
  if (gems.size === 0) return { kind: "found", line: [] };
  const start = tokenAt(how, base);
  const witnessed = toursOf(how, rests, gems, start);
  if (witnessed.kind !== "found") return witnessed;
  const chosen = safeLeg(rests, gems, start, witnessed.tours[0]);
  const goal = chosen[chosen.length - 1].gems.at(-1) as number;
  const facts: ToursFacts[] = [];
  let p = base;
  chosen.forEach((edge, i) => {
    facts.push(factsOf(t, p, edge.move, goal, chosen.length - i));
    p = rules.play(p, edge.move);
  });
  return { kind: "leg", line: chosen.map((e) => e.move), facts };
}

/** The planner of the tours `how` names, on the board `base`, whose
 * compiled rules are `rules`. */
export function tourer<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(how: ToursMove, sp: GridSpace, base: P, rules: PositionRules<P, M, D>) {
  const { rests, played } = restsOf(how, sp.w, base, rules);
  const t: Touring<P, M, D> = { how, w: sp.w, base, rules, rests };
  return {
    /** The line from the board, or a proof that no tour is found, or neither
     * past the budget. */
    find: (): SearchOutcome<M> => {
      if (rests === null) return { kind: "out-of-reach" };
      const found = toursOf(how, rests, new Set(gemsOf(how, base)), tokenAt(how, base));
      return found.kind === "found" ? { kind: "found", line: found.tours[0] } : found;
    },
    leg: () => legOf(t),
    /** How many slides to aim at. */
    length: () => tourLength(rests, gemsOf(how, base), tokenAt(how, base)),
    /** How many moves it played to find where the token can come to rest. */
    get plays() {
      return played;
    },
  };
}

/** The hint is the leg to the nearest cell the tour can collect; Solve is the
 * whole tour. */
export const toursPlanner: Builder<ToursMove> = (cx, how) => {
  const on = (s: Parameters<typeof cx.rulesOf>[0]) =>
    tourer(how, cx.spaceOf(s), s.position, cx.rulesOf(s));
  return {
    aims(s) {
      const tours = on(s);
      const [found, own] = [tours.length(), tours.find()];
      const line = own.kind === "found" ? own.line.length : Infinity;
      return parOf(Math.min(found ?? Infinity, line));
    },
    plan(s) {
      if (cx.rulesOf(s).lost(s.position)) return { ok: false, error: GAME_OVER };
      const found = on(s).leg();
      if (found.kind === "leg")
        return found.line.map((move, i) => ({ move, facts: found.facts[i] }));
      if (found.kind !== "found") return searchRefusal(found);
      // A finished board, which the midend answers before asking.
      return [];
    },
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => on(from).find(),
        (from, line) => (from === s ? { line } : { line, restart: true }),
      ),
  };
};
