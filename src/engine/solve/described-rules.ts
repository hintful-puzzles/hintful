/**
 * A game's `Game.rules` from its compiled description: the game says how its
 * state reads as the description's values, how big its space is and what the
 * board deals, and the module's own `violations` and `isAnswer` do the rest
 * (`docs/rendering.md` § "Live errors are the rules'").
 */

import type { RulesOf } from "../contract/rules.ts";
import type { CellMarks, PlaceRung } from "./cell-marks.ts";
import {
  type CalloutMarks,
  describedSpace,
  type EdgeGeometry,
  type GridSpace,
  type StatedCallout,
  type Violation,
} from "./describe-runtime.ts";

/** What a compiled description module offers the rules: `Deals` is what its
 * checks take after the space, the board's clues and the variations it has
 * on, as the module declares them. */
export interface RulesModule<Deals extends readonly unknown[]> {
  readonly units: readonly string[];
  /** Which squares a link joins, where not only those side by side
   * (Spokes' king edges). */
  readonly edgeGeometry?: EdgeGeometry;
  violations(g: ArrayLike<number>, sp: GridSpace, ...deals: Deals): Violation[];
  isAnswer(g: ArrayLike<number>, sp: GridSpace, ...deals: Deals): boolean;
  /** Where the checks read the player's marks, the last of `Deals`: whether
   * they hold of a whole board. */
  marksHold?(g: ArrayLike<number>, sp: GridSpace, ...deals: Deals): boolean;
  /** Where the description states callouts, each as stated, and what each
   * marks. */
  readonly CALLOUTS?: readonly StatedCallout[];
  callouts?(
    g: ArrayLike<number>,
    sp: GridSpace,
    ...deals: Deals
  ): (CalloutMarks | null)[];
}

/** How a game's state reads as its description's board. */
export interface RulesReading<State, Deals extends readonly unknown[]> {
  /** The values, 0 where undecided ({@link RulesOf.grid}). */
  grid(state: State): Uint8Array | Uint16Array | Int16Array;
  /** The units the board has, where a variation adds one (Solo's
   * diagonals); the module's `units` when absent. */
  units?(state: State): readonly string[];
  /** What the module's checks take after the space, in its order. */
  deals(state: State): Deals;
}

/** Where the board's elements are: a grid's size, or a space the game
 * builds itself (Loopy's tiling). */
export type RulesSpace<State> =
  | {
      /** The space's width and height, and the regions a space of dealt
       * blocks has (Solo's jigsaw), as `describedSpace` takes them. */
      size(state: State): readonly [number, number, (readonly (readonly number[])[])?];
      space?: never;
    }
  | { space(state: State): GridSpace; size?: never };

/**
 * `values`, one per edge of `sp`, a line (`line`, or each value it holds of), `none` or 0 where
 * undecided, with
 * what the lines make certain of every answer read in place: an open edge at
 * a square holding the lines it `takes` holds none, and where the answer is
 * one piece (`one`), once a piece is complete, every square in it holding all
 * it takes, which can only be the answer, every open edge does. So a loop or
 * a path finished with lines elsewhere is finished as it stands, and a clue it
 * leaves short shows. Where lines leave the board (`leaves`), only a piece
 * that does so is complete: a loop is no answer there, so it finishes nothing.
 */
export function linesHeld<G extends Uint8Array | Int16Array>(
  values: G,
  sp: GridSpace,
  line: number | ((v: number) => boolean),
  none: number,
  board: {
    readonly takes: (c: number) => number;
    readonly one?: boolean;
    readonly leaves?: (c: number) => boolean;
  } = { takes: () => 2 },
): G {
  const { takes, one = true, leaves } = board;
  const n = sp.cells.length;
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const root = (c: number): number => {
    while (parent[c] !== c) c = parent[c] = parent[parent[c]];
    return c;
  };
  const isLine = typeof line === "number" ? (v: number) => v === line : line;
  const lines = new Int32Array(n);
  for (const e of sp.edges) {
    if (!isLine(values[e])) continue;
    const a = sp.edgeEnds[2 * e];
    const b = sp.edgeEnds[2 * e + 1];
    lines[a]++;
    lines[b]++;
    parent[root(a)] = root(b);
  }
  const full = (c: number): boolean => lines[c] >= takes(c);
  let complete = false;
  if (one) {
    // The pieces with a square still short of its lines.
    const short = new Set<number>();
    for (let c = 0; c < n; c++) if (lines[c] > 0 && !full(c)) short.add(root(c));
    const out = new Set<number>();
    for (let c = 0; c < n; c++) if (leaves?.(c)) out.add(root(c));
    complete = lines.some(
      (l, c) => l > 0 && !short.has(root(c)) && (out.size === 0 || out.has(root(c))),
    );
  }
  for (const e of sp.edges) {
    const x = sp.crossing[e];
    if (
      values[e] === 0 &&
      (complete ||
        (x >= 0 && isLine(values[x])) ||
        full(sp.edgeEnds[2 * e]) ||
        full(sp.edgeEnds[2 * e + 1]))
    )
      values[e] = none;
  }
  return values;
}

/**
 * The groups the walls close off on the edge values `values`: each cell's
 * group, by the least cell of it, and each group's cells in reading order,
 * by that cell. A group is the squares the edges not holding `wall` join.
 */
export function wallGroups(
  values: ArrayLike<number>,
  sp: GridSpace,
  wall: number,
): { readonly of: Int32Array; readonly cells: ReadonlyMap<number, readonly number[]> } {
  return groupsBy(sp, (e) => values[e] !== wall);
}

