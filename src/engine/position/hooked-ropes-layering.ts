/**
 * In what order a picture of ropes is painted, so that at every crossing the
 * rope on top is painted last: whole ropes from the lowest up, and where they
 * lie over and under each other in a ring, as two hooked do, one of them in
 * pieces, cut where it runs clear longest between two crossings. Painted so,
 * ropes that meet in one spot lie on each other as they are, where a rope
 * painted again over each it crosses would end in the middle of the next.
 */

import type { Point } from "../contract/types.ts";
import type { Picture } from "./hooked-ropes-picture.ts";

/** A stretch of a rope painted at once: from how far along its line to how
 * far, in pixels. */
export interface Piece {
  readonly rope: number;
  readonly from: number;
  readonly to: number;
  /** How far it may be painted past its cuts, clear of the next crossing. */
  readonly past: number;
}

/** How far along `line`, in pixels, its place `x` lies: a point's index and
 * the way to the next. */
export function lengthTo(line: readonly Point[], x: number): number {
  let total = 0;
  for (let i = 0; i + 1 < line.length && i < x; i++) {
    const d = Math.hypot(line[i + 1].x - line[i].x, line[i + 1].y - line[i].y);
    total += d * Math.min(1, x - i);
  }
  return total;
}

/** A place on a rope, by how far along it; `spot` where it is the way on to a
 * peg the rope runs over or off it, the two of one passing alike. */
interface Place {
  readonly rope: number;
  readonly at: number;
  readonly spot?: string;
}

/** A crossing: the place on the rope on top, and on the one beneath. */
interface Over {
  readonly top: Place;
  readonly low: Place;
}

const holds = (p: Piece, { rope, at }: Place): boolean =>
  p.rope === rope && at >= p.from && at < p.to;

/** `pieces` in an order that paints each after every one it lies over, as
 * far as there is one, and those left, which lie round in rings. */
function sorted(
  pieces: readonly Piece[],
  overs: readonly Over[],
): { order: Piece[]; ring: Piece[] } {
  const beneath = new Map(
    pieces.map((p) => [
      p,
      new Set(
        overs
          .filter((o) => holds(p, o.top))
          .map((o) => pieces.find((q) => holds(q, o.low)) as Piece),
      ),
    ]),
  );
  const order: Piece[] = [];
  const left = new Set(pieces);
  const ready = () =>
    [...left].find((p) => [...(beneath.get(p) ?? [])].every((q) => !left.has(q)));
  for (let p = ready(); p !== undefined; p = ready()) {
    order.push(p);
    left.delete(p);
  }
  return { order, ring: [...left] };
}

/** The piece of `ring` and the place on it that cuts it longest clear of its
 * crossings with the others there. */
function cutOf(ring: readonly Piece[], overs: readonly Over[]) {
  const inRing = overs.filter(({ top, low }) =>
    [top, low].every((s) => ring.some((p) => holds(p, s))),
  );
  let best: { piece: Piece; at: number; clear: number } | null = null;
  for (const piece of ring) {
    const along = inRing
      .flatMap(({ top, low }) => [top, low])
      .filter((s) => holds(piece, s))
      .sort((x, y) => x.at - y.at);
    for (let i = 0; i + 1 < along.length; i++) {
      const [p, q] = [along[i], along[i + 1]];
      // A rope cut on a peg would lie half over it and half under.
      if (p.spot !== undefined && p.spot === q.spot) continue;
      const clear = q.at - p.at;
      if (clear > (best?.clear ?? 0)) best = { piece, at: (p.at + q.at) / 2, clear };
    }
  }
  return best;
}

/** The stretches of `line` within `r` of `p`, each from how far along it to
 * how far. */
