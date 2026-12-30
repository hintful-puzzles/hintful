/**
 * How many moves a good line has that puts the pieces of a full board in their
 * places, where a move shuffles the pieces of some cells, whatever they are: a
 * block turned, a line slid, a piece and the hole changing places.
 *
 * It is a beam (`beam.ts`) that takes a board for as near finished as its
 * pieces are, each alone: the square of the fewest moves that bring it home
 * with nothing else in the way. That says little of the last few moves, which
 * have to disturb what is in place, so the beam ends on any of the boards a few
 * moves from finished, all of them worked out from the finish first.
 */

import { beamLength, keyOf, mixed, type Reached } from "./beam.ts";

/** What a move does to any board: the piece that ends on `cells[i]` was on
 * `from[i]`, and is turned `spin[i]` more steps. */
export interface Shuffle {
  readonly cells: readonly number[];
  readonly from: readonly number[];
  readonly spin: readonly number[];
}

export interface Arrangement {
  /** The piece on each cell, by its number and by the way it faces. */
  readonly start: ArrayLike<number>;
  readonly goal: ArrayLike<number>;
  /** How many ways a piece faces, and the way each does at the start. A
   * finished one faces 0. */
  readonly ways: number;
  readonly facing: ArrayLike<number>;
  /** Every move, and with each the one that takes it back. */
  readonly shuffles: readonly Shuffle[];
  /** The piece that is the hole, where there is one: only a move of it is
   * open. */
  readonly hole: number | null;
}

/** The most boards kept at each move, the most moves tried over the whole beam,
 * and the boards worked out from the finish. */
const WIDTH = 1000;
const TRIED = 800_000;
const NEAR = 30_000;

/** How much longer a board's shortest line is than the least that could tell
 * its arrangements apart, since moves that do not touch each other come in any
 * order and to the same board. On Fifteen it gives 57 moves at 4x4 and 102 at
 * 5x5, where the known means are 53 and 101. */
const OVER_LEAST = 1.4;

/** The move of `effect`, which says it of every cell. */
export function shuffleOf(
  src: ArrayLike<number>,
  spin: ArrayLike<number> | null = null,
): Shuffle {
  const cells = Array.from(src, (_, c) => c).filter(
    (c) => src[c] !== c || (spin?.[c] ?? 0) !== 0,
  );
  return {
    cells,
    from: cells.map((c) => src[c]),
    spin: cells.map((c) => spin?.[c] ?? 0),
  };
}

/** A board: what is on each cell, the hashes of it, and how far off it is. */
interface Arranged {
  readonly on: Int32Array;
  readonly a: number;
  readonly b: number;
  readonly left: number;
}

/** For each piece on each cell, facing each way, the fewest moves that bring
 * it alone to a cell the finished board has it on. */
function homeward(
  { goal, ways, shuffles, hole }: Arrangement,
  kinds: ReadonlyMap<number, number>,
): Float64Array {
  const states = goal.length * ways;
  // What stands where a move takes it, by where it ends.
  const into: number[][] = Array.from({ length: states }, () => []);
  for (const { cells, from, spin } of shuffles)
    cells.forEach((c, i) => {
      for (let t = 0; t < ways; t++)
        into[c * ways + ((t + spin[i]) % ways)].push(from[i] * ways + t);
    });
  const out = new Float64Array(kinds.size * states);
  for (const [piece, kind] of kinds) {
    if (piece === hole) continue;
    const far = new Int32Array(states).fill(-1);
    const queue: number[] = [];
    for (let c = 0; c < goal.length; c++) if (goal[c] === piece) queue.push(c * ways);
    for (const s of queue) far[s] = 0;
    for (const s of queue)
      for (const r of into[s])
        if (far[r] < 0) {
          far[r] = far[s] + 1;
          queue.push(r);
        }
    // A piece no moves bring home leaves the board out of the beam's reach.
    far.forEach((d, s) => {
      out[kind * states + s] = d < 0 ? 1e6 : d * d;
    });
  }
  return out;
}

/** `came`, turned `spin` more of `ways` steps. */
const turnedBy = (came: number, spin: number, ways: number): number =>
  came - (came % ways) + (((came % ways) + spin) % ways);

/** What a piece facing one way, by its code, adds to a board on a cell: to its
 * two hashes and to how far off it is. */
function sharesOf(p: Arrangement, kinds: ReadonlyMap<number, number>) {
  const { goal, ways } = p;
  const away = homeward(p, kinds);
  const table = (salt: number): Int32Array =>
    Int32Array.from({ length: away.length }, (_, i) => mixed(i, i, salt));
  return {
    at: (code: number, c: number): number =>
      (Math.floor(code / ways) * goal.length + c) * ways + (code % ways),
    a: table(1),
    b: table(7919),
    away,
  };
}

