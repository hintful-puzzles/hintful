/**
 * The planner `pushes`: a token that walks the board and pushes pieces one
 * square at a time onto goals (Sokoban's man and barrels). Its search is a
 * best-first search over pushes, run from both ends.
 *
 * A position is the pieces and the pits they have filled, and the region the
 * token can walk to, so every walk within a region is one position and the
 * search moves from push to push. One side searches forward from the board,
 * pushing; the other searches back from the finished board, pulling. Each
 * expands the position whose pieces lie fewest pushes from where that side is
 * going, and the line is found where the two meet. Each side alone leaves
 * openings unsolved that the two solve together.
 *
 * What made the search reach the larger boards is how it ranks two positions
 * the estimate cannot tell apart. Both sides come within a few pushes of
 * done quickly and stall there: a piece that went home early stands in the
 * way of the last ones, so the estimate has to rise before it can fall, and
 * with sixty pieces nearly every push raises it by one. The pushes that
 * matter are beside the pieces and goals still out of place, so a push ranks
 * behind the others by its distance from the nearest of those (`farFrom`).
 *
 * Both sides leave out only positions that are lost for good, and pushes
 * that some line can do without (`searchPushes`), so a side that runs out of
 * positions has proved the board lost. The ranking only orders them.
 *
 * The search keeps its own bit arrays and makes its own pushes: the compiled
 * `push` moves of a position cost 15 to 25 times as much, and playing one with
 * the dead-end witnesses 4 to 6 times (`pieces-and-a-mover-games-from-their-
 * descriptions` design § "Read in 3.4"). `agrees` holds the two to one board
 * at every hint, and `pushes.test.ts` on dealt boards. What was measured of
 * the search, and what was tried and dropped, is the archived
 * `strengthen-the-sokoban-solver`'s design.
 *
 * The hint offers one push of a line the search found, or one piece's run of
 * pushes onto a goal, and says what it settled of the piece's other pushes
 * (`hints-search.md` § "Judge the rivals of a searched move").
 *
 * **What keeps the plans from cycling.** The search is best-first, not
 * shortest, so the line found after a push need not be the rest of the line
 * found before it, and following first pushes alone has cycled twice: a piece
 * pushed up and then back down for ever, and one pushed right and then back
 * left (the archived `judge-rivals-for-search-hints` design D3 and
 * `teach-sokoban-push-order` design D1). Two rules answer them. The offered
 * push is one after which the search's line is shorter than the plan's, where
 * any push is: the plan's length is then a potential the hinted push lowers.
 * And a line found after a push that comes straight back through this
 * position hands this position its remainder (`planAt`), which is what the
 * second cycle was. Where no push is found to lower the plan's length within
 * the allowance, the plan's own first push is offered, and nothing proves the
 * walk from there: it has been measured, not shown.
 */

import type { Relation } from "../../contract/hint-words.ts";
import { need } from "../../contract/need.ts";
import {
  type Allowance,
  judgeRivals,
  type SaidOfRivals,
  saidOf,
  type Verdict,
} from "../../hint/rival-judging.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { binderOf, type NamedMove, namedMove } from "../named-move.ts";
import type { Layers, PositionRules } from "../position-runtime.ts";
import {
  type SearchOutcome,
  searchRefusal,
  searchVerdict,
  solveBySearch,
  type Unfinished,
} from "../search/search-outcome.ts";
import type { Builder } from "./planner.ts";

/** The move `pushes` plans: its binders, the square the token pushes from
 * (`from`), the piece's (`piece`) and the one it is pushed onto (`to`); the
 * token's once layer; the layers of the pieces and of their goals; the ground
 * layer, with its values no piece enters (`walls`), that a piece fills and
 * leaves as floor (`fills`), and that take a piece for good (`sinks`); the
 * positions a search for a line may generate; and the rivals' allowance, all
 * of a request's judging, and proof, one rival's where the step is to say
 * what it found. */
export interface PushesMove {
  readonly pushes: string;
  readonly from: string;
  readonly piece: string;
  readonly to: string;
  readonly token: string;
  readonly pieces: string;
  readonly goals: string;
  readonly ground: {
    readonly layer: string;
    readonly walls: readonly number[];
    readonly fills: readonly number[];
    readonly sinks: readonly number[];
  };
  readonly budget: number;
  readonly rivals: { readonly allowance: number; readonly proof: number };
}

/** The four ways a piece is pushed, as (dx, dy): left, up, right, down. */
const DIRS = [
  { dx: -1, dy: 0 },
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
] as const;

const WAYS = ["left", "up", "right", "down"] as const;
type Way = (typeof WAYS)[number];

/** Why a piece can never reach a goal: wedged in a corner, on a square no
 * push leads a goal from, or jammed against walls and pieces so that it can
 * never move again. */
type Stuck = "corner" | "dead" | "frozen";

/** What the planner says of a push, as the facts of the `pushes` planner
 * (`planners.ts`) hold them. */
interface PushesFacts {
  readonly way: Way;
  readonly trap: boolean;
  readonly why: Stuck;
  readonly own: boolean;
  readonly victim: readonly number[];
  readonly rival: readonly number[];
  readonly verdict: SaidOfRivals<unknown>["verdict"];
  readonly lost: readonly number[];
  readonly shuts: readonly number[];
  readonly blocked: readonly number[];
  readonly lands: boolean;
  readonly frees: boolean;
  readonly run: "none" | "first" | "next" | "last";
  readonly continues: boolean;
  readonly relation: Relation | null;
}

/** A push: the piece's cell, and the way as an index into {@link DIRS}. */
interface Push {
  readonly barrel: number;
  readonly dir: number;
}

const FLOOR = 0;
const WALLED = 1;
const PIT_CELL = 2;
const DEEP_CELL = 3;

/** A position the search holds: the pieces and the terrain, which a pit
 * filled by a piece changes, and where the token stands. */
interface Position {
  readonly barrels: Uint8Array;
  readonly terrain: Uint8Array;
  readonly player: number;
}

/** The board's fixed facts and the walking the search does on it. */
class PushBoard {
  readonly w: number;
  readonly n: number;
  readonly target: Uint8Array;
  private readonly wall: Uint8Array;
  /** Pushes from each square to the nearest goal, for a piece alone on the
   * board; -1 where none can be reached. */
  readonly dist: Int32Array;
  /** Whether every piece is needed on a goal and the terrain never changes:
   * no pits, and no more pieces than goals. Only then is a piece stuck off a
   * goal a lost game. */
  readonly tight: boolean;
  /** Whether the finished board is known: {@link tight}, with as many pieces
   * as goals, so the search can also run back from it. */
  readonly exact: boolean;
  /** Each square's neighbor in each of {@link DIRS}, -1 off the board. */
  private readonly nbr: Int32Array;
  private readonly seen: Int32Array;
  private stamp = 0;
  private readonly queue: Int32Array;
  private readonly toTargets: Int32Array[];

