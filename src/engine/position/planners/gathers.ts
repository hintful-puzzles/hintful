/**
 * The planner `gathers`: a regular solid rolled over the tiling its faces
 * tile, which gathers a layer of paint off the tiles onto its faces (Cube).
 * The face that comes down swaps paint with the tile it lands on, unless
 * every face is painted already. The search and the legs it is told in are
 * the hand-written Cube's (`solver.ts` and `hint.ts`), moved.
 *
 * **A position is the tile the solid stands on, which of its face places
 * carry paint, and which tiles do.** The solid sits on a tile of a given
 * shape in one pose whatever face is down, and a roll only carries each
 * face's paint to another place on it, so which physical face is where is no
 * part of the position. Each roll is a destination and a permutation of the
 * face places, read off the solid's geometry (`rollTables`), as the
 * description's dealt tables are.
 *
 * **The search plays its own rolls on packed words**, as `pushes` makes its
 * own pushes: the compiled roll costs 2.3 to 6.6 times as much over a search
 * (`free-form-games-from-their-descriptions` design § "The roll `gathers`
 * plays (task 3.1)"), a copy of every tile a roll. `agrees` holds the two to
 * one board at every hint.
 *
 * **Every hinted roll lowers one number, so a hint asked again after any roll
 * cannot go round in circles** (docs/hints-search.md § "Recompute-stable
 * plans"). Picking a tile's paint up lowers the count of painted tiles by one
 * and putting paint down raises it, and many boards cannot be finished
 * without putting some down, so the count alone is no such number. The number
 * is {@link potential}: the least, over a window of targets a few tiles below
 * the count, of `ROLLS_PER_TILE` for each tile still painted at the target
 * plus the rolls to reach it, where the line to a target may put paint down
 * but never more than the window above the target. A roll along the line to
 * the target that sets the least lowers the rolls to that target by one, and
 * that target is still in the window of the position it leads to, because the
 * line never rises past it; so the number falls by at least one. The proof
 * needs every line to be a shortest one, which the breadth-first search gives.
 *
 * **The hint is the whole plan, told in legs**, each ending with the roll
 * that picks a tile up. That tile is the leg's goal, outlined on every roll
 * that works toward it (docs/hints-search.md § "Hold a stable subgoal"), and
 * the step counter says how far through a leg a roll is. What beginners get
 * wrong is that the face which lands on a tile is the one that swaps paint
 * with it, so a solid rolled straight onto a painted tile can arrive painted
 * side down and pick nothing up, and one rolled across plain tiles puts its
 * paint down: the facts say both where the line meets them, each checked on
 * the board the roll is made from.
 */

import type { MoveTarget } from "../../contract/types.ts";
import { hashWords, PositionStore } from "../../hint/position-store.ts";
import type { SearchOutcome } from "../../hint/search-outcome.ts";
import { searchRefusal, solveBySearch } from "../../hint/search-outcome.ts";
import { beamLength, keyOfWords, type Reached } from "../../solve/beam.ts";
import { perBoard } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import { rollTables, type SolidTiled } from "../rolls.ts";
import { SOLIDS } from "../solids.ts";
import { SIDE_WAYS } from "../tiling.ts";
import { type Builder, parOf } from "./planner.ts";

/** The move `gathers` plans, the game's one: its binders, the tile the solid
 * rolls from (`at`) and the side it crosses (`toward`); the layers of the
 * painted tiles (`layer`, a `tiling` draw's), of the solid's tile (`solid`)
 * and of its painted faces (`faces`); and the positions one request may
 * store, across every search it runs. */
export interface GathersMove {
  readonly gathers: string;
  readonly at: string;
  readonly toward: string;
  readonly layer: string;
  readonly solid: string;
  readonly faces: string;
  readonly budget: number;
}

/** What the planner says of a roll, as the facts of the `gathers` planner
 * (`planners.ts`) hold them. */
interface GathersFacts {
  readonly left: number;
  readonly lands: "none" | "up" | "down";
  readonly goal: readonly number[];
  readonly comesRound: boolean;
  readonly forced: boolean;
  readonly again: "none" | "another" | "later";
  readonly continues: boolean;
}

/** A roll, by the side it crosses. */
type Roll = number;

/**
 * What one roll does, for every tile: `dest[t * W + r]` is the tile rolling
 * across side `r` lands on (-1 off the tiling), and the paint on face place
 * `i` afterwards is what place `perm[(t * W + r) * nfaces + i]` held before,
 * `W` the ways a tile has sides.
 */
