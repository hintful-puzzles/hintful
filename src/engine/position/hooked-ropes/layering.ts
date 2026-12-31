/**
 * In what order a picture of ropes is painted, so that at every crossing the
 * rope on top is painted last: whole ropes from the lowest up, and where they
 * lie over and under each other in a ring, as two hooked do, one of them in
 * pieces, cut where it goes under another after lying over one, along the
 * covering rope's edge, so that nothing shows where it was cut. Painted so,
 * ropes that meet in one spot lie on each other as they are, where a rope
 * painted again over each it crosses would end in the middle of the next.
 */

import { between, distance, lengthTo, lineDist2 } from "../../board/plane.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import type { Picture } from "./picture.ts";

/** A stretch of a rope painted at once: from how far along its line to how
 * far, in pixels. */
export interface Piece {
  readonly rope: number;
  readonly line: readonly Point[];
  readonly from: number;
  readonly to: number;
  /** The crossing it is cut short at, at its `from` or its `to`: it lies over
   * the rope there up to that rope's edge ({@link Under}). */
  readonly starts?: Under;
  readonly ends?: Under;
}

/** Where a rope goes under another: how far along it, and the other, its line
 * and how far along that. */
export interface Under {
  readonly at: number;
  readonly rope: number;
  readonly line: readonly Point[];
  readonly along: number;
}

/** A place on a rope, by how far along it; `spot` where it is the way on to a
 * peg the rope runs over or off it, the two of one passing alike. */