function within(line: readonly Point[], p: Point, r: number): [number, number][] {
  const out: [number, number][] = [];
  let at = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d === 0) continue;
    // Along the segment, `middle` lies nearest, and `half` either way within.
    const middle = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / d;
    const off2 = (p.x - a.x) ** 2 + (p.y - a.y) ** 2 - middle ** 2;
    const half = Math.sqrt(Math.max(0, r ** 2 - off2));
    const [from, to] = [Math.max(0, middle - half), Math.min(d, middle + half)];
    if (half > 0 && from < to) {
      const last = out[out.length - 1];
      if (last !== undefined && at + from - last[1] < 1e-6) last[1] = at + to;
      else out.push([at + from, at + to]);
    }
    at += d;
  }
  return out;
}

/** Each rope that runs within `pegR` of another's peg as if it crossed
 * the peg's rope there: as where it crosses that rope nearest the peg, and over
 * it where it crosses it nowhere. */
function oversAtPegs(
  { lines }: Picture,
  crossings: readonly Over[],
  pegR: number,
): Over[] {
  const pegs = lines.flatMap((l, rope) =>
    l === null ? [] : [0, l.length - 1].map((x) => ({ rope, x, at: l[x] })),
  );
  return pegs.flatMap((peg) =>
    lines.flatMap((line, rope): Over[] => {
      if (line === null || rope === peg.rope) return [];
      const own = lines[peg.rope] as readonly Point[];
      const pegged = { rope: peg.rope, at: lengthTo(own, peg.x) };
      const between = crossings.flatMap(({ top, low }) => {
        if (top.rope === rope && low.rope === peg.rope)
          return [{ over: true, at: top.at }];
        return low.rope === rope && top.rope === peg.rope
          ? [{ over: false, at: low.at }]
          : [];
      });
      return within(line, peg.at, pegR).flatMap(([from, to]) => {
        const off = ({ at }: { at: number }) => Math.abs(at - (from + to) / 2);
        const [nearest] = between.sort((p, q) => off(p) - off(q));
        const spot = `${peg.rope} ${peg.x} ${from}`;
        return [from, to].map((at): Over => {
          const passes = { rope, at, spot };
          return nearest?.over === false
            ? { top: pegged, low: passes }
            : { top: passes, low: pegged };
        });
      });
    }),
  );
}

/** The pieces `picture`'s ropes are painted in, lowest first, each with the
 * pegs it ends in, which a rope within `pegR` of one touches. */
export function layered(picture: Picture, pegR: number): Piece[] {
  const { lines, meets } = picture;
  const along = (rope: number, x: number) => ({
    rope,
    at: lengthTo(lines[rope] as readonly Point[], x),
  });
  const crossings = meets.map(({ a, b, x, y, over }): Over => {
    const [p, q] = [along(a, x), along(b, y)];
    return over ? { top: p, low: q } : { top: q, low: p };
  });
  const overs = [...crossings, ...oversAtPegs(picture, crossings, pegR)];
  let pieces: Piece[] = lines.flatMap((l, rope) =>
    l === null ? [] : [{ rope, from: 0, to: Infinity, past: Infinity }],
  );
  for (;;) {
    const { order, ring } = sorted(pieces, overs);
    const cut = ring.length === 0 ? null : cutOf(ring, overs);
    // A ring no cut opens is of crossings all in one place.
    if (cut === null) return [...order, ...ring];
    const { piece, at, clear } = cut;
    const past = Math.min(piece.past, clear / 8);
    pieces = pieces.flatMap((p) =>
      p === piece
        ? [
            { ...p, to: at, past },
            { ...p, from: at, past },
          ]
        : [p],
    );
  }
}

/** The stretch of `line` from `from` pixels along it to `to`. */
export function stretch(line: readonly Point[], from: number, to: number): Point[] {
  const out: Point[] = [];
  let at = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]];
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const on = (s: number): Point => ({
      x: p.x + ((q.x - p.x) * (s - at)) / d,
      y: p.y + ((q.y - p.y) * (s - at)) / d,
    });
    if (d > 0 && at + d > from && at < to) {
      if (out.length === 0) out.push(at < from ? on(from) : p);
      out.push(at + d > to ? on(to) : q);
    }
    at += d;
  }
  return out;
}