/** The board of `pieces` facing `facing`. */
function arranged(
  { ways }: Arrangement,
  kinds: ReadonlyMap<number, number>,
  shares: ReturnType<typeof sharesOf>,
  pieces: ArrayLike<number>,
  facing: ArrayLike<number> | null,
): Arranged {
  const on = Int32Array.from(pieces, (v, c) => {
    const kind = kinds.get(v);
    if (kind === undefined) throw new Error("arrangement: a piece with no place");
    return kind * ways + ((facing?.[c] ?? 0) % ways);
  });
  let [a, b, left] = [0, 0, 0];
  on.forEach((code, c) => {
    const i = shares.at(code, c);
    a = (a + shares.a[i]) | 0;
    b = (b + shares.b[i]) | 0;
    left += shares.away[i];
  });
  return { on, a, b, left };
}

/** The board one move on, made only when it is kept. */
function shuffled(
  { on, ...from }: Arranged,
  move: Shuffle,
  ways: number,
  shares: ReturnType<typeof sharesOf>,
): Reached<Arranged> {
  const { cells, spin } = move;
  let { a, b, left } = from;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const now = shares.at(turnedBy(on[move.from[i]], spin[i], ways), c);
    const was = shares.at(on[c], c);
    a = (a + shares.a[now] - shares.a[was]) | 0;
    b = (b + shares.b[now] - shares.b[was]) | 0;
    left += shares.away[now] - shares.away[was];
  }
  return {
    key: keyOf(a, b),
    left,
    board() {
      const moved = on.slice();
      cells.forEach((c, i) => {
        moved[c] = turnedBy(on[move.from[i]], spin[i], ways);
      });
      return { on: moved, a, b, left };
    },
  };
}

/** The boards of an arrangement and the moves between them. */
function boardsOf(p: Arrangement) {
  const { goal, ways, shuffles, hole } = p;
  const kinds = new Map([...new Set(Array.from(goal))].map((v, i) => [v, i]));
  const shares = sharesOf(p, kinds);
  // Which moves are open: all, or those of the hole.
  const byCell = Array.from(goal, (_, c) =>
    hole === null ? shuffles : shuffles.filter(({ cells }) => cells.includes(c)),
  );
  const holeAt = hole === null ? null : (kinds.get(hole) ?? -1) * ways;
  return {
    board: (pieces: ArrayLike<number>, facing: ArrayLike<number> | null) =>
      arranged(p, kinds, shares, pieces, facing),
    next: (at: Arranged): Reached<Arranged>[] =>
      byCell[holeAt === null ? 0 : at.on.indexOf(holeAt)].map((m) =>
        shuffled(at, m, ways, shares),
      ),
  };
}

/** How many moves from the finish the boards nearest it are, by their keys. */
function nearFinish(
  goal: Arranged,
  next: (at: Arranged) => Reached<Arranged>[],
): Map<number, number> {
  const near = new Map([[keyOf(goal.a, goal.b), 0]]);
  let layer = [goal];
  for (let made = 1; layer.length > 0; made++) {
    const reached: Arranged[] = [];
    for (const at of layer)
      for (const r of next(at)) {
        if (near.has(r.key)) continue;
        if (near.size >= NEAR) return near;
        near.set(r.key, made);
        reached.push(r.board());
      }
    layer = reached;
  }
  return near;
}

/** How many moves a board like this takes, going by how many arrangements its
 * pieces have and how many moves are open at each: a line of `n` moves reaches
 * no more boards than there are choices of `n`, none taking back the last. */
function typicalLength({ goal, ways, shuffles, hole }: Arrangement): number {
  const many = new Map<number, number>();
  for (const v of Array.from(goal)) many.set(v, (many.get(v) ?? 0) + 1);
  const logFactorial = (n: number): number =>
    Array.from({ length: n }, (_, i) => Math.log(i + 1)).reduce((a, x) => a + x, 0);
  const arrangements =
    [...many.values()].reduce(
      (a, n) => a - logFactorial(n),
      logFactorial(goal.length),
    ) +
    (goal.length - 1) * Math.log(ways);
  const open = hole === null ? shuffles.length : (2 * shuffles.length) / goal.length;
  return Math.round((OVER_LEAST * arrangements) / Math.log(Math.max(open - 1, 1.5)));
}

/** The moves a good line from `p` has: the one the beam finds, or what a board
 * like it takes where that is fewer, a longer line telling more of the beam
 * than of the board. */
export function arrangementLength(p: Arrangement): number {
  const { board, next } = boardsOf(p);
  const start = board(p.start, p.facing);
  const near = nearFinish(board(p.goal, null), next);
  const typical = Math.max(1, typicalLength(p));
  const open = next(start).length;
  return (
    near.get(keyOf(start.a, start.b)) ??
    beamLength({
      start: { board: start, key: keyOf(start.a, start.b) },
      next,
      width: Math.min(WIDTH, Math.ceil(TRIED / (typical * open))),
      most: typical - 1,
      near,
    }) ??
    typical
  );
}