  constructor(
    private readonly how: PushesMove,
    w: number,
    h: number,
    p: Layers,
  ) {
    this.w = w;
    this.n = w * h;
    this.nbr = new Int32Array(this.n * 4).fill(-1);
    for (let c = 0; c < this.n; c++) {
      const x = c % w;
      const y = (c - x) / w;
      DIRS.forEach(({ dx, dy }, d) => {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) this.nbr[c * 4 + d] = ny * w + nx;
      });
    }
    const { ground } = how;
    const terrain = this.terrainOf(p);
    this.target = Uint8Array.from(p[how.goals], (v) => (v !== 0 ? 1 : 0));
    this.wall = Uint8Array.from(terrain, (t) => (t === WALLED ? 1 : 0));
    let barrels = 0;
    let targets = 0;
    let pits = false;
    for (let c = 0; c < this.n; c++) {
      if (p[how.pieces][c] !== 0) barrels++;
      if (this.target[c]) targets++;
      const g = p[ground.layer][c];
      if (ground.fills.includes(g) || ground.sinks.includes(g)) pits = true;
    }
    this.tight = !pits && barrels <= targets;
    this.exact = !pits && barrels === targets;
    this.seen = new Int32Array(this.n);
    this.queue = new Int32Array(this.n);
    const maps: Int32Array[] = [];
    this.target.forEach((t, c) => {
      if (t && !this.wall[c]) maps.push(this.pushDistances(c, "to"));
    });
    this.dist = new Int32Array(this.n).fill(-1);
    for (const m of maps) {
      m.forEach((d, c) => {
        if (d >= 0 && (this.dist[c] < 0 || d < this.dist[c])) this.dist[c] = d;
      });
    }
    this.toTargets = maps;
  }

  /** The search's terrain of each cell of `p`. */
  private terrainOf(p: Layers): Uint8Array {
    const { layer, walls, fills, sinks } = this.how.ground;
    return Uint8Array.from(p[layer], (g) =>
      walls.includes(g)
        ? WALLED
        : fills.includes(g)
          ? PIT_CELL
          : sinks.includes(g)
            ? DEEP_CELL
            : FLOOR,
    );
  }

  /** The square one step from `c` in direction `d`, or -1 off the board. */
  step(c: number, d: number): number {
    return c < 0 ? -1 : this.nbr[c * 4 + d];
  }

  private open(c: number): boolean {
    return c >= 0 && this.wall[c] === 0;
  }

  /**
   * Pushes for a piece alone on the board, between `c` and every square:
   * `"to"` counts the pushes from each square to `c`, `"from"` from `c` to
   * each square; -1 where none can be made. `shut` is a square taken as a wall.
   */
  pushDistances(c: number, way: "to" | "from", shut = -1): Int32Array {
    const dist = new Int32Array(this.n).fill(-1);
    dist[c] = 0;
    const queue = [c];
    const open = (q: number) => q !== shut && this.open(q);
    for (let q = 0; q < queue.length; q++) {
      const x = queue[q];
      for (let d = 0; d < 4; d++) {
        // Toward `c`, the piece arrives at `x` from `next`, pushed from beyond
        // it; away from `c`, it leaves `x` for `next`, pushed from the square
        // behind `x`.
        const next = this.step(x, d);
        const stand = way === "to" ? this.step(next, d) : this.step(x, (d + 2) % 4);
        if (!open(next) || !open(stand) || dist[next] >= 0) continue;
        dist[next] = dist[x] + 1;
        queue.push(next);
      }
    }
    return dist;
  }

  /** The position `p` shows. */
  positionOf(p: Layers): Position {
    const barrels = Uint8Array.from(p[this.how.pieces], (v) => (v !== 0 ? 1 : 0));
    return {
      barrels,
      terrain: this.terrainOf(p),
      player: p[this.how.token].findIndex((v) => v !== 0),
    };
  }

  /** Floods the squares the token can walk to from `from`: they fill the
   * first `count` entries of `queue` and carry the returned stamp in `seen`. */
  private flood(p: Position, from = p.player): { count: number; least: number } {
    const stamp = ++this.stamp;
    const seen = this.seen;
    const queue = this.queue;
    const { barrels, terrain } = p;
    seen[from] = stamp;
    queue[0] = from;
    let count = 1;
    let least = from;
    for (let q = 0; q < count; q++) {
      const c = queue[q];
      for (let d = 0; d < 4; d++) {
        const nc = this.step(c, d);
        if (nc < 0 || seen[nc] === stamp) continue;
        if (barrels[nc] || terrain[nc] !== FLOOR) continue;
        seen[nc] = stamp;
        queue[count++] = nc;
        if (nc < least) least = nc;
      }
    }
    return { count, least };
  }

  /** The squares the token can walk to in `p`. */
  region(p: Position): number[] {
    const { count } = this.flood(p);
    return Array.from(this.queue.subarray(0, count)).sort((a, b) => a - b);
  }

  /** Every push the token can walk to and make, by piece then direction. */
  pushes(p: Position): Push[] {
    const { count } = this.flood(p);
    const { barrels, terrain } = p;
    const out: Push[] = [];
    for (let q = 0; q < count; q++) {
      const c = this.queue[q];
      for (let d = 0; d < 4; d++) {
        const b = this.step(c, d);
        if (b < 0 || !barrels[b]) continue;
        const t = this.step(b, d);
        if (t < 0 || barrels[t] || terrain[t] === WALLED) continue;
        out.push({ barrel: b, dir: d });
      }
    }
    // The flood's order depends on where the token stands, and the search
    // must not.
    return out.sort((a, b) => a.barrel - b.barrel || a.dir - b.dir);
  }

  /** The floor the token cannot reach, by connected piece: each square's
   * piece, 0 where it is in none, and each piece's squares, from 1. */
  private unreached(p: Position): { piece: Int32Array; pieces: number[][] } {
    const { seen, n } = this;
    const reach = this.stamp;
    const { barrels, terrain } = p;
    const piece = new Int32Array(n);
    const pieces: number[][] = [[]];
    for (let c = 0; c < n; c++) {
      if (piece[c] || barrels[c] || terrain[c] !== FLOOR || seen[c] === reach) continue;
      const squares = [c];
      piece[c] = pieces.length;
      for (let i = 0; i < squares.length; i++) {
        for (let d = 0; d < 4; d++) {
          const q = this.step(squares[i], d);
          if (q < 0 || piece[q] || barrels[q] || terrain[q] !== FLOOR) continue;
          piece[q] = pieces.length;
          squares.push(q);
        }
      }
      pieces.push(squares);
    }
    return { piece, pieces };
  }

  /**
   * The pushes worth searching from `p`: all of them, or only those into one
   * corral where the board has one that must be opened first.
   *
   * A corral is floor the token cannot walk to, with the pieces around it.
   * Where each push those pieces could ever be given either goes into the
   * corral and can be made now, or waits on another of them moving, nothing
   * done outside can change them, and the first push to touch one goes in.
   * Any line that finishes can make that push first and the rest after, in
   * the same order, so the others need not be searched from here. A corral
   * has to be opened where one of its pieces is off a goal or, with `fill`,
   * where a goal inside it is empty; one that has to be opened and has no
   * push into it leaves no pushes at all, the position being lost.
   */
  searchPushes(p: Position, fill: boolean): Push[] {
    const all = this.pushes(p);
    if (!this.tight) return all;
    const reach = this.stamp;
    const { seen, n } = this;
    const { barrels } = p;
    const { piece, pieces } = this.unreached(p);
    let best: Push[] | null = null;
    for (let k = 1; k < pieces.length; k++) {
      const inside = new Uint8Array(pieces.length);
      const fence = new Uint8Array(n);
      const fenceList: number[] = [];
      let needed = false;
      const enclose = (b: number) => {
        if (fence[b]) return;
        fence[b] = 1;
        fenceList.push(b);
        if (!this.target[b]) needed = true;
      };
      const take = (j: number) => {
        if (inside[j]) return;
        inside[j] = 1;
        for (const c of pieces[j]) {
          if (fill && this.target[c]) needed = true;
          for (let d = 0; d < 4; d++) {
            const q = this.step(c, d);
            if (q >= 0 && barrels[q]) enclose(q);
          }
        }
      };
      take(k);
      const into: Push[] = [];
      let shut = true;
      for (let i = 0; i < fenceList.length && shut; i++) {
        const b = fenceList[i];
        for (let d = 0; d < 4; d++) {
          const stand = this.step(b, (d + 2) % 4);
          const dest = this.step(b, d);
          // Never a push: a wall on either side, or a square no piece comes
          // back from.
          if (!this.open(stand) || !this.open(dest) || this.dist[dest] < 0) continue;
          // Waiting on a piece, which joins the fence.
          if (barrels[stand]) enclose(stand);
          else if (barrels[dest]) enclose(dest);
          // Waiting on the token getting inside.
          else if (seen[stand] !== reach) take(piece[stand]);
          else if (seen[dest] === reach) {
            // A push the token can make that stays outside.
            shut = false;
            break;
          } else {
            take(piece[dest]);
            into.push({ barrel: b, dir: d });
          }
        }
      }
      if (!shut || !needed) continue;
      if (best === null || into.length < best.length) best = into;
      if (into.length === 0) break;
    }
    if (best === null) return all;
    return best.sort((a, b) => a.barrel - b.barrel || a.dir - b.dir);
  }

  /** Steps from each square to the nearest one where `barrels` and `home`
   * differ, walls ignored. */
  farFrom(barrels: Uint8Array, home: Uint8Array): Int32Array {
    const far = new Int32Array(this.n).fill(-1);
    const queue = this.queue;
    let size = 0;
    for (let c = 0; c < this.n; c++) {
      if (!barrels[c] !== !home[c]) {
        far[c] = 0;
        queue[size++] = c;
      }
    }
    for (let i = 0; i < size; i++) {
      for (let d = 0; d < 4; d++) {
        const q = this.step(queue[i], d);
        if (q < 0 || far[q] >= 0) continue;
        far[q] = far[queue[i]] + 1;
        queue[size++] = q;
      }
    }
    return far;
  }

  /**
   * Every pull the token can walk to and make in `p`, labeled by the push
   * that undoes it: the token beside a piece steps away from it, drawing it
   * after, onto the square the token left.
   */
  pulls(p: Position): { push: Push; next: Position }[] {
    const { count } = this.flood(p);
    const { barrels, terrain } = p;
    const stands: number[] = Array.from(this.queue.subarray(0, count));
    const out: { push: Push; next: Position }[] = [];
    for (const q of stands) {
      for (let d = 0; d < 4; d++) {
        const b = this.step(q, d);
        if (b < 0 || !barrels[b]) continue;
        const r = this.step(q, (d + 2) % 4);
        if (r < 0 || barrels[r] || terrain[r] !== FLOOR) continue;
        const next = barrels.slice();
        next[b] = 0;
        next[q] = 1;
        out.push({
          push: { barrel: q, dir: d },
          next: { barrels: next, terrain, player: r },
        });
      }
    }
    return out.sort((a, b) => a.push.barrel - b.push.barrel || a.push.dir - b.push.dir);
  }

  /** The position after `push`. */
  apply(p: Position, push: Push): Position {
    const t = this.step(push.barrel, push.dir);
    const barrels = p.barrels.slice();
    let terrain = p.terrain;
    barrels[push.barrel] = 0;
    if (terrain[t] === PIT_CELL) {
      terrain = terrain.slice();
      terrain[t] = FLOOR;
    } else if (terrain[t] !== DEEP_CELL) {
      barrels[t] = 1;
    }
    return { barrels, terrain, player: push.barrel };
  }

  /**
   * The squares the piece at `c` can be pushed to while every other piece
   * stands where it is, the token starting where `p` has it: the pushes of
   * that one piece, searched to the end.
   */
  routes(p: Position, c: number): Uint8Array {
    const reached = new Uint8Array(this.n);
    reached[c] = 1;
    const seen = new Set<number>();
    const todo: { at: number; p: Position }[] = [{ at: c, p }];
    for (let cur = todo.pop(); cur; cur = todo.pop()) {
      const { at, p: pos } = cur;
      const { least } = this.flood(pos);
      const stamp = this.stamp;
      if (seen.has(at * this.n + least)) continue;
      seen.add(at * this.n + least);
      for (let d = 0; d < 4; d++) {
        const stand = this.step(at, (d + 2) % 4);
        const t = this.step(at, d);
        if (stand < 0 || this.seen[stand] !== stamp) continue;
        if (t < 0 || pos.barrels[t] || pos.terrain[t] !== FLOOR) continue;
        reached[t] = 1;
        todo.push({ at: t, p: this.apply(pos, { barrel: at, dir: d }) });
      }
    }
    return reached;
  }

  /** Whether `p` is finished: no piece off a goal, or no goal or pit left to
   * fill. */
  solved(p: Position): boolean {
    let freeBarrels = false;
    let freeTargets = false;
    for (let c = 0; c < this.n; c++) {
      if (p.barrels[c] && !this.target[c]) freeBarrels = true;
      if (p.terrain[c] === PIT_CELL || p.terrain[c] === DEEP_CELL) freeTargets = true;
      else if (this.target[c] && !p.barrels[c]) freeTargets = true;
    }
    return !freeBarrels || !freeTargets;
  }

  /**
   * A piece off a goal that no push can ever bring to one, in `p`, or -1;
   * only on a {@link tight} board, where every piece is needed. With `at`,
   * only the piece there and those beside it are looked at, which is all a
   * push into `at` can have changed.
   */
  stuck(p: Position, at?: number): number {
    if (!this.tight) return -1;
    if (at === undefined) {
      for (let c = 0; c < this.n; c++) {
        if (this.stuckKind(p, c) !== null) return c;
      }
      return -1;
    }
    if (at < 0 || !p.barrels[at]) return -1;
    if (this.stuckKind(p, at) !== null) return at;
    for (let d = 0; d < 4; d++) {
      const q = this.step(at, d);
      if (q >= 0 && this.stuckKind(p, q) !== null) return q;
    }
    return -1;
  }

  /**
   * Why the piece at `c` can never reach a goal, or null if it is on one or
   * might: `"dead"` where no push from its square leads to a goal even with
   * the board to itself, `"frozen"` where it can never move again.
   */
  stuckKind(p: Position, c: number): "dead" | "frozen" | null {
    if (!this.tight || !p.barrels[c] || this.target[c]) return null;
    if (this.dist[c] < 0) return "dead";
    return this.frozen(p, c, []) ? "frozen" : null;
  }

  /** Whether walls (or the board's edge) stand beside `c` on two sides that
   * meet: a corner, which no piece pushed into can leave. */
  cornered(c: number): boolean {
    return [0, 1, 2, 3].some(
      (d) => !this.open(this.step(c, d)) && !this.open(this.step(c, (d + 1) % 4)),
    );
  }

  /**
   * Whether the piece at `c` can never move again: along each axis a wall
   * stands beside it, both squares beside it are dead, or a piece beside it
   * cannot move either. `held` are pieces already assumed frozen, standing in
   * as walls, which ends the recursion.
   */
  private frozen(p: Position, c: number, held: number[]): boolean {
    held.push(c);
    const along = (a: number, b: number): boolean => {
      const ca = this.step(c, a);
      const cb = this.step(c, b);
      const wallish = (q: number) => !this.open(q) || held.includes(q);
      if (wallish(ca) || wallish(cb)) return true;
      if (this.dist[ca] < 0 && this.dist[cb] < 0) return true;
      return [ca, cb].some((q) => p.barrels[q] === 1 && this.frozen(p, q, held));
    };
    const r = along(0, 2) && along(1, 3);
    held.pop();
    return r;
  }

  private readonly fences = new Map<string, boolean>();

  /**
   * Whether the piece come to rest at `at` closes off squares the token can
   * no longer walk to, fenced by pieces that could not all reach goals even
   * with every other piece gone. Taking pieces away only ever makes room, so
   * if those few cannot finish on their own, the board cannot finish at all.
   */
  fenced(p: Position, at: number): boolean {
    if (!this.tight) return false;
    const region = new Uint8Array(this.n);
    const { count } = this.flood(p);
    for (let i = 0; i < count; i++) region[this.queue[i]] = 1;
    // Pockets beside the piece, or beside a piece it now leans on.
    const starts = this.around(at);
    for (const q of this.around(at)) if (p.barrels[q]) starts.push(...this.around(q));
    const done = new Uint8Array(this.n);
    for (const q of starts) {
      if (done[q] || region[q] || p.barrels[q] || p.terrain[q] !== FLOOR) continue;
      const fence = this.fenceOf(p, at, q, { region, done });
      if (fence.size > FENCE_MAX) continue;
      if ([...fence].every((c) => this.target[c])) continue;
      if (this.fenceLost(p, fence)) return true;
    }
    return false;
  }

  /** The squares one step from `c` on the board. */
  private around(c: number): number[] {
    return [0, 1, 2, 3].map((d) => this.step(c, d)).filter((q) => q >= 0);
  }

  /**
   * The fence round the pocket at `q` off the token's `region`: the piece at
   * `at`, the pieces round the pocket, and the pieces those lean on, grown no
   * further once past {@link FENCE_MAX}. The pocket's squares are marked in
   * `done`.
   */
  private fenceOf(
    p: Position,
    at: number,
    q: number,
    { region, done }: { region: Uint8Array; done: Uint8Array },
  ): Set<number> {
    const fence = new Set<number>([at]);
    const pocket = [q];
    done[q] = 1;
    for (let i = 0; i < pocket.length && fence.size <= FENCE_MAX; i++) {
      for (const r of this.around(pocket[i])) {
        if (p.terrain[r] !== FLOOR) continue;
        if (p.barrels[r]) fence.add(r);
        else if (!done[r] && !region[r]) {
          done[r] = 1;
          pocket.push(r);
        }
      }
    }
    for (const c of [...fence]) {
      for (const r of this.around(c)) if (p.barrels[r]) fence.add(r);
    }
    return fence;
  }

  /** Whether the pieces of `fence`, alone on the board, cannot all reach
   * goals, searched once a fence. */
  private fenceLost(p: Position, fence: ReadonlySet<number>): boolean {
    const barrels = new Uint8Array(this.n);
    for (const c of fence) barrels[c] = 1;
    const alone: Position = { barrels, terrain: p.terrain, player: p.player };
    const key = this.key(alone);
    let lost = this.fences.get(key);
    if (lost === undefined) {
      const r = searchFrom(this, alone, FENCE_BUDGET, { left: FENCE_BUDGET }, false);
      lost = r.kind === "lost";
      this.fences.set(key, lost);
    }
    return lost;
  }

  /** Names a position: its pieces and filled pits, and the least square of
   * the token's region. */
  key(p: Position): string {
    const parts: number[] = [this.flood(p).least];
    for (let c = 0; c < this.n; c++) if (p.barrels[c]) parts.push(c);
    let key = String.fromCharCode(...parts);
    if (!this.exact) {
      const pits: number[] = [];
      p.terrain.forEach((v, c) => {
        if (v === PIT_CELL) pits.push(c);
      });
      key += `|${String.fromCharCode(...pits)}`;
    }
    return key;
  }

  /** The search forward's guide: pushes to a goal, summed over the pieces
   * paired with goals; on a board that is not tight, the count of pieces off
   * a goal. */
  forwardEstimate(): (p: Position) => number {
    if (!this.tight) {
      return (p) => {
        let sum = 0;
        for (let c = 0; c < this.n; c++) if (p.barrels[c] && !this.target[c]) sum++;
        return sum;
      };
    }
    const pair = pairing(this.n, this.toTargets);
    return (p) => pair(p.barrels);
  }
}