interface Rolls {
  readonly nfaces: number;
  readonly ntiles: number;
  /** The face place resting on the tile, which swaps paint with it. */
  readonly bottom: number;
  readonly dest: Int32Array;
  readonly perm: Int8Array;
}

const WAYS = SIDE_WAYS.length;

/** The rolls of a solid over its tiling, packed from its roll tables. */
const packedRolls = perBoard((tiled: SolidTiled): Rolls => {
  const table = rollTables(tiled.tiles, tiled.solid);
  const nfaces = tiled.solid.nfaces;
  const ntiles = tiled.tiles.length;
  const dest = new Int32Array(ntiles * WAYS).fill(-1);
  const perm = new Int8Array(ntiles * WAYS * nfaces);
  for (let t = 0; t < ntiles; t++) {
    for (let r = 0; r < WAYS; r++) {
      dest[t * WAYS + r] = table.dest[t][r];
      table.source[t][r].forEach((j, i) => {
        perm[(t * WAYS + r) * nfaces + i] = j;
      });
    }
  }
  return { nfaces, ntiles, bottom: table.down, dest, perm };
});

// --- positions --------------------------------------------------------

/**
 * A position packed into words: the tile and the count of painted tiles in
 * the first, the painted face places as a mask in the second, and the painted
 * tiles as a bit set in the rest.
 */
class Packer {
  readonly words: number;
  readonly buf: Int32Array;
  /**
   * The paint beyond a solid's worth, negative where there is too little:
   * painted tiles number this many exactly where every face is painted, since
   * a roll neither makes nor loses paint. A dealt board has none.
   */
  spare = 0;

  constructor(readonly rolls: Rolls) {
    this.words = 2 + Math.ceil(rolls.ntiles / 32);
    this.buf = new Int32Array(this.words);
  }

  /** The position `p` holds, into `buf`. */
  pack(p: Layers, how: GathersMove): void {
    const buf = this.buf;
    buf.fill(0);
    let painted = 0;
    p[how.layer].forEach((b, t) => {
      if (!b) return;
      painted++;
      buf[2 + (t >> 5)] |= 1 << (t & 31);
    });
    const at = p[how.solid].indexOf(1);
    if (at < 0) throw new Error("gathers: no tile holds the solid");
    buf[0] = at | (painted << 16);
    let faces = 0;
    p[how.faces].forEach((f, i) => {
      if (!f) return;
      faces++;
      buf[1] |= 1 << i;
    });
    this.spare = painted + faces - this.rolls.nfaces;
  }

  /** The painted tiles at which the board is finished, the fewest it can
   * have. */
  get floor(): number {
    return Math.max(0, this.spare);
  }

  /**
   * Into `buf`, the position rolling across side `r` from `from` leads to, or
   * false where the roll leaves the tiling. A solid with every face painted
   * swaps no paint.
   */
  roll(from: Int32Array, r: Roll): boolean {
    const { dest, perm, nfaces, bottom } = this.rolls;
    const t = tileOf(from);
    const to = dest[t * WAYS + r];
    if (to < 0) return false;
    const buf = this.buf;
    for (let k = 2; k < this.words; k++) buf[k] = from[k];
    let painted = paintedOf(from);
    let faces = 0;
    const base = (t * WAYS + r) * nfaces;
    for (let i = 0; i < nfaces; i++)
      if (from[1] & (1 << perm[base + i])) faces |= 1 << i;
    if (painted > this.spare) {
      const word = 2 + (to >> 5);
      const bit = 1 << (to & 31);
      const tile = (buf[word] & bit) !== 0;
      const face = (faces & (1 << bottom)) !== 0;
      if (tile !== face) {
        buf[word] ^= bit;
        faces ^= 1 << bottom;
        painted += tile ? -1 : 1;
      }
    }
    buf[0] = to | (painted << 16);
    buf[1] = faces;
    return true;
  }
}

/** The painted tiles a packed position has. */
const paintedOf = (words: Int32Array): number => words[0] >>> 16;
/** The tile a packed position's solid stands on. */
const tileOf = (words: Int32Array): number => words[0] & 0xffff;
/** Whether tile `t` of a packed position is painted. */
const paintedAt = (words: Int32Array, t: number): boolean =>
  (words[2 + (t >> 5)] & (1 << (t & 31))) !== 0;

// --- the search -------------------------------------------------------

/** What is left of a request's allowance; a search draws on it. */
interface Allowance {
  left: number;
}

/**
 * The shortest line from `start` to a position with at most `target` painted
 * tiles, never passing one with more than `ceiling`, and shorter than `limit`
 * rolls; null where there is none so short, and "spent" where the allowance
 * ran out first.
 */
