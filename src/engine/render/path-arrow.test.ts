/**
 * The connector's geometry: an arrow points from one sprite to the other,
 * leaves the first's edge and stops at the second's, a gap clear of each,
 * whatever the two outlines are, and is not drawn where they overlap. A
 * game's frame test sees it drawn; this holds where it ends, which a frame's
 * snapshot only records.
 */

import { describe, expect, it } from "vitest";
import type { Color, Point } from "../contract/types.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import {
  connect,
  connectGap,
  connection,
  drawPathStart,
  type Outline,
  pathHeadLength,
  pathHeadWidth,
  spot,
} from "./path-arrow.ts";

const BLACK: Color = [0, 0, 0];
const WHITE: Color = [1, 1, 1];
const TS = 40;
const GAP = connectGap(TS);

const disc = (x: number, y: number, r: number): Outline => ({
  disc: { at: { x, y }, r },
});
const box = (x: number, y: number, half: number): Outline => ({
  rect: { x: x - half, y: y - half, w: 2 * half, h: 2 * half },
});
const stroke = (points: Point[], width: number): Outline => ({
  stroke: { points, width },
});

/** The arrow drawn from `from` to `to`: its shaft, its head's tip and its
 * base's two corners. */
function arrowOf(from: Outline, to: Outline) {
  const dr = new RecordingDrawing([WHITE, BLACK]);
  connect(dr, TS, from, to, 1);
  const [shaft] = opsOfKind(dr.ops, "line");
  const [head] = opsOfKind(dr.ops, "polygon");
  return { shaft, tip: head.points[0], base: head.points.slice(1) };
}

/** Within the pixel the points are rounded to. */
const near = (got: number, want: number) =>
  expect(Math.abs(got - want)).toBeLessThanOrEqual(1);