/** The most pieces a fence may have for {@link PushBoard.fenced} to search
 * them, and the positions that search may visit. */
const FENCE_MAX = 8;
const FENCE_BUDGET = 2000;

/** What a piece the pairing leaves without a goal adds to it. */
const UNPAIRED = 20;

/**
 * Pieces paired with goals greedily, the nearest pair first, summing their
 * distances, so two pieces are not both counted toward one goal.
 * `maps[g][c]` is the pushes from `c` to goal `g`, -1 where it cannot get
 * there.
 */
function pairing(
  n: number,
  maps: readonly Int32Array[],
): (barrels: Uint8Array) => number {
  // For each square, the goals a piece there can reach, nearest first, and
  // how far each is.
  const goals: Int32Array[] = [];
  const dists: Int32Array[] = [];
  for (let c = 0; c < n; c++) {
    const reach: number[] = [];
    maps.forEach((m, g) => {
      if (m[c] >= 0) reach.push(g);
    });
    reach.sort((a, b) => maps[a][c] - maps[b][c] || a - b);
    goals.push(Int32Array.from(reach));
    dists.push(Int32Array.from(reach, (g) => maps[g][c]));
  }
  // Every position the search generates is paired, so nothing is allocated
  // per call.
  const at = new Int32Array(n);
  const ptr = new Int32Array(n);
  const done = new Uint8Array(n);
  const taken = new Uint8Array(maps.length);
  return (barrels) => {
    let count = 0;
    for (let c = 0; c < n; c++) if (barrels[c]) at[count++] = c;
    ptr.fill(0, 0, count);
    done.fill(0, 0, count);
    taken.fill(0);
    let left = count;
    let sum = 0;
    for (let v = 0; left > 0; v++) {
      for (let i = 0; i < count; i++) {
        if (done[i]) continue;
        const list = goals[at[i]];
        while (ptr[i] < list.length && taken[list[ptr[i]]]) ptr[i]++;
        if (ptr[i] >= list.length) {
          done[i] = 1;
          left--;
          sum += UNPAIRED;
          continue;
        }
        const far = dists[at[i]][ptr[i]];
        if (far <= v) {
          taken[list[ptr[i]]] = 1;
          done[i] = 1;
          left--;
          sum += far;
        }
      }
    }
    return sum;
  };
}

