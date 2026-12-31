/**
 * A convex area divided among sites, each cell of the size asked: a power
 * diagram, relaxed. A convex cell of one diagram is the area of the next, so
 * the countries of the map and the games inside each are cut the same way.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}
export type Polygon = readonly Point[];

export interface Cell {
  at: Point;
  shape: Polygon;
}

/** Twice the signed area and the centroid of `p`. */
function measure(p: Polygon): { area: number; center: Point } {
  let twice = 0;
  let x = 0;
  let y = 0;
  for (const [i, a] of p.entries()) {
    const b = p[(i + 1) % p.length];
    const cross = a.x * b.y - b.x * a.y;
    twice += cross;
    x += (a.x + b.x) * cross;
    y += (a.y + b.y) * cross;
  }
  if (Math.abs(twice) < 1e-9) return { area: 0, center: p[0] ?? { x: 0, y: 0 } };
  return { area: Math.abs(twice) / 2, center: { x: x / 3 / twice, y: y / 3 / twice } };
}

export const areaOf = (p: Polygon): number => measure(p).area;
export const centerOf = (p: Polygon): Point => measure(p).center;

/** The part of `p` where `n · q <= limit`. */
function clip(p: Polygon, n: Point, limit: number): Polygon {
  const out: Point[] = [];
  const side = (q: Point) => n.x * q.x + n.y * q.y - limit;
  for (const [i, a] of p.entries()) {
    const b = p[(i + 1) % p.length];
    const da = side(a);
    const db = side(b);
    if (da <= 0) out.push(a);
    if (da < 0 !== db < 0 && da !== db) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

const square = (p: Point) => p.x * p.x + p.y * p.y;

function shapes(area: Polygon, at: readonly Point[], w: readonly number[]): Polygon[] {
  return at.map((a, i) =>
    at.reduce<Polygon>((shape, b, j) => {
      if (i === j || shape.length === 0) return shape;
      const n = { x: 2 * (b.x - a.x), y: 2 * (b.y - a.y) };
      return clip(shape, n, square(b) - w[j] - (square(a) - w[i]));
    }, area),
  );
}

/** Two sites' places changed for each other wherever `pull` is then less. */
function swapSites(at: Point[], pull: (at: readonly Point[]) => number): void {
  let best = pull(at);
  for (let better = true; better; ) {
    better = false;
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++) {
        [at[i], at[j]] = [at[j], at[i]];
        const now = pull(at);
        if (now < best - 1e-6) {
          best = now;
          better = true;
        } else [at[i], at[j]] = [at[j], at[i]];
      }
  }
}

/**
 * `area` divided among as many sites as `sizes`, each cell's share of it in
 * proportion to its size. `pull` is what the places of the sites cost, and the
 * sites trade places to lower it while the cells settle.
 */
export function divide(
  area: Polygon,
  sizes: readonly number[],
  random: () => number,
  pull: (at: readonly Point[]) => number,
): Cell[] {
  const total = sizes.reduce((a, b) => a + b, 0);
  const whole = areaOf(area);
  const middle = centerOf(area);
  let at: Point[] = sizes.map(() => {
    const corner = area[Math.floor(random() * area.length)];
    const t = Math.sqrt(random()) * 0.9;
    return {
      x: middle.x + (corner.x - middle.x) * t,
      y: middle.y + (corner.y - middle.y) * t,
    };
  });
  let w = sizes.map(() => 0);
  let cells = shapes(area, at, w);
  for (let round = 0; round < 400; round++) {
    if (round % 50 === 25 && round < 250) {
      swapSites(at, pull);
      w = sizes.map(() => 0);
      cells = shapes(area, at, w);
    }
    const now = cells;
    w = w.map((x, i) => x + 0.3 * ((whole * sizes[i]) / total - areaOf(now[i])));
    at = at.map((p, i) => (now[i].length > 2 ? centerOf(now[i]) : p));
    cells = shapes(area, at, w);
  }
  return cells.map((shape) => ({ at: centerOf(shape), shape }));
}