function reach(
  packer: Packer,
  start: Int32Array,
  target: number,
  ceiling: number,
  limit: number,
  allowance: Allowance,
): Roll[] | null | "spent" {
  const store = new PositionStore(packer.words);
  store.add(start, hashWords(start, 0, packer.words), -1, -1, 0);
  const node = new Int32Array(packer.words);
  let from = 0;
  for (let depth = 1; depth < limit && from < store.count; depth++) {
    const until = store.count;
    for (let ni = from; ni < until; ni++) {
      store.read(ni, node);
      for (let r = 0; r < WAYS; r++) {
        if (!packer.roll(node, r)) continue;
        const painted = paintedOf(packer.buf);
        if (painted > ceiling) continue;
        const hash = hashWords(packer.buf, 0, packer.words);
        if (store.find(packer.buf, hash) >= 0) continue;
        if (--allowance.left < 0) return "spent";
        const added = store.add(packer.buf, hash, ni, r, depth);
        if (painted <= target) return store.lineTo(added);
      }
    }
    from = until;
  }
  return null;
}

/**
 * Rolls a painted tile is worth: more than any line to the next tile takes,
 * so that a position always has a target that lowers the {@link potential}.
 * The longest such line measured 2026-10-16 was 23 rolls, on the
 * icosahedron's last tile.
 */
const ROLLS_PER_TILE = 64;

/**
 * How far below the count of painted tiles a target may lie, by solid (in
 * {@link SOLIDS}' order); a line to a target may put paint down until the
 * count is this far above it. On the tetrahedron and the cube the window
 * reaches the finished board, so the line is a shortest solution. A wider
 * window gives shorter plans and costs searches far larger. Measured
 * 2026-10-16 over six boards a preset, a request stored at most 434,000
 * positions on the octahedron at 5, where 6 took 1.7 million for plans a roll
 * or two shorter, and 41,000 on the icosahedron at 3, where 4 ran past two
 * million. It is the solid's, not a game's: any game rolling it searches as
 * far.
 */
const WINDOW: readonly number[] = [4, 6, 5, 3];

/**
 * The number every hinted roll lowers (see the header), and the line to the
 * target that sets it: empty where no target in the window lowers it, or where
 * the board is finished.
 */
function potential(
  packer: Packer,
  start: Int32Array,
  window: number,
  allowance: Allowance,
): { value: number; line: Roll[] } | "spent" {
  const painted = paintedOf(start);
  let best = { value: ROLLS_PER_TILE * painted, line: [] as Roll[] };
  for (
    let target = painted - 1;
    target >= Math.max(packer.floor, painted - window);
    target--
  ) {
    const limit = best.value - ROLLS_PER_TILE * target;
    const line = reach(packer, start, target, target + window, limit, allowance);
    if (line === "spent") return "spent";
    if (line) best = { value: ROLLS_PER_TILE * target + line.length, line };
  }
  return best;
}

/**
 * Whether some painted tile can be picked up from `start` without putting any
 * paint down first: a search of the rolls that change no paint, ending at the
 * first that picks some up. Every position on the way has the same paint on
 * the tiling, so it is the tile and the face places alone, and the search is
 * exhaustive.
 */
function canCollectWithoutDropping(packer: Packer, start: Int32Array): boolean {
  const painted = paintedOf(start);
  if (painted === 0) return false;
  const store = new PositionStore(packer.words);
  store.add(start, hashWords(start, 0, packer.words), -1, -1, 0);
  const node = new Int32Array(packer.words);
  for (let ni = 0; ni < store.count; ni++) {
    store.read(ni, node);
    for (let r = 0; r < WAYS; r++) {
      if (!packer.roll(node, r)) continue;
      const after = paintedOf(packer.buf);
      if (after < painted) return true;
      if (after > painted) continue;
      const hash = hashWords(packer.buf, 0, packer.words);
      if (store.find(packer.buf, hash) < 0) store.add(packer.buf, hash, ni, r, 0);
    }
  }
  return false;
}

/** Whether roll `i` of a line that passes `at` picks up paint. */
const collectsAt = (at: readonly Int32Array[], i: number): boolean => {
  const dest = tileOf(at[i + 1]);
  return paintedAt(at[i], dest) && !paintedAt(at[i + 1], dest);
};

/** Whether the line picks up again the tile roll `i` puts paint on, and with
 * which face: which face is in each place on the solid is carried through each
 * roll by the permutation, which tells one face from another. */