/** A binary heap, least priority first, then first in. */
class Frontier<T> {
  private readonly items: { pri: number; seq: number; v: T }[] = [];
  private seq = 0;
  get size(): number {
    return this.items.length;
  }
  push(pri: number, v: T): void {
    const a = this.items;
    a.push({ pri, seq: this.seq++, v });
    for (let i = a.length - 1; i > 0; ) {
      const parent = (i - 1) >> 1;
      if (!this.less(a[i], a[parent])) break;
      [a[i], a[parent]] = [a[parent], a[i]];
      i = parent;
    }
  }
  pop(): T {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0 && last) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l], a[m])) m = l;
        if (r < a.length && this.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top.v;
  }
  private less(a: { pri: number; seq: number }, b: { pri: number; seq: number }) {
    return a.pri < b.pri || (a.pri === b.pri && a.seq < b.seq);
  }
}

interface Node {
  /** Held only while the node waits to be expanded. */
  p: Position | null;
  readonly parent: Node | null;
  /** Forward, the push that made this position; back, the push that undoes
   * the pull that made it. */
  readonly push: Push | null;
}

/** One end of the search. */
interface Side {
  readonly seen: Map<string, Node>;
  readonly frontier: Frontier<Node>;
  readonly moves: (p: Position) => { push: Push; next: Position }[];
  readonly estimate: (p: Position) => number;
  /** Where this side is taking the pieces: a square that holds one there. */
  readonly home: Uint8Array;
  /** Whether the position a move made is lost for good, by a check cheap
   * enough to make of every position. */
  readonly lost: (next: Position, push: Push) => boolean;
  /** The same, by a check made only of a position about to be expanded,
   * which is one in some fifty of those generated. */
  readonly doomed: (p: Position, push: Push) => boolean;
}

