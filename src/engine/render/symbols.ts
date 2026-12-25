/**
 * A symbol for each color of a set that means nothing, drawn on a piece of it
 * or beside it, so that no two are told apart by hue alone (Ball Sort's balls,
 * the ropes and sockets of Plugs).
 */

import type { GameDrawing } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";

type Poly = readonly (readonly [number, number])[];

function circle(r: number, n: number): Poly {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    return [r * Math.cos(a), r * Math.sin(a)] as const;
  });
}

function bar(hw: number, hh: number): Poly {
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
}

function rotated(pts: Poly, a: number): Poly {
  return pts.map(([x, y]) => [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
  ]);
}

const shifted = (pts: Poly, dy: number): Poly => pts.map(([x, y]) => [x, y + dy]);

function star(): Poly {
  return Array.from({ length: 10 }, (_, k) => {
    const r = k % 2 === 0 ? 1 : 0.42;
    const a = -Math.PI / 2 + (Math.PI * k) / 5;
    return [r * Math.cos(a), r * Math.sin(a)] as const;
  });
}

/**
 * The symbols, in the order of `FREE_TWELVE`: a dot, a triangle, a square, a
 * diamond, a plus, a cross, a ring, a bar, a star, a triangle standing on its
 * point, a bar on its end and two bars. Each as polygons round its middle, in
 * units of its half width.
 */
const SYMBOLS: readonly Poly[][] = [
  [circle(0.45, 12)],
  [
    [
      [0, -0.9],
      [0.85, 0.65],
      [-0.85, 0.65],
    ],
  ],
  [bar(0.7, 0.7)],
  [
    [
      [0, -0.95],
      [0.75, 0],
      [0, 0.95],
      [-0.75, 0],
    ],
  ],
  [bar(0.95, 0.28), bar(0.28, 0.95)],
  [rotated(bar(0.95, 0.22), Math.PI / 4), rotated(bar(0.95, 0.22), -Math.PI / 4)],
  [],
  [bar(0.9, 0.3)],
  [star()],
  [
    [
      [0, 0.9],
      [0.85, -0.65],
      [-0.85, -0.65],
    ],
  ],
  [bar(0.3, 0.9)],
  [shifted(bar(0.9, 0.24), -0.48), shifted(bar(0.9, 0.24), 0.48)],
];
/** Which symbol is a ring, drawn as two circles rather than a polygon. */
const RING_SYMBOL = 6;
/** The ring's radius, in half widths. */
const RING_RADIUS = 0.8;

/** Symbol `k` as the `d` of an SVG path to fill, in a view box of -1 to 1:
 * what a key of its color wears. */
export function symbolPath(k: number): string {
  // The inner circle goes round the other way, which leaves it empty.
  if (k % SYMBOLS.length === RING_SYMBOL)
    return [
      { r: RING_RADIUS, way: 0 },
      { r: RING_RADIUS - 0.2, way: 1 },
    ]
      .map(
        ({ r, way }) =>
          `M${r} 0A${r} ${r} 0 1 ${way} ${-r} 0A${r} ${r} 0 1 ${way} ${r} 0Z`,
      )
      .join("");
  return SYMBOLS[k % SYMBOLS.length]
    .map(
      (poly) =>
        `M${poly.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join("L")}Z`,
    )
    .join("");
}

/** Symbol `k` round `at`, `r` in half width. */
export function drawSymbol(
  dr: GameDrawing,
  k: number,
  at: Point,
  r: number,
  color: number,
): void {
  if (k % SYMBOLS.length === RING_SYMBOL) {
    dr.drawCircle(at, r * RING_RADIUS, -1, color);
    dr.drawCircle(at, r * RING_RADIUS - 1, -1, color);
    return;
  }
  for (const poly of SYMBOLS[k % SYMBOLS.length]) {
    const pts = poly.map(([x, y]) => ({ x: at.x + x * r, y: at.y + y * r }));
    dr.drawPolygon(pts, color, color);
  }
}