function pickedUpAgain(
  { nfaces, bottom, perm }: Packer["rolls"],
  line: readonly Roll[],
  at: readonly Int32Array[],
): (i: number) => GathersFacts["again"] {
  const faces: number[][] = [Array.from({ length: nfaces }, (_, i) => i)];
  line.forEach((r, i) => {
    const placed = faces[i];
    const base = (tileOf(at[i]) * WAYS + r) * nfaces;
    faces.push(placed.map((_, k) => placed[perm[base + k]]));
  });
  return (i) => {
    for (let j = i + 1; j < line.length; j++) {
      if (tileOf(at[j + 1]) !== tileOf(at[i + 1])) continue;
      if (collectsAt(at, j))
        return faces[j + 1][bottom] === faces[i + 1][bottom] ? "later" : "another";
    }
    return "none";
  };
}

/** Whether some roll from `p` lands on `goal`, and every such roll lands a
 * painted face on it, which picks nothing up. */
function landsPainted(packer: Packer, p: Int32Array, goal: number): boolean {
  let lands = false;
  for (let r = 0; r < WAYS; r++) {
    if (!packer.roll(p, r) || tileOf(packer.buf) !== goal) continue;
    if (!paintedAt(packer.buf, goal)) return false;
    lands = true;
  }
  return lands;
}

/** Throws where the compiled move and the planner's own rolls differ on
 * `base`, packed as `here`: which rolls there are, or what one of them
 * leaves. */
function assertAgrees<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  packer: Packer,
  here: Int32Array,
  how: GathersMove,
  base: P,
  rules: PositionRules<P, M, D>,
  moveOf: (t: number, r: Roll) => M,
): void {
  const t = tileOf(here);
  const sides = (m: M) =>
    (m as unknown as Readonly<Record<string, number>>)[how.toward];
  const theirs = rules.moves(base, how.gathers).map(sides).sort();
  const ours: Roll[] = [];
  for (let r = 0; r < WAYS; r++) if (packer.roll(here, r)) ours.push(r);
  if (theirs.join() !== ours.join())
    throw new Error(`gathers: the compiled ${how.gathers} allows other rolls`);
  const played = new Packer(packer.rolls);
  for (const r of ours) {
    played.pack(rules.play(base, moveOf(t, r)), how);
    packer.roll(here, r);
    if (played.buf.some((w, k) => w !== packer.buf[k]))
      throw new Error(`gathers: the compiled ${how.gathers} leaves another board`);
  }
}

/** The positions a line passes, the first `from`. */
function positionsOf(
  packer: Packer,
  from: Int32Array,
  line: readonly Roll[],
): Int32Array[] {
  const out = [from];
  for (const r of line) {
    packer.roll(out[out.length - 1], r);
    out.push(packer.buf.slice());
  }
  return out;
}

/** The boards kept at each roll in the search for a par. */
const BEAM = 200;

/** The positions one roll from `at`, by how much paint is left to pick up. */
function rolled(packer: Packer, at: Int32Array): Reached<Int32Array>[] {
  const out: Reached<Int32Array>[] = [];
  for (let r = 0; r < WAYS; r++) {
    if (!packer.roll(at, r)) continue;
    const words = packer.buf.slice();
    const left = paintedOf(words) - packer.floor;
    out.push({ key: keyOfWords(words), left, board: () => words });
  }
  return out;
}

/** What a plan from `here` gives to aim at. A search that reaches the finish at
 * once finds a shortest line. Each further one it is joined of adds rolls, 8%
 * on the octahedron and 51% on the icosahedron (2026-12-30), so there it is the
 * line a beam finds, where that is shorter. */
function aimsOf(
  packer: Packer,
  here: Int32Array,
  plan: {
    readonly line: readonly Roll[];
    readonly finished: boolean;
    readonly searches: number;
  },
): MoveTarget | null {
  const own = plan.finished ? plan.line.length : null;
  if (own !== null && plan.searches === 1) return { moves: own, proved: true };
  const found = beamLength<Int32Array>({
    start: { board: here, key: keyOfWords(here) },
    next: (at) => rolled(packer, at),
    width: BEAM,
    most: ROLLS_PER_TILE * packer.rolls.nfaces,
  });
  return parOf(found === null || own === null ? (found ?? own) : Math.min(found, own));
}