interface Place {
  readonly rope: number;
  readonly line: readonly Point[];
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
          .map((o) =>
            need(
              pieces.find((q) => holds(q, o.low)),
              "the stretch a rope lies over",
            ),
          ),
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

/** Where to cut a ring open: the piece of `ring` that runs longest between a
 * crossing it lies over at and the next, where it lies under, and those two
 * places on it. Every ring has one, as each rope in it lies over one and under
 * another. */
function cutOf(ring: readonly Piece[], overs: readonly Over[]) {
  const inRing = overs.filter(({ top, low }) =>
    [top, low].every((s) => ring.some((p) => holds(p, s))),
  );
  let best: { piece: Piece; over: Place; under: Place; by: Place } | null = null;
  let longest = 0;
  for (const piece of ring) {
    const along = inRing
      .flatMap(({ top, low }) => [
        { ...top, by: null },
        { ...low, by: top },
      ])
      .filter((s) => holds(piece, s))
      .sort((x, y) => x.at - y.at);
    for (let i = 0; i + 1 < along.length; i++) {
      const [p, q] = [along[i], along[i + 1]];
      // A rope cut on a peg would lie half over it and half under.
      if (p.spot !== undefined && p.spot === q.spot) continue;
      const [over, under] = p.by === null ? [p, q] : [q, p];
      if (over.by !== null || under.by === null || q.at - p.at <= longest) continue;
      longest = q.at - p.at;
      best = { piece, over, under, by: under.by };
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
    const d = distance(a, b);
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

/** The place `x` of rope `rope`'s `line`, a point's index and the way to the
 * next. */
const placeOn = (rope: number, line: readonly Point[], x: number): Place => ({
  rope,
  line,
  at: lengthTo(line, x),
});

/** Each rope that runs within `pegR` of another's peg as if it crossed
 * the peg's rope there: as where it crosses that rope nearest the peg, and over
 * it where it crosses it nowhere. */
function oversAtPegs(
  { lines }: Picture,
  crossings: readonly Over[],
  pegR: number,
): Over[] {
  const pegs = lines.flatMap((l, rope) =>
    l === null ? [] : [0, l.length - 1].map((x) => ({ rope, own: l, x, at: l[x] })),
  );
  return pegs.flatMap((peg) =>
    lines.flatMap((line, rope): Over[] => {
      if (line === null || rope === peg.rope) return [];
      const pegged = placeOn(peg.rope, peg.own, peg.x);
      const met = crossings.flatMap(({ top, low }) => {
        if (top.rope === rope && low.rope === peg.rope)
          return [{ over: true, at: top.at }];
        return low.rope === rope && top.rope === peg.rope
          ? [{ over: false, at: low.at }]
          : [];
      });
      return within(line, peg.at, pegR).flatMap(([from, to]) => {
        const off = ({ at }: { at: number }) => Math.abs(at - (from + to) / 2);
        const [nearest] = met.sort((p, q) => off(p) - off(q));
        const spot = `${peg.rope} ${peg.x} ${from}`;
        return [from, to].map((at): Over => {
          const passes = { rope, line, at, spot };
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
  const crossings = meets.map(({ a, b, lines: [s, t], x, y, over }): Over => {
    const [p, q] = [placeOn(a, s, x), placeOn(b, t, y)];
    return over ? { top: p, low: q } : { top: q, low: p };
  });
  const overs = [...crossings, ...oversAtPegs(picture, crossings, pegR)];
  let pieces: Piece[] = lines.flatMap((line, rope) =>
    line === null ? [] : [{ rope, line, from: 0, to: Infinity }],
  );
  for (;;) {
    const { order, ring } = sorted(pieces, overs);
    const cut = ring.length === 0 ? null : cutOf(ring, overs);
    // A ring no cut opens is of crossings all in one place.
    if (cut === null) return [...order, ...ring];
    const { piece, over, under, by } = cut;
    // Under the covering rope's middle, which hides the lower half's end.
    const at = over.at < under.at ? under.at : under.at + 1e-6;
    const edge = { at: under.at, rope: by.rope, line: by.line, along: by.at };
    const [before, after] = [
      { ...piece, to: at, ends: undefined },
      { ...piece, from: at, starts: undefined },
    ];
    const halves =
      over.at < under.at
        ? [{ ...before, ends: edge }, after]
        : [before, { ...after, starts: edge }];
    pieces = pieces.flatMap((p) => (p === piece ? halves : [p]));
  }
}

/** The stretch of `line` from `from` pixels along it to `to`. */
export function stretch(line: readonly Point[], from: number, to: number): Point[] {
  const out: Point[] = [];
  let at = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]];
    const d = distance(p, q);
    const on = (s: number): Point => between(p, q, (s - at) / d);
    if (d > 0 && at + d > from && at < to) {
      if (out.length === 0) out.push(at < from ? on(from) : p);
      out.push(at + d > to ? on(to) : q);
    }
    at += d;
  }
  return out;
}

/** The end of a rope cut where it goes under another: its line, whether the
 * end comes before the crossing along it or after, and how far from the
 * middle of the rope over it that one's edge is. */
export interface CutEnd {
  readonly line: readonly Point[];
  readonly under: Under;
  readonly before: boolean;
  readonly gap: number;
}

/** The last of a rope `wide` pixels wide before it goes under another: how far
 * before the crossing `body` leaves off, a rope's round end short of the
 * other's edge, and the outline of the rest, from there up to that edge as it
 * runs, bends and all. */
export function endAt(
  { line, under, before, gap }: CutEnd,
  wide: number,
): { readonly body: number; readonly rest: readonly Point[] } {
  const back = before ? -1 : 1;
  const pts = before
    ? stretch(line, 0, under.at).reverse()
    : stretch(line, under.at, Infinity);
  // The covering rope, near the crossing alone.
  const near = 4 * gap;
  const cover = stretch(under.line, under.along - near, under.along + near);
  /** The point `far` before the crossing, `off` to the side of the middle. */
  const place = (far: number, off: number): Point => {
    let left = far;
    let i = 0;
    let d = distance(pts[0], pts[1]);
    for (; left > d && i + 2 < pts.length; d = distance(pts[i], pts[i + 1])) {
      left -= d;
      i++;
    }
    const [p, q] = [pts[i], pts[i + 1]];
    const at = between(p, q, d === 0 ? 0 : left / d);
    const k = d === 0 ? 0 : (back * off) / d;
    return { x: at.x - k * (q.y - p.y), y: at.y + k * (q.x - p.x) };
  };
  const lanes = Math.max(2, Math.ceil(wide / 2));
  const offs = Array.from({ length: lanes + 1 }, (_, i) => (i / lanes - 0.5) * wide);
  const edge = offs.map((off) => {
    let far = 0;
    while (far < near && lineDist2(place(far, off), cover) < gap * gap) far += 0.5;
    return far;
  });
  const body = Math.max(...edge) + wide / 2;
  /** The way along one side, from the body to the edge. */
  const side = (off: number, to: number): Point[] => {
    const out: Point[] = [];
    for (let far = body; far > to; far -= 2) out.push(place(far, off));
    return out;
  };
  const rest = [
    ...side(offs[0], edge[0]),
    ...offs.map((off, i) => place(edge[i], off)),
    ...side(offs[lanes], edge[lanes]).reverse(),
  ];
  return { body, rest };
}