type Finish = SearchOutcome<Push>;

/** The side that pushes, from the board on toward the finish. */
function forwardSide(
  board: PushBoard,
  { ranked, whole }: { readonly ranked: boolean; readonly whole: boolean },
): Side {
  return {
    seen: new Map(),
    frontier: new Frontier(),
    moves: (p) =>
      board
        .searchPushes(p, ranked)
        .map((push) => ({ push, next: board.apply(p, push) })),
    estimate: board.forwardEstimate(),
    home: board.target,
    lost: (next, push) => board.stuck(next, board.step(push.barrel, push.dir)) >= 0,
    doomed: (p, push) => whole && board.fenced(p, board.step(push.barrel, push.dir)),
  };
}

/** The pushes from the start to forward node `f`, then on from back node
 * `b`'s position to the finish. */
function stitched(f: Node, b: Node | null): Finish {
  const pushes: Push[] = [];
  for (let m: Node | null = f; m?.push; m = m.parent) pushes.push(m.push);
  pushes.reverse();
  for (let m: Node | null = b; m?.push; m = m.parent) pushes.push(m.push);
  return { kind: "found", line: pushes };
}

/** A line of pushes from `start` on `board` that finishes, a proof that none
 * does, or neither once `budget` positions, or the `allowance`, run out. */