describe("the connector", () => {
  it.each([
    ["right", { x: 0, y: 0 }, { x: 40, y: 0 }],
    ["left", { x: 40, y: 0 }, { x: 0, y: 0 }],
    ["down", { x: 0, y: 0 }, { x: 0, y: 40 }],
    ["up", { x: 0, y: 40 }, { x: 0, y: 0 }],
  ])("points %s, from the first sprite to the second", (_way, a, b) => {
    const { shaft, tip } = arrowOf(disc(a.x, a.y, 12), disc(b.x, b.y, 12));
    const toB = (x: number, y: number) => Math.hypot(x - b.x, y - b.y);
    expect(toB(...tip)).toBeLessThan(toB(shaft.x1, shaft.y1));
  });

  it("sits across a straight link's shared side, centered on it", () => {
    const { shaft, tip } = arrowOf(disc(0, 0, 12), disc(40, 0, 12));
    // As far past the side at x = 20 as its tail is short of it.
    expect(tip[0] - 20).toBe(20 - shaft.x1);
  });

  it.each([
    ["straight", { x: 40, y: 0 }],
    ["diagonal", { x: 40, y: 40 }],
  ])("a %s link's arrow runs shaft into head, a gap from each disc", (_way, b) => {
    const { shaft, tip, base } = arrowOf(disc(0, 0, 12), disc(b.x, b.y, 12));
    const from = (x: number, y: number) => Math.hypot(x, y);
    near(from(shaft.x1, shaft.y1), 12 + GAP);
    near(from(...tip), from(b.x, b.y) - 12 - GAP);
    const [s1, s2] = base;
    near(from(shaft.x2, shaft.y2), from((s1[0] + s2[0]) / 2, (s1[1] + s2[1]) / 2));
  });

  it("meets a box at its side, however far its middle is", () => {
    const segment = connection(TS, spot({ x: 0, y: 0 }), box(100, 0, 30));
    near(segment?.tip.x ?? Number.NaN, 70 - GAP);
    // Along a diagonal, a square's side is further than its half-width.
    const slant = connection(TS, spot({ x: 0, y: 0 }), box(100, 100, 30));
    near(slant?.tip.x ?? Number.NaN, 70 - GAP / Math.SQRT2);
  });

  it("leaves a box at its side", () => {
    const segment = connection(TS, box(0, 0, 15), spot({ x: 100, y: 0 }));
    near(segment?.tail.x ?? Number.NaN, 15 + GAP);
    near(segment?.tip.x ?? Number.NaN, 100 - GAP);
  });

  it("meets a stroke at its edge nearest the start, square to the line", () => {
    // A thread turning a corner below and to the right of the knot: its
    // nearest point is on the upright run, straight across from the knot.
    const thread = stroke(
      [
        { x: 100, y: 0 },
        { x: 100, y: 80 },
        { x: 180, y: 80 },
      ],
      8,
    );
    const segment = connection(TS, disc(0, 20, 6), thread);
    near(segment?.tail.x ?? Number.NaN, 6 + GAP);
    near(segment?.tip.x ?? Number.NaN, 100 - 4 - GAP);
    expect(segment?.tip.y).toBe(20);
  });

  it("meets a stroke's end round, past its last point", () => {
    const thread = stroke(
      [
        { x: 100, y: 0 },
        { x: 200, y: 0 },
      ],
      8,
    );
    const segment = connection(TS, spot({ x: 0, y: 0 }), thread);
    near(segment?.tip.x ?? Number.NaN, 100 - 4 - GAP);
  });

  it("leaves a stroke from its point nearest the end", () => {
    const thread = stroke(
      [
        { x: 0, y: 0 },
        { x: 0, y: 100 },
      ],
      8,
    );
    const segment = connection(TS, thread, disc(50, 60, 10));
    expect(segment?.tail.y).toBe(60);
    near(segment?.tail.x ?? Number.NaN, 4 + GAP);
    near(segment?.tip.x ?? Number.NaN, 40 - GAP);
  });

  it("joins two strokes where they are nearest, and not where they cross", () => {
    const upright = stroke(
      [
        { x: 0, y: 0 },
        { x: 0, y: 100 },
      ],
      4,
    );
    const apart = stroke(
      [
        { x: 60, y: 50 },
        { x: 120, y: 50 },
      ],
      4,
    );
    const segment = connection(TS, upright, apart);
    expect([segment?.tail.y, segment?.tip.y]).toEqual([50, 50]);
    near(segment?.tip.x ?? Number.NaN, 60 - 2 - GAP);
    const across = stroke(
      [
        { x: -50, y: 50 },
        { x: 50, y: 50 },
      ],
      4,
    );
    expect(connection(TS, upright, across)).toBeNull();
  });

  it.each([
    ["two discs", disc(0, 0, 12), disc(20, 0, 12)],
    ["a disc and a box", disc(0, 0, 12), box(20, 0, 10)],
    [
      "a disc on a stroke",
      disc(0, 0, 6),
      stroke(
        [
          { x: 4, y: -20 },
          { x: 4, y: 20 },
        ],
        4,
      ),
    ],
    ["a sprite with itself", disc(0, 0, 12), disc(0, 0, 12)],
  ])("draws nothing between %s that overlap", (_what, from, to) => {
    const dr = new RecordingDrawing([WHITE, BLACK]);
    expect(connect(dr, TS, from, to, 1)).toBeNull();
    expect(dr.ops).toEqual([]);
  });

  it("is all head, narrowed, where the room is shorter than a head", () => {
    const room = pathHeadLength(TS) / 2;
    const r = (40 - room) / 2 - GAP;
    const { shaft, tip, base } = arrowOf(disc(0, 0, r), disc(40, 0, r));
    expect(shaft).toBeUndefined();
    const [s1, s2] = base;
    expect(tip[0] - s1[0]).toBeLessThanOrEqual(Math.ceil(room));
    expect(Math.abs(s1[1] - s2[1])).toBeLessThan(pathHeadWidth(TS));
  });

  it("is a head wider than a line a phone's tile draws, and longer than a stroke", () => {
    // A phone draws a seven-by-seven board at about 44 pixels a square.
    expect(pathHeadWidth(44)).toBeGreaterThanOrEqual(12);
    expect(pathHeadLength(44)).toBeGreaterThanOrEqual(8);
    // The floor keeps a tiny tile's head a head.
    expect(pathHeadWidth(10)).toBeGreaterThanOrEqual(7);
  });

  it("rings a path's first square: the ring's ink, then the square's surface inside it", () => {
    const dr = new RecordingDrawing([WHITE, BLACK]);
    drawPathStart(dr, 40, { x: 20, y: 20 }, 12, 1, 0);
    const [ring, inside] = opsOfKind(dr.ops, "circle");
    expect([ring.fill, ring.r > 12]).toEqual([1, true]);
    expect([inside.fill, inside.r]).toEqual([0, 12]);
  });
});