/** The planner of board `base`, whose solid and tiles `tiled` gives. */
export function gatherer<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(how: GathersMove, tiled: SolidTiled, base: P, rules: PositionRules<P, M, D>) {
  const packer = new Packer(packedRolls(tiled));
  const window = WINDOW[SOLIDS.indexOf(tiled.solid)];
  packer.pack(base, how);
  const here = packer.buf.slice();

  /** The rolls that finish the board from here, made of the line to each
   * position's target in turn, and whether they reach the finish. Where the
   * allowance runs out after the first line, or no target lowers the
   * potential, the plan stops there, and the next request carries on from
   * wherever the player is. */
  const planned = (): { line: Roll[]; finished: boolean; searches: number } => {
    const [allowance, at] = [{ left: how.budget }, here.slice()];
    const legs: (readonly Roll[])[] = [];
    while (paintedOf(at) > packer.floor) {
      const next = potential(packer, at, window, allowance);
      if (next === "spent" || next.line.length === 0) break;
      for (const r of next.line) {
        packer.roll(at, r);
        at.set(packer.buf);
      }
      legs.push(next.line);
    }
    const [line, searches] = [legs.flat(), legs.length];
    return { line, finished: paintedOf(at) <= packer.floor, searches };
  };

  /** The compiled move rolling across side `r` from tile `t`. */
  const moveOf = (t: number, r: Roll): M =>
    ({ move: how.gathers, [how.at]: t, [how.toward]: r }) as unknown as M;

  /** The line from the board to the finish, for Solve; out of reach where the
   * plan stops short of it, since a solution that leaves paint on the tiling
   * is no solution. Never "lost", which nothing here could prove. */
  const find = (): SearchOutcome<M> => {
    const { line, finished } = planned();
    if (!finished) return { kind: "out-of-reach" };
    const at = positionsOf(packer, here, line);
    return { kind: "found", line: line.map((r, i) => moveOf(tileOf(at[i]), r)) };
  };

  /**
   * The plan from the board, each roll told against the tile its leg picks
   * up; out of reach where it stops before its first roll. Every fact states
   * only what it has checked:
   *
   * - `lands`: `up` where the tile the roll lands on was painted and is plain
   *   after, `down` where it was plain and is painted after;
   * - `forced`, of a roll that puts paint down: no tile can be picked up from
   *   here without doing so (exhaustive);
   * - `again`, of one that puts paint down: whether the line picks that tile up
   *   again, with another face or the same one;
   * - `goal`: the leg's painted tile, where it is not the one the roll lands
   *   on;
   * - `comesRound`: a roll from here reaches the goal, and every one that does
   *   lands a painted face on it.
   */
  const plan = ():
    | { kind: "planned"; line: M[]; facts: GathersFacts[] }
    | { kind: "out-of-reach" } => {
    const { line, finished } = planned();
    if (line.length === 0 && !finished) return { kind: "out-of-reach" };
    const at = positionsOf(packer, here, line);
    const dest = (i: number): number => tileOf(at[i + 1]);
    const collects = (i: number): boolean => collectsAt(at, i);
    const againOf = pickedUpAgain(packer.rolls, line, at);
    const facts: GathersFacts[] = [];
    let legStart = 0;
    for (let i = 0; i < line.length; i++) {
      // The leg's goal is the tile its last roll picks up, carried across
      // every roll of the leg rather than re-derived from where the solid is.
      let end = i;
      while (end < line.length - 1 && !collects(end)) end++;
      const goal = dest(end);
      // A leg that puts paint on the tile it then picks up works toward a
      // tile still plain, which no outline can call the painted one; and a
      // roll onto the goal itself would ring and outline one tile.
      const aim = paintedAt(at[i], goal) && dest(i) !== goal ? goal : null;
      const was = paintedAt(at[i], dest(i));
      const now = paintedAt(at[i + 1], dest(i));
      const lands = was && !now ? "up" : !was && now ? "down" : "none";
      facts.push({
        left: paintedOf(at[i + 1]),
        lands,
        goal: aim === null ? [] : [aim],
        comesRound:
          lands === "none" && aim !== null && landsPainted(packer, at[i], aim),
        forced: lands === "down" && !canCollectWithoutDropping(packer, at[i]),
        again: lands === "down" ? againOf(i) : "none",
        continues: i > legStart,
      });
      if (collects(i)) legStart = i + 1;
    }
    return {
      kind: "planned",
      line: line.map((r, i) => moveOf(tileOf(at[i]), r)),
      facts,
    };
  };

  const agrees = (): void => assertAgrees(packer, here, how, base, rules, moveOf);

  return { find, plan, aims: () => aimsOf(packer, here, planned()), agrees };
}

/** The hint is the plan told in legs; Solve is the whole plan, where it
 * reaches the finish. */
export const gathersPlanner: Builder<GathersMove> = (cx, how) => {
  const { tiledOf } = cx;
  if (tiledOf === null) throw new Error("position: gathers, and no tiling");
  const on = (s: Parameters<typeof cx.rulesOf>[0]) =>
    gatherer(how, tiledOf(s), s.position, cx.rulesOf(s));
  return {
    finds: true,
    aims: (dealt) => on(dealt).aims(),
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