function searchFrom(
  board: PushBoard,
  start: Position,
  budget: number,
  allowance: Allowance,
  whole = true,
): Finish {
  if (board.solved(start)) return { kind: "found", line: [] };
  if (board.stuck(start) >= 0) return { kind: "lost" };
  // The finished board is known and this is the board itself, not a few of
  // its pieces: what the back side and the ranking by distance both need.
  const ranked = whole && board.exact;

  const forward = forwardSide(board, { ranked, whole });
  const root: Node = { p: start, parent: null, push: null };
  forward.seen.set(board.key(start), root);
  forward.frontier.push(0, root);
  const sides = [forward];
  if (ranked) sides.push(backSide(board, start));

  /** Where child `child` of `side`, at `next`, ends the search: on the
   * finished board, or meeting the other side. */
  const meeting = (
    side: Side,
    child: Node,
    next: Position,
    key: string,
  ): Finish | null => {
    if (side !== forward) {
      const meet = forward.seen.get(key);
      return meet ? stitched(meet, child) : null;
    }
    if (board.solved(next)) return stitched(child, null);
    const meet = sides[1]?.seen.get(key);
    return meet ? stitched(child, meet) : null;
  };

  let work = 0;
  /** Expand `node` on `side`: the search's end where a child finds one. */
  const expand = (side: Side, node: Node): Finish | null => {
    const here = need(node.p, "the position of a node not yet expanded");
    node.p = null;
    if (node.push && side.doomed(here, node.push)) return null;
    const far = ranked ? board.farFrom(here.barrels, side.home) : null;
    for (const { push, next } of side.moves(here)) {
      if (++work > budget || --allowance.left < 0) return { kind: "out-of-reach" };
      if (side.lost(next, push)) continue;
      const key = board.key(next);
      if (side.seen.has(key)) continue;
      const child: Node = { p: next, parent: node, push };
      const met = meeting(side, child, next, key);
      if (met !== null) return met;
      side.seen.set(key, child);
      // A push far from every piece and goal still out of place seldom
      // matters to them, and near the end almost every push is one: the
      // estimate counts for twice the steps between.
      const rank = far ? far[push.barrel] : 0;
      side.frontier.push(2 * side.estimate(next) + rank, child);
    }
    return null;
  };

  for (;;)
    for (const side of sides) {
      // A side with nothing left to expand has seen every position on its
      // side of the line it prunes, which proves there is no line.
      if (side.frontier.size === 0) return { kind: "lost" };
      const done = expand(side, side.frontier.pop());
      if (done !== null) return done;
    }
}

/**
 * The search back from the finished board: every goal filled, the token in
 * any of the regions that leaves, pulling pieces toward where they stand in
 * `start`. A piece pulled onto a square that no push from any of `start`'s
 * pieces reaches can never get back there, which is its prune.
 */
function backSide(board: PushBoard, start: Position): Side {
  const { n } = board;
  const homes: number[] = [];
  for (let c = 0; c < n; c++) if (start.barrels[c]) homes.push(c);
  const maps = homes.map((c) => board.pushDistances(c, "from"));
  const pair = pairing(n, maps);
  const reachable = new Uint8Array(n);
  for (const m of maps) {
    m.forEach((d, c) => {
      if (d >= 0) reachable[c] = 1;
    });
  }
  const side: Side = {
    seen: new Map(),
    frontier: new Frontier(),
    moves: (p) => board.pulls(p),
    estimate: (p) => pair(p.barrels),
    home: start.barrels,
    lost: (next, push) => !reachable[push.barrel] && next.barrels[push.barrel] === 1,
    doomed: () => false,
  };
  const finished = board.target.slice();
  const covered = new Uint8Array(n);
  for (let c = 0; c < n; c++) {
    if (covered[c] || start.terrain[c] !== FLOOR || finished[c]) continue;
    const p: Position = { barrels: finished, terrain: start.terrain, player: c };
    for (const q of board.region(p)) covered[q] = 1;
    const root: Node = { p, parent: null, push: null };
    side.seen.set(board.key(p), root);
    side.frontier.push(side.estimate(p), root);
  }
  return side;
}

/** Whether the search finds a line from `p`, on a `w` by `h` board, within
 * `budget` positions: what a deal keeps (`unplay.ts`). */
export function finishesWithin(
  how: PushesMove,
  w: number,
  h: number,
  p: Layers,
  budget: number,
): boolean {
  const board = new PushBoard(how, w, h, p);
  const start = board.positionOf(p);
  return (
    searchFrom(board, start, budget, { left: Number.POSITIVE_INFINITY }).kind ===
    "found"
  );
}

/** How many times more of the board a push must open to the token for the
 * push to free it: enough that "boxed in" is plainly true of where it was. */
const FREED = 4;

/** The most pushes a run is told over. */
const LONGEST_RUN = 5;

const same = (a: Push, b: Push) => a.barrel === b.barrel && a.dir === b.dir;
const keyOf = (p: Push) => `${p.barrel}>${p.dir}`;

/** What the planner works from at a hint: the move it plans, the board's
 * fixed facts, and the position it plans from. */
interface Planning {
  readonly how: PushesMove;
  readonly board: PushBoard;
  readonly here: Position;
}

/** The plan from a position, as {@link planAt} finds it. */
type Planned =
  | Unfinished
  | { kind: "plan"; line: readonly Push[]; next: Finish }
  | { kind: "finished" };

/** A push's facts while they are being settled. */
type Settling = { -readonly [F in keyof PushesFacts]: PushesFacts[F] };

const into = (board: PushBoard, p: Push) => board.step(p.barrel, p.dir);
const cellsOf = (board: PushBoard, p: Push): number[] => [p.barrel, into(board, p)];

/** A push as the compiled move. */
const moveOf = <M extends NamedMove>({ how, board }: Planning, p: Push): M =>
  namedMove(how.pushes, {
    [how.from]: board.step(p.barrel, (p.dir + 2) % 4),
    [how.piece]: p.barrel,
    [how.to]: into(board, p),
  });

/** The line of pushes from `p`, searched to the budget alone, so that its
 * length is a function of the position. */
function planFrom({ how, board }: Planning, p: Position): Finish {
  return searchFrom(board, p, how.budget, { left: Number.POSITIVE_INFINITY });
}

/**
 * The plan from `here`: the search's line, and the line it finds after that
 * line's first push. A line found after a push that opens by undoing the
 * push passes back through `here`, so the rest of it is a line from `here`
 * too, and where that is the shorter one it is the plan.
 */
