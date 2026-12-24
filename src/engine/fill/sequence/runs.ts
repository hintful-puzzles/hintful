/**
 * The runs of a board numbered along one path, as a hint reasons about them: a
 * run is the missing numbers between two placed ones. How far each square is
 * from a run's reach, the squares no other run comes to, and the routes a run
 * could take through the empty squares. None of this is a formula over one
 * square, so it is the planner's own.
 */

import { onLine, type PathRead, stepDistance } from "./premises.ts";
import { NOWHERE, numberAt, type SequenceFacts } from "./sequence.ts";

/** A run of missing numbers, `lo` to `hi`, and the placed numbers either side,
 * absent at an end of the path. */
export interface Run {
  readonly lo: number;
  readonly hi: number;
  readonly a: { readonly m: number; readonly cell: number } | null;
  readonly b: { readonly m: number; readonly cell: number } | null;
}

/** Every run of missing numbers on the board. */
export function runsOf(b: PathRead): Run[] {
  const { last } = b.f;
  const at = (m: number) => ({ m, cell: b.positions[m] });
  const out: Run[] = [];
  for (let n = 1; n <= last; n++) {
    if (b.positions[n] !== NOWHERE) continue;
    const lo = n;
    while (n + 1 <= last && b.positions[n + 1] === NOWHERE) n++;
    out.push({
      lo,
      hi: n,
      a: lo > 1 ? at(lo - 1) : null,
      b: n < last ? at(n + 1) : null,
    });
  }
  return out;
}

export const runWith = (b: PathRead, n: number): Run | null =>
  runsOf(b).find((r) => r.lo <= n && n <= r.hi) ?? null;

/**
 * How many steps too far `cell` is for any number of `run` to stand on, by
 * straight reach: a number there must be within as many steps of each end as
 * they are apart, so the steps to both ends together may be at most the gap.
 * At most zero means the run reaches it.
 */
export function runShortfall(f: SequenceFacts, run: Run, cell: number): number {
  const d = (end: { readonly cell: number }) => stepDistance(f, cell, end.cell);
  if (run.a && run.b) return d(run.a) + d(run.b) - (run.b.m - run.a.m);
  if (run.a) return d(run.a) - (run.hi - run.a.m);
  if (run.b) return d(run.b) - (run.b.m - run.lo);
  return Number.NEGATIVE_INFINITY;
}

/**
 * The empty squares only `run` can reach, by straight reach: every other run
 * falls short of each. Nothing but this run can fill them, so its route must
 * take them all.
 */
export function mustVisit(b: PathRead, run: Run): number[] {
  const others = runsOf(b).filter((r) => r.lo !== run.lo);
  return b.empty.filter(
    (c) =>
      runShortfall(b.f, run, c) <= 0 &&
      others.every((r) => runShortfall(b.f, r, c) > 0),
  );
}

/** The longest run a step places whole: past it a unique route is rare, and a
 * sentence claiming one would ask the player to check too much. */
export const WHOLE_RUN_MAX = 8;

/** The squares each square is linked to by `links`, by their edges. */
function tiesOf(f: SequenceFacts, links: readonly number[]): number[][] {
  const out: number[][] = Array.from({ length: f.w * f.h }, () => []);
  for (const e of links) {
    const [a, b] = f.links.get(e) ?? [];
    if (a === undefined || b === undefined) continue;
    out[a].push(b);
    out[b].push(a);
  }
  return out;
}

/** What the squares' links ask of a route, `path` the squares it has so far and
 * `numberOf` the number its `k`th takes. */
function linkRule(
  { f, values }: PathRead,
  ties: readonly (readonly number[])[],
  path: readonly number[],
  numberOf: (k: number) => number,
) {
  /** The empty squares the `k`th square, `c`, is linked to but the one before it:
   * the route goes on to the one there is. */
  const onward = (c: number, k: number): number[] =>
    ties[c].filter((p) => p !== path[k - 1] && numberAt(values, f, p) === 0);
  /** Whether square `c`, `k`th on the route and entered from `from`, can keep its
   * links, and `from` its own: one to a number leads to the next or the one
   * before, and one to an empty square is how it was entered or how it is left. */
  const keepsLinks = (c: number, k: number, from: number): boolean => {
    if (k > 0 && onward(from, k - 1).some((p) => p !== c)) return false;
    const others = ties[c].filter((p) => p !== from);
    if (others.length > 1) return false;
    return others.every((p) => {
      const m = numberAt(values, f, p);
      return m > 0 ? Math.abs(m - numberOf(k)) === 1 : !path.includes(p);
    });
  };
  return { onward, keepsLinks };
}