/** The groups the edges that `joins` says join make ({@link wallGroups}). */
function groupsBy(
  sp: GridSpace,
  joins: (e: number) => boolean,
): { readonly of: Int32Array; readonly cells: ReadonlyMap<number, readonly number[]> } {
  const n = sp.cells.length;
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const root = (c: number): number => {
    while (parent[c] !== c) c = parent[c] = parent[parent[c]];
    return c;
  };
  for (const e of sp.edges) {
    if (!joins(e)) continue;
    const [ra, rb] = [root(sp.edgeEnds[2 * e]), root(sp.edgeEnds[2 * e + 1])];
    // The least cell is the root, so a group is named the same however it
    // was joined.
    if (ra < rb) parent[rb] = ra;
    else if (rb < ra) parent[ra] = rb;
  }
  const of = new Int32Array(n);
  const cells = new Map<number, number[]>();
  for (let c = 0; c < n; c++) {
    of[c] = root(c);
    const list = cells.get(of[c]);
    if (list === undefined) cells.set(of[c], [c]);
    else list.push(c);
  }
  return { of, cells };
}

/**
 * `values`, one per edge of `sp`, `wall`, `none` or 0 where undecided, with
 * what the rules make certain of every answer read in place: an open edge
 * between two squares of one region holds none. Squares the edges with none
 * join are one region, and so are those of a group the walls close off where
 * `one` holds of its cells, which says the group is a single region whatever
 * its open edges hold (Palisade's: it holds no more squares than a region). So
 * a wall inside either already stands inside a region.
 */
export function regionsHeld<G extends Uint8Array | Int16Array>(
  values: G,
  sp: GridSpace,
  one: (group: readonly number[]) => boolean,
  wall: number,
  none: number,
): G {
  const { of, cells } = wallGroups(values, sp, wall);
  const { of: joined } = groupsBy(sp, (e) => values[e] === none);
  const held = new Map<number, boolean>();
  const isOne = (r: number): boolean => {
    const known = held.get(r);
    if (known !== undefined) return known;
    const got = one(cells.get(r) ?? []);
    held.set(r, got);
    return got;
  };
  for (const e of sp.edges) {
    if (values[e] !== 0) continue;
    const [a, b] = [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]];
    if (joined[a] === joined[b] || (of[a] === of[b] && isOne(of[a]))) values[e] = none;
  }
  return values;
}

/** The squares reached from `from` across the edges `joins` says join, or
 * `null` once `to` is among them. */
function reachedFrom(
  sp: GridSpace,
  from: number,
  joins: (e: number) => boolean,
  to = -1,
): Set<number> | null {
  const group = new Set([from]);
  for (const x of group)
    for (const e of sp.cellEdges[x]) {
      if (e < 0 || !joins(e)) continue;
      const y = sp.edgeEnds[2 * e] === x ? sp.edgeEnds[2 * e + 1] : sp.edgeEnds[2 * e];
      if (y === to) return null;
      group.add(y);
    }
  return group;
}

/**
 * What the value placed on edge `c` of marks `m` makes one region, read in
 * place as {@link regionsHeld} reads a whole board: where it is `none`, the
 * squares the edges with none join to its own; where it is `wall` and parts
 * its two squares, each side `one` holds of. Every open edge between two
 * squares of one region holds `none`, but one the board still `draws` a wall
 * on, which the player has yet to take away. Run as each value is placed, so
 * no technique is ever offered the inside of a region, and none that concludes
 * it can fire.
 */
export function opensRegions(
  one: (group: readonly number[], sp: GridSpace) => boolean,
  wall: number,
  none: number,
  draws: (edge: number) => boolean,
): PlaceRung {
  const open = (m: CellMarks, group: ReadonlySet<number>): void => {
    const { sp, grid } = m;
    for (const x of group)
      for (const e of sp.cellEdges[x])
        if (
          e >= 0 &&
          grid[e] === 0 &&
          !draws(e) &&
          group.has(sp.edgeEnds[2 * e]) &&
          group.has(sp.edgeEnds[2 * e + 1])
        )
          m.place(e, none);
  };
  return (m, c) => {
    const { sp, grid } = m;
    const [a, b] = [sp.edgeEnds[2 * c], sp.edgeEnds[2 * c + 1]];
    if (grid[c] === none) {
      const joined = reachedFrom(sp, a, (e) => grid[e] === none);
      if (joined !== null) open(m, joined);
      return;
    }
    if (grid[c] !== wall) return;
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const side = reachedFrom(sp, from, (e) => grid[e] !== wall, to);
      if (side === null) return;
      const cells = [...side].sort((x, y) => x - y);
      if (one(cells, sp)) open(m, side);
    }
  };
}

export function describedRules<State, Deals extends readonly unknown[]>(
  module: RulesModule<Deals>,
  read: RulesReading<State, Deals> & RulesSpace<State>,
): RulesOf<State> {
  const space = (s: State): GridSpace => {
    if (read.space !== undefined) return read.space(s);
    const [w, h, parts = []] = read.size(s);
    return describedSpace(
      read.units?.(s) ?? module.units,
      w,
      h,
      parts,
      module.edgeGeometry,
    );
  };
  const { marksHold } = module;
  return {
    grid: read.grid,
    violations: (s, g) => module.violations(g, space(s), ...read.deals(s)),
    isAnswer: (s, g) => module.isAnswer(g, space(s), ...read.deals(s)),
    callouts: (s) => {
      const sp = space(s);
      const found = module.callouts?.(read.grid(s), sp, ...read.deals(s)) ?? [];
      return { w: sp.w, stated: module.CALLOUTS ?? [], found };
    },
    ...(marksHold === undefined
      ? {}
      : {
          marksHold: (s: State, g: ArrayLike<number>) =>
            marksHold(g, space(s), ...read.deals(s)),
        }),
  };
}