function planAt(ctx: Planning): Planned {
  const { board, here } = ctx;
  const found = planFrom(ctx, here);
  if (found.kind !== "found") return found;
  if (found.line.length === 0) return { kind: "finished" };
  const home = board.key(here);
  let line = found.line;
  for (;;) {
    const after = board.apply(here, line[0]);
    const next = planFrom(ctx, after);
    const back =
      next.kind === "found" &&
      next.line.length > 1 &&
      next.line.length - 1 < line.length &&
      board.key(board.apply(after, next.line[0])) === home;
    if (!back) return { kind: "plan", line, next };
    line = next.line.slice(1);
  }
}

/** Why the piece at `c` is stuck in `p`, in the facts' words. */
function stuckWhy(board: PushBoard, p: Position, c: number): Stuck | null {
  const kind = board.stuckKind(p, c);
  if (kind === null) return null;
  return kind === "dead" && board.cornered(c) ? "corner" : kind;
}

/**
 * An empty goal that would shut `target` off: with a piece standing on it,
 * no piece could be pushed onto `target` from any square, even with the
 * rest of the board empty. Only where every goal has to be filled, so that
 * one will be.
 */
function shutBy({ board, here }: Planning, target: number): number | null {
  if (!board.exact) return null;
  for (let x = 0; x < board.n; x++) {
    if (x === target || !board.target[x] || here.barrels[x]) continue;
    const from = board.pushDistances(target, "to", x);
    if (from.every((d, c) => c === target || d < 0)) return x;
  }
  return null;
}

/**
 * A piece off its goal that the piece at `a` stands in the way of: it
 * cannot be pushed to an empty goal while the others stand where they are
 * in `here`, could with that piece lifted off the board, and can in
 * `after`, the push made. The nearest such piece, or null.
 */
function clearedBy(
  { board, here }: Planning,
  after: Position,
  a: number,
): number | null {
  if (!board.tight) return null;
  const homeward = (p: Position, b: number): boolean => {
    const reached = board.routes(p, b);
    return reached.some((r, c) => r === 1 && board.target[c] === 1 && !p.barrels[c]);
  };
  const lifted: Position = { ...here, barrels: here.barrels.slice() };
  lifted.barrels[a] = 0;
  const { w } = board;
  const far = (b: number) =>
    Math.abs((b % w) - (a % w)) + Math.abs(Math.floor(b / w) - Math.floor(a / w));
  const others: number[] = [];
  for (let b = 0; b < board.n; b++)
    if (here.barrels[b] && !board.target[b] && b !== a) others.push(b);
  others.sort((x, y) => far(x) - far(y) || x - y);
  return (
    others.find(
      (b) => !homeward(here, b) && homeward(lifted, b) && homeward(after, b),
    ) ?? null
  );
}

/**
 * The pushes `line` opens with that take one piece to a goal, when there
 * are at least two and each lowers the potential: the line the search finds
 * after it is shorter than the one before. `next` is the line after the
 * first. A run is told over at most {@link LONGEST_RUN} pushes.
 */
function runHome(
  ctx: Planning,
  line: readonly Push[],
  next: Finish,
): readonly Push[] | null {
  const { board } = ctx;
  let at = line[0].barrel;
  let p = ctx.here;
  let length = line.length;
  for (let i = 0; i < line.length && i < LONGEST_RUN; i++) {
    if (line[i].barrel !== at) return null;
    p = board.apply(p, line[i]);
    at = into(board, line[i]);
    const found = i === 0 ? next : planFrom(ctx, p);
    if (found.kind !== "found" || found.line.length >= length) return null;
    length = found.line.length;
    if (board.target[at]) return i > 0 ? line.slice(0, i + 1) : null;
  }
  return null;
}

/** The facts of a push that say nothing of its rivals. */
const quiet = (m: Push): Settling => ({
  way: WAYS[m.dir],
  trap: false,
  why: "corner",
  own: false,
  victim: [],
  rival: [],
  verdict: "unsettled",
  lost: [],
  shuts: [],
  blocked: [],
  lands: false,
  frees: false,
  run: "none",
  continues: false,
  relation: null,
});

/** What judging a rival found at one hint, by push, and how long the line
 * after it is. */
interface Judged {
  readonly verdicts: Map<string, Verdict>;
  readonly lengths: Map<string, number>;
}

/** The verdict on the rival push `r`, judged once a hint. */
function judgeRival(
  { how, board, here }: Planning,
  judged: Judged,
  r: Push,
  allowance: Allowance,
  budget = how.rivals.proof,
): Verdict {
  const known = judged.verdicts.get(keyOf(r));
  if (known) return known;
  const after = board.apply(here, r);
  let v: Verdict;
  if (board.stuck(after, into(board, r)) >= 0) v = "lost";
  else {
    const res = searchFrom(board, after, budget, allowance);
    if (res.kind === "found") judged.lengths.set(keyOf(r), res.line.length);
    v = searchVerdict(res);
  }
  judged.verdicts.set(keyOf(r), v);
  return v;
}

/**
 * The offered push lowers the potential: the plan's own first push where
 * the line after it is shorter, else the first rival found with such a
 * line. The pushes the plan goes on to make are tried first, in its order,
 * since one that can be made now mostly leaves the rest of the plan
 * standing. Each is searched to the plan's own budget: a position whose
 * plan took more than a rival's proof is allowed leaves every rival
 * unsettled at that, and the whole allowance spent on nothing.
 */
function offer(
  ctx: Planning,
  planned: { line: readonly Push[]; next: Finish },
  judged: Judged,
): Push {
  const { how, board, here } = ctx;
  const length = planned.line.length;
  const first = planned.line[0];
  const { next } = planned;
  if (length <= 1 || (next.kind === "found" && next.line.length < length)) return first;
  const allowance = { left: how.rivals.allowance };
  const turns = new Map<string, number>();
  planned.line.forEach((p, i) => {
    if (!turns.has(keyOf(p))) turns.set(keyOf(p), i);
  });
  const turn = (r: Push) => turns.get(keyOf(r)) ?? planned.line.length;
  const rivals = board.pushes(here).filter((r) => !same(r, first));
  for (const r of rivals.sort((a, b) => turn(a) - turn(b))) {
    if (allowance.left <= 0) break;
    judgeRival(ctx, judged, r, allowance, how.budget);
    if ((judged.lengths.get(keyOf(r)) ?? length) >= length) continue;
    // The plan's own first push still finishes, by the rest of the plan.
    judged.verdicts.set(keyOf(first), "finishes");
    return r;
  }
  return first;
}