/** Past this many search steps a route count gives up, and says "not one". */
const ROUTE_SEARCH_LIMIT = 200_000;

/**
 * The routes `run` could take through empty squares, one square per number,
 * from the placed number at one end to the one at the other, taking in every
 * square of `must`, and keeping each number with an arrow on its line. Stops at
 * `limit`: two answers "is there exactly one?", more lists them all when there
 * are few. `null` when the search gives up first. Without `onArrows`, the
 * arrows are ignored: whether they are what makes a route the only one. It
 * keeps to `links` alone of the board's, by their edges, and to none of them
 * where none is given: a square of the route with a link has it on the route.
 */
export function runRoutes(
  b: PathRead,
  run: Run,
  must: readonly number[],
  {
    limit = 2,
    onArrows = true,
    links = [],
  }: {
    readonly limit?: number;
    readonly onArrows?: boolean;
    readonly links?: readonly number[];
  } = {},
): number[][] | null {
  const { f, values } = b;
  const ties = tiesOf(f, links);
  const len = run.hi - run.lo + 1;
  // Walk from a placed end; with none, there is nothing to anchor a route to.
  const forward = run.a !== null;
  const anchor = run.a ?? run.b;
  if (!anchor) return null;
  const numberOf = (k: number) => (forward ? run.lo + k : run.hi - k);
  const far = forward ? run.b : run.a;
  const mustSet = new Set(must);
  const found: number[][] = [];
  const path: number[] = [];
  const used = new Set<number>();
  let steps = 0;
  const { onward, keepsLinks } = linkRule(b, ties, path, numberOf);
  /** Whether square `c` could be the route's `k`th, its links aside. It must still
   * be able to reach the far end in the numbers left, so the last is beside it. */
  const mayTake = (c: number, k: number): boolean => {
    if (!f.open(c) || numberAt(values, f, c) !== 0 || used.has(c)) return false;
    const arrow = onArrows ? b.arrows[numberOf(k)] : NOWHERE;
    if (arrow !== NOWHERE && !onLine(f, arrow, c)) return false;
    return !far || stepDistance(f, c, far.cell) <= len - k;
  };
  const dfs = (from: number, k: number): boolean => {
    if (++steps > ROUTE_SEARCH_LIMIT) return false;
    if (k === len) {
      if (onward(from, k - 1).length > 0) return true;
      if ([...mustSet].some((c) => !used.has(c))) return true;
      found.push(forward ? [...path] : [...path].reverse());
      return found.length < limit;
    }
    for (const c of f.steps[from]) {
      if (!mayTake(c, k) || !keepsLinks(c, k, from)) continue;
      path.push(c);
      used.add(c);
      const go = dfs(c, k + 1);
      path.pop();
      used.delete(c);
      if (!go) return false;
    }
    return true;
  };
  const finished = dfs(anchor.cell, 0);
  if (!finished && found.length < limit) return null;
  return found;
}

/** How many of a run's routes the gap check will weigh one by one. */
const ROOM_ROUTES_MAX = 24;

/**
 * The one route for `run` that leaves a neighboring run a way through, when
 * every other route would leave it none: the gap a player sees when a run
 * turned the wrong way would strand the squares another run needs. The other
 * run is one whose reach meets a square of this run's routes; it needs only
 * *a* route in the squares left, so the claim is exactly that the rest leave it
 * none. `null` when no single run makes the choice, or when the routes are too
 * many to weigh.
 */
export function leavesRoom(
  b: PathRead,
  run: Run,
  reread: (values: Int16Array) => PathRead,
): { route: number[]; other: Run } | null {
  const routes = runRoutes(b, run, [], { limit: ROOM_ROUTES_MAX + 1 });
  if (!routes || routes.length < 2 || routes.length > ROOM_ROUTES_MAX) return null;
  const squares = new Set(routes.flat());
  const neighbors = runsOf(b).filter(
    (r) =>
      r.lo !== run.lo &&
      r.hi - r.lo + 1 <= WHOLE_RUN_MAX &&
      [...squares].some((c) => runShortfall(b.f, r, c) <= 0),
  );
  for (const other of neighbors) {
    const fits = routes.filter((route) => {
      const values = Int16Array.from(b.values);
      route.forEach((c, k) => {
        values[c] = run.lo + k;
      });
      const found = runRoutes(reread(values), other, [], { limit: 1 });
      return found === null || found.length > 0;
    });
    // `null` above counts as fitting: a search that gave up has shown nothing.
    if (fits.length === 1) return { route: fits[0], other };
  }
  return null;
}
