/**
 * A hint's step about a region whose letter is known, on a board whose shapes
 * are laid. The ladder concludes edges; what a player learns of an edge that is
 * no wall is that the squares past it are of the region's letter. So such a step
 * asks for the letter on those squares, and the move that pencils it is the
 * pencil's own: a region's fifth square closes it, walls and all.
 */

import { pentominoOf } from "../../board/pentominoes.ts";
import type { Claim, MovedFact } from "../../hint/move-judge.ts";
import { PLACE } from "../../solve/describe-runtime.ts";
import { wallGroups } from "../../solve/described-rules.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { elementAtPoint, pointOfSquare, squareAtPoint } from "../edge-target.ts";
import type { FillTarget } from "../hint/described-firing-hint.ts";
import type { ModeHint } from "../hint.ts";
import { twoValued } from "../play.ts";
import { spaceOf } from "../space.ts";
import { letterEdit } from "./lay.ts";
import { lettersRead, wallOf } from "./state.ts";

/** The squares of a region. */
const REGION = 5;

/** The regions of five the walls `values` close off. */
function closedOn(
  module: FillModule,
  b: FillBoard,
  values: ArrayLike<number>,
): readonly (readonly number[])[] {
  const { cells } = wallGroups(values, spaceOf(module, b), wallOf(module));
  return [...cells.values()].filter((G) => G.length === REGION);
}

/** What the squares of a board read as, by the board: each step asks it of
 * every square. */
const shown = new WeakMap<FillBoard, Uint8Array>();

/** One more than the letter each square shows it is of: what is known of it
 * ({@link lettersRead}), or the shape of the region the walls close it in. */
export function lettersShown(module: FillModule, b: FillBoard): Uint8Array {
  const known = shown.get(b);
  if (known !== undefined) return known;
  const read = lettersRead(module, b, b.values);
  for (const G of closedOn(module, b, b.values))
    for (const c of G) if (read[c] === 0) read[c] = pentominoOf(b.w, G) + 1;
  shown.set(b, read);
  return read;
}

/** Whether edge `e` lies between two squares of one letter in `read`. */
function within(
  module: FillModule,
  b: FillBoard,
  read: ArrayLike<number>,
  e: number,
): boolean {
  const { edgeEnds } = spaceOf(module, b);
  const v = read[edgeEnds[2 * e]];
  return v !== 0 && v === read[edgeEnds[2 * e + 1]];
}

/** The regions of five closed on `after` and not on `before`. */
function closedSince(
  module: FillModule,
  before: FillBoard,
  after: FillBoard,
): readonly (readonly number[])[] {
  const was = new Set(closedOn(module, before, before.values).map(String));
  return closedOn(module, after, after.values).filter((G) => !was.has(String(G)));
}

/** The targets of a firing on the values `before`, each edge it opens in a
 * region with a letter given up for the letter on the squares that join it. */
function lettersFor(
  module: FillModule,
  b: FillBoard,
  before: ArrayLike<number>,
  decided: readonly FillTarget[],
): FillTarget[] {
  const sp = spaceOf(module, b);
  const { secondary } = twoValued(module.play);
  const values = Int16Array.from(before);
  for (const t of decided)
    if (t.value === secondary) values[elementAtPoint(sp, t)] = secondary;
  const was = lettersRead(module, b, before);
  const now = lettersRead(module, b, values);
  return [
    ...[...now.keys()]
      .filter((c) => now[c] !== 0 && was[c] === 0)
      .map((c) => ({ ...pointOfSquare(b.w, c), value: now[c] })),
    ...decided.filter(
      (t) => t.value !== secondary || !within(module, b, now, elementAtPoint(sp, t)),
    ),
  ];
}

/**
 * What a move that made the facts `moved` may be read as claiming, any of which
 * forced is the move forced. A letter penciled on a square beside one of its
 * letter says that no wall is between them. Where walls close a region off, the
 * claim is which squares are in it, as five squares have walls round them; and
 * where they close off others too, those come of it. Or the claim is the walls.
 */