/**
 * What is said of the push `m` against its rivals: a trap one of them
 * springs, or else what judging them settled. The rivals are this piece's
 * other pushes: which way to push it is the choice the step is about. Some
 * other piece's bad push is on almost every board (measured: nine steps in
 * ten), and judging every push drew arrows all over a crowded board and
 * taught nothing about this one.
 */
function settleRivals(ctx: Planning, m: Push, judged: Judged, facts: Settling): void {
  const { how, board, here } = ctx;
  const rivals = board.pushes(here).filter((r) => !same(r, m) && r.barrel === m.barrel);
  const trap = rivals
    .map((r) => {
      const after = board.apply(here, r);
      const victim = board.stuck(after, into(board, r));
      const why = victim >= 0 ? stuckWhy(board, after, victim) : null;
      return { r, victim, why };
    })
    .find((t) => t.why !== null);
  if (trap?.why) {
    // A trap the player can see is said before anything the judging
    // settles, so the rivals are not judged.
    facts.trap = true;
    facts.why = trap.why;
    facts.own = trap.victim === into(board, trap.r);
    facts.victim = facts.own ? [] : [trap.victim];
    facts.rival = cellsOf(board, trap.r);
    return;
  }
  const { claim } = judgeRivals(rivals, how.rivals.allowance, (r, allowance) =>
    judgeRival(ctx, judged, r, allowance),
  );
  const { verdict, lost, relation } = saidOf(claim);
  facts.verdict = verdict;
  facts.relation = relation;
  facts.lost = lost.flatMap((p) => cellsOf(board, p));
}

/** Everything said of the push `m`: its rivals, where it lands, and what it
 * frees or shuts. */
function factsOf(ctx: Planning, m: Push, judged: Judged): Settling {
  const { board, here } = ctx;
  const facts = quiet(m);
  const to = into(board, m);
  const after = board.apply(here, m);
  facts.lands = board.target[to] === 1;
  facts.frees = board.region(after).length >= FREED * board.region(here).length;
  settleRivals(ctx, m, judged, facts);
  if (facts.lands) {
    const later = shutBy(ctx, to);
    if (later !== null) facts.shuts = [later];
  }
  if (!facts.frees) {
    const blocked = clearedBy(ctx, after, m.barrel);
    if (blocked !== null) facts.blocked = [blocked];
  }
  return facts;
}

/** Whether a push's facts say something of it, so that no run is told. */
const telling = (facts: PushesFacts): boolean =>
  facts.trap ||
  facts.verdict === "oneOther" ||
  facts.verdict === "only" ||
  facts.verdict === "theseLose" ||
  facts.shuts.length > 0 ||
  facts.blocked.length > 0 ||
  facts.lands ||
  facts.frees;

/** The pushes to make next, and what is said of each: one push, or one
 * piece's run home. */
function planHint<M extends NamedMove>(
  ctx: Planning,
):
  | Unfinished
  | {
      readonly kind: "planned";
      readonly line: readonly M[];
      readonly facts: PushesFacts[];
    } {
  const planned = planAt(ctx);
  if (planned.kind === "finished") return { kind: "planned", line: [], facts: [] };
  if (planned.kind !== "plan") return planned;
  const judged: Judged = { verdicts: new Map(), lengths: new Map() };
  const m = offer(ctx, planned, judged);
  const facts = factsOf(ctx, m, judged);
  // A run is told where nothing else is said of its first push.
  const run =
    !telling(facts) && m === planned.line[0]
      ? runHome(ctx, planned.line, planned.next)
      : null;
  if (run === null)
    return { kind: "planned", line: [moveOf<M>(ctx, m)], facts: [facts] };
  const at = (i: number) => (i === 0 ? "first" : i < run.length - 1 ? "next" : "last");
  return {
    kind: "planned",
    line: run.map((p) => moveOf<M>(ctx, p)),
    facts: run.map((p, i) => ({
      ...(i === 0 ? facts : quiet(p)),
      run: at(i),
      continues: i > 0,
      relation: { kind: "sequence", at: at(i) },
    })),
  };
}

/** Throws where the compiled move and the planner's own pushes differ on
 * the board: which pushes there are, or what one of them leaves. */
function agrees<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(ctx: Planning, base: P, rules: PositionRules<P, M, D>): void {
  const { how, board, here } = ctx;
  const mine = board.pushes(here);
  const compiled = rules.moves(base, how.pushes);
  const name = (m: M): string => `${binderOf(m, how.piece)}>${binderOf(m, how.to)}`;
  const theirs = new Set(compiled.map(name));
  const ours = new Set(mine.map((p) => name(moveOf<M>(ctx, p))));
  if (theirs.size !== ours.size || [...ours].some((k) => !theirs.has(k)))
    throw new Error(`pushes: the compiled ${how.pushes} allows other pushes`);
  for (const p of mine) {
    const played = board.positionOf(rules.play(base, moveOf<M>(ctx, p)));
    const own = board.apply(here, p);
    if (
      played.player !== own.player ||
      played.barrels.some((v, c) => v !== own.barrels[c]) ||
      played.terrain.some((v, c) => v !== own.terrain[c])
    )
      throw new Error(`pushes: the compiled ${how.pushes} leaves another board`);
  }
}

/** The planner of the pushes `how` names, on the board `base`, whose
 * compiled rules are `rules`. */
export function pusher<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(how: PushesMove, sp: GridSpace, base: P, rules: PositionRules<P, M, D>) {
  const board = new PushBoard(how, sp.w, sp.h, base);
  const ctx: Planning = { how, board, here: board.positionOf(base) };
  return {
    /** The line from the board, or a proof that none finishes, or neither
     * past the budget. */
    find: (): SearchOutcome<M> => {
      const found = planFrom(ctx, ctx.here);
      return found.kind === "found"
        ? { kind: "found", line: found.line.map((p) => moveOf<M>(ctx, p)) }
        : found;
    },
    plan: () => planHint<M>(ctx),
    agrees: () => agrees(ctx, base, rules),
  };
}

/** The hint is the push, or one piece's run of pushes, the search's line opens
 * with; Solve is the whole line. */
export const pushesPlanner: Builder<PushesMove> = (cx, how) => {
  const on = (s: Parameters<typeof cx.rulesOf>[0]) =>
    pusher(how, cx.spaceOf(s), s.position, cx.rulesOf(s));
  return {
    finds: true,
    plan(s) {
      const planner = on(s);
      planner.agrees();
      const found = planner.plan();
      if (found.kind !== "planned") return searchRefusal(found);
      // A finished board gives none, which the midend answers before asking.
      return found.line.map((move, i) => ({ move, facts: found.facts[i] }));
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
