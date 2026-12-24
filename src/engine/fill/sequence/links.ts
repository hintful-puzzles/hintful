/**
 * What a hint reads of the links a board numbered along one path is dealt
 * (`play.sequence.links`): the path steps between a link's two squares, so a
 * placed number's link leads to the number before or after it, and a square
 * with two links is entered and left by them. Why a link's other square is one
 * and not the other, and which links a step rests on.
 */

import {
  allows,
  type PathRead,
  type Placed,
  premisesOf,
  squaresMeeting,
  stepDistance,
} from "./premises.ts";
import { type Run, runRoutes } from "./runs.ts";
import { NOWHERE, numberAt } from "./sequence.ts";

/** Why the square a placed number `m` is linked to holds the number on one
 * side of it and not the one on the other, `other`. */
export type LinkedWhy =
  /** `m` is an end of the path, which has no number beyond it. */
  | { readonly why: "end" }
  /** `other`, which is `q`, is placed at `cell`. */
  | { readonly why: "placed"; readonly q: number; readonly cell: number }
  /** The square is too far from number `q`, at `cell`, to be `other`. */
  | { readonly why: "far"; readonly q: number; readonly cell: number }
  /** The links run on through `chain`, more squares than the `missing` numbers
   * before the next placed one on `other`'s side. */
  | {
      readonly why: "room";
      readonly chain: readonly number[];
      readonly missing: number;
    }
  /** The links lead on, through `chain`, to number `q` at `cell`. */
  | {
      readonly why: "leads";
      readonly q: number;
      readonly cell: number;
      readonly chain: readonly number[];
    };

/** A square a placed number is linked to: the number, where it is, and why. */
export interface Linked {
  readonly m: number;
  readonly at: number;
  readonly why: LinkedWhy;
}

/** The empty squares the links lead through from `cell`, not back to `from`,
 * and the numbered square they end at, {@link NOWHERE} where they end at
 * none. */
function chainFrom(
  b: PathRead,
  from: number,
  cell: number,
): { squares: number[]; end: number } {
  const squares: number[] = [];
  let was = from;
  let at = cell;
  while (numberAt(b.values, b.f, at) === 0) {
    squares.push(at);
    const next = b.f.ties[at].find((p) => p !== was);
    // Round in a ring only where the links are no path's.
    if (next === undefined || squares.includes(next)) return { squares, end: NOWHERE };
    was = at;
    at = next;
  }
  return { squares, end: at };
}

/** Why `n` is what a number linked to `cell` leaves it, said the simplest way
 * there is, or `null` where no one fact on the board says it. */
export function whyLinked(b: PathRead, n: number, cell: number): Linked | null {
  const ranks = ["end", "placed", "leads", "far", "room"] as const;
  const found = b.f.ties[cell].flatMap((at) => {
    const m = numberAt(b.values, b.f, at);
    if (Math.abs(m - n) !== 1 || m === 0) return [];
    const why = whyNotOther(b, m, 2 * m - n, cell, at);
    return why === null ? [] : [{ m, at, why }];
  });
  found.sort((x, y) => ranks.indexOf(x.why.why) - ranks.indexOf(y.why.why));
  return found[0] ?? null;
}

/** Why `other`, the number on one side of `m` at `at`, is not in `cell`. */
function whyNotOther(
  b: PathRead,
  m: number,
  other: number,
  cell: number,
  at: number,
): LinkedWhy | null {
  const { last } = b.f;
  if (other < 1 || other > last) return { why: "end" };
  if (b.positions[other] !== NOWHERE)
    return { why: "placed", q: other, cell: b.positions[other] };
  const dir = other - m;
  const { squares: chain, end } = chainFrom(b, at, cell);
  if (end !== NOWHERE) {
    const q = numberAt(b.values, b.f, end);
    // It counts away from `other` all the way, or the board is wrong.
    if ((q - m) * dir < 0) return { why: "leads", q, cell: end, chain };
  }
  let q = other + dir;
  while (q >= 1 && q <= last && b.positions[q] === NOWHERE) q += dir;
  const placed = q >= 1 && q <= last;
  if (placed && stepDistance(b.f, cell, b.positions[q]) > Math.abs(q - other))
    return { why: "far", q, cell: b.positions[q] };
  const missing = Math.abs(q - m) - 1;
  return chain.length > missing ? { why: "room", chain, missing } : null;
}

/** As few of the board's links as `holds` still holds of, each tried in turn:
 * the ones a step rests on. */
export function fewestLinks(
  links: readonly number[],
  holds: (kept: readonly number[]) => boolean,
): number[] {
  let kept = [...links];
  for (const e of links) {
    const fewer = kept.filter((x) => x !== e);
    if (holds(fewer)) kept = fewer;
  }
  return kept;
}

/** The one route `run` could take keeping to the board's links, with the links
 * that leave only it; `null` where there are more. */
export function linkedRoute(
  b: PathRead,
  run: Run,
): { route: number[]; links: number[] } | null {
  const only = (links: readonly number[]): number[] | null => {
    const routes = runRoutes(b, run, [], { links });
    return routes?.length === 1 ? routes[0] : null;
  };
  const all = [...b.f.links.keys()];
  const route = only(all);
  if (route === null) return null;
  return { route, links: fewestLinks(all, (kept) => only(kept) !== null) };
}

/** Why `n` has only one square, by the links of the others it could be in. */
export interface Turned {
  /** The placed numbers it is measured from, as few as say it. */
  readonly bounds: readonly Placed[];
  /** The other squares within their reach. */
  readonly wrong: readonly number[];
}

/** Whether a link of the empty square `e` leads where the path could not go
 * if `n` were in it: to a square that holds neither number beside `n`, or is
 * too far from the placed numbers to, or with more links than it has sides to
 * give them. */
function leadsWrong(b: PathRead, n: number, e: number): boolean {
  const { last } = b.f;
  const sides = [n - 1, n + 1].filter((m) => m >= 1 && m <= last);
  const open = sides.filter((m) => b.positions[m] === NOWHERE);
  const away = b.f.ties[e].filter((t) => !sides.some((m) => b.positions[m] === t));
  const could = (t: number, m: number): boolean =>
    numberAt(b.values, b.f, t) === 0 &&
    premisesOf(b, m).every((p) => p.cell === null || allows(b, p, t));
  // Each link takes a side of its own.
  const given = ([t, ...rest]: readonly number[], left: readonly number[]): boolean =>
    t === undefined ||
    left.some(
      (m) =>
        could(t, m) &&
        given(
          rest,
          left.filter((x) => x !== m),
        ),
    );
  return !given(away, open);
}

/** Why `n` can only be in `cell`, where each other square within reach of the
 * placed numbers either side of it has a link that leads the wrong way;
 * `null` where that is not why. */
export function whyTurned(b: PathRead, n: number, cell: number): Turned | null {
  const near = premisesOf(b, n).filter((p): p is Placed => p.cell !== null);
  // The nearer number first, and alone where it is enough.
  const [first] = [...near].sort((x, y) => x.d - y.d);
  const tries = near.length > 1 ? [[first], near] : [near];
  for (const bounds of tries) {
    if (bounds.length === 0) continue;
    const wrong = squaresMeeting(b, NOWHERE, bounds).filter((e) => e !== cell);
    if (wrong.length > 0 && wrong.every((e) => leadsWrong(b, n, e)))
      return { bounds, wrong };
  }
  return null;
}