function claimsOf(
  module: FillModule,
  before: FillBoard,
  after: FillBoard,
  moved: readonly MovedFact[],
): readonly Claim[] {
  const sp = spaceOf(module, before);
  const { secondary } = twoValued(module.play);
  const wall = wallOf(module);
  const was = lettersRead(module, before, before.values);
  const open = (e: number): MovedFact[] =>
    before.values[e] !== 0 || within(module, before, was, e)
      ? []
      : [{ kind: PLACE, at: e, value: secondary }];
  const closed = closedSince(module, before, after);
  const regionAt = new Map(closed.flatMap((G, k) => G.map((c) => [c, k] as const)));
  const sides = (e: number): readonly [number | null, number | null] => [
    regionAt.get(sp.edgeEnds[2 * e]) ?? null,
    regionAt.get(sp.edgeEnds[2 * e + 1]) ?? null,
  ];
  const inside = (e: number): boolean => {
    const [a, z] = sides(e);
    return a !== null && a === z;
  };
  const apart = moved.filter((f) => !inside(f.at));
  const laid = closed.flatMap((_, k) => {
    const opens = sp.edges.filter((e) => inside(e) && sides(e)[0] === k).flatMap(open);
    const rest = apart.filter(
      (f) => f.value !== wall || sides(f.at).every((side) => side === null),
    );
    const within = new Set(sp.edges.filter((e) => sides(e).includes(k)));
    return opens.length === 0 ? [] : [{ facts: [...opens, ...rest], within }];
  });
  const lettered = lettersJoined(module, after, was).flatMap(open);
  const others = apart.filter((f) => lettered.every((g) => g.at !== f.at));
  return [...laid, { facts: [...lettered, ...others] }, { facts: moved }];
}

/** The edges round the squares of letters `was` and those of the same letter
 * that `after` joins to them, and on from those. Letters away from any such
 * square claim what no deduction here says. */
function lettersJoined(
  module: FillModule,
  after: FillBoard,
  was: ArrayLike<number>,
): number[] {
  const sp = spaceOf(module, after);
  const now = lettersRead(module, after, after.values);
  const reached = sp.cells.filter((c) => was[c] !== 0);
  const seen = new Set(reached);
  const out = new Set<number>();
  for (const c of reached)
    for (const next of sp.adj4[c]) {
      const e = sp.edgeOf(Math.min(c, next), Math.max(c, next));
      if (now[c] === 0 || now[next] !== now[c] || after.values[e] === wallOf(module))
        continue;
      out.add(e);
      if (!seen.has(next)) reached.push(next);
      seen.add(next);
    }
  return [...out];
}

export const shapingHint: ModeHint = {
  beside: (module) => ({
    held: (b) => lettersShown(module, b),
    point: (b, c) => pointOfSquare(b.w, c),
    index: (b, p) => squareAtPoint(b.w, p),
    noun: "square",
    field: "letter",
    edit: (b, pairs) =>
      letterEdit(
        module,
        b,
        pairs[1],
        pairs.filter((_, i) => i % 2 === 0),
        true,
      ) ?? {},
  }),
  recast: lettersFor,
  holds: (module, b, grid, f) =>
    f.value === twoValued(module.play).secondary &&
    within(module, b, lettersRead(module, b, grid), f.at),
  claims: claimsOf,
  // A letter brings the walls round the region it completes, a cross between
  // two squares says no more than the letter it carries, and the walls that
  // close a region, or one beside it with them, say its letter on every square.
  byBoard(module, before, after, e, m) {
    const edges = before.values.length;
    const made = closedSince(module, before, after);
    const was = lettersRead(module, before, before.values);
    if (e >= edges) {
      const penciled = ("letter" in m ? m.letter : null) ?? [];
      return (
        made.some((G) => G.includes(e - edges)) &&
        !penciled.some((c, i) => i % 2 === 0 && c === e - edges && penciled[i + 1] > 0)
      );
    }
    const now = lettersShown(module, after);
    const ends = spaceOf(module, before).edgeEnds;
    const [a, z] = [ends[2 * e], ends[2 * e + 1]];
    return after.values[e] === wallOf(module)
      ? made.some(
          (G) =>
            G.includes(a) !== G.includes(z) &&
            G.some((c) => was[c] === 0) &&
            G.some((c) => was[c] !== 0),
        )
      : after.values[e] !== 0 && within(module, after, now, e);
  },
};
