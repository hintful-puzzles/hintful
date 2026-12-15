/**
 * The two things a deal of wire tiles (`mechanics/wires.ts`) does to a grown
 * network: rewire it where a solver stalls, and turn its tiles at random.
 * Upstream net.c's `perturb` and the shuffle of its `new_game_desc`.
 */

import { shuffle as shuffleArray } from "../board/shuffle.ts";
import {
  anticlockwise,
  clockwise,
  D,
  L,
  opposite,
  R,
  rot,
  U,
} from "../board/square-edges.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { computeLoops } from "../mechanics/wire-loops.ts";
import { offset, type Xyd } from "../mechanics/wires.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/**
 * Consecutive loop-fixing rounds that may fail to reduce the loop-square count
 * before we treat the tie as the give-up upstream's comment already intends
 * (see `shuffle`).
 *
 * Plateaus are real but short: measured over 720 boards (3x3…13x11, wrapping
 * and not, 60 seeds each) the longest run of non-reducing rounds was **3**, and
 * this escape fired **zero** times. 100 leaves ~33x that headroom, so every
 * seed upstream's loop converges on takes the same path here.
 */
const MAX_STALLED_ROUNDS = 100;

/** The bit of a tile's mask saying a solver settled every side of it. */
export const SETTLED = 0x10;

/**
 * Rewire a network a solver stalled on: perturb it at every side between a
 * settled tile and an unsettled one, which bound its ambiguous regions.
 * Returns how many such sides it found.
 */
export function rewireStalled(
  w: number,
  h: number,
  tiles: Uint8Array,
  wrapping: boolean,
  rs: RandomState,
): number {
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x + 1 < w && (tiles[y * w + x] ^ tiles[y * w + x + 1]) & SETTLED) {
        n++;
        if (tiles[y * w + x] & SETTLED) {
          perturb(w, h, tiles, wrapping, rs, x + 1, y, L);
        } else {
          perturb(w, h, tiles, wrapping, rs, x, y, R);
        }
      }
      if (y + 1 < h && (tiles[y * w + x] ^ tiles[(y + 1) * w + x]) & SETTLED) {
        n++;
        if (tiles[y * w + x] & SETTLED) {
          perturb(w, h, tiles, wrapping, rs, x, y + 1, U);
        } else {
          perturb(w, h, tiles, wrapping, rs, x, y, D);
        }
      }
    }
  }
  return n;
}

/**
 * Scramble the solved grid: rotate every tile a random amount, then repeatedly
 * reshuffle just the tiles that form a loop until there are none, and finally
 * require at least one mismatched non-wrapping edge so the start is not
 * accidentally already solved. The draws and retries are upstream's.
 */
export function scrambleTurns(
  tiles: Uint8Array,
  w: number,
  h: number,
  rs: RandomState,
): void {
  const wh = w * h;

  const attempt = retryLimit("wires: scramble");
  reshuffle: for (;;) {
    attempt();

    for (let i = 0; i < wh; i++) tiles[i] = rot(tiles[i], randomUpto(rs, 4));

    // Fix loops by reshuffling just the squares involved.
    //
    // Upstream (net.c:1485) gives up only when the loop-square count
    // *increases*, though its own comment states the intent as "increasing
    // rather than reducing". Short of a give-up the count never rises, so if it
    // settles above zero the `>` test re-rotates until chance breaks the tie,
    // and for ever on a grid where every rotation yields the same count: a hang,
    // for a synchronous and uninterruptible worker (see engine/contract/retry-limit.ts).
    // So a round that fails to reduce the count also spends one of
    // MAX_STALLED_ROUNDS, and running out takes upstream's own escape, a full
    // reshuffle. That bounds this loop at `wh * MAX_STALLED_ROUNDS` rounds, and
    // `attempt()` bounds the reshuffles.
    let stalledRounds = 0;
    let prevLoopsquares = wh + 1;
    for (;;) {
      const loops = computeLoops(w, h, tiles, null);
      let thisLoopsquares = 0;
      for (let i = 0; i < wh; i++) {
        if (loops[i]) {
          tiles[i] = rot(tiles[i], randomUpto(rs, 4));
          thisLoopsquares++;
        }
      }
      // Making it worse: give up and go back to a full shuffle.
      if (thisLoopsquares > prevLoopsquares) continue reshuffle;
      if (thisLoopsquares === 0) break;
      if (thisLoopsquares === prevLoopsquares) {
        if (++stalledRounds > MAX_STALLED_ROUNDS) continue reshuffle;
      } else {
        stalledRounds = 0;
      }
      prevLoopsquares = thisLoopsquares;
    }

    // Require a mismatch across a non-wrapping edge (always possible).
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x + 1 < w && (rot(tiles[y * w + x], 2) ^ tiles[y * w + x + 1]) & L) return;
        if (y + 1 < h && (rot(tiles[y * w + x], 2) ^ tiles[(y + 1) * w + x]) & U)
          return;
      }
    }
  }
}

/**
 * Randomly perturb an ambiguous section to steer toward unique solvability —
 * an idiomatic port of `perturb` in net.c. We know the tile at
 * `(startx, starty)` is ambiguous and its neighbor in direction `startd` is
 * fully specified.
 *
 * The technique: trace the perimeter of the ambiguous area; find a perimeter
 * edge we can newly join without making a cross either side; join it; find the
 * loop that join created; sever that loop at a random other point; and finally
 * lock the whole section so it isn't perturbed again this pass.
 */
function perturb(
  w: number,
  h: number,
  tiles: Uint8Array,
  wrapping: boolean,
  rs: RandomState,
  startx: number,
  starty: number,
  startd: number,
): void {
  const g: Wires = { w, h, tiles, wrapping };
  const perimeter = tracePerimeter(g, { x: startx, y: starty, direction: startd });
  const joined = joinPerimeter(g, perimeter, rs);
  if (joined === null) return; // nothing we can do
  severLoop(g, joined, rs);
  lockSection(g, perimeter);
}

/** A board of wires being perturbed. */
interface Wires {
  readonly w: number;
  readonly h: number;
  readonly tiles: Uint8Array;
  readonly wrapping: boolean;
}

/** Whether the step from `(x, y)` to `o` crosses no edge it may not: a
 * wrapping board's every edge, else no step of more than one square. */
const stepsWithin = (g: Wires, x: number, y: number, o: { x: number; y: number }) =>
  g.wrapping || (Math.abs(o.x - x) <= 1 && Math.abs(o.y - y) <= 1);

/** The perimeter of the ambiguous area, traced all the way round from
 * `start`, wall-following. */
function tracePerimeter(g: Wires, start: Xyd): Xyd[] {
  const { w, h, tiles } = g;
  const perimeter: Xyd[] = [];
  let { x, y, direction: d } = start;
  do {
    perimeter.push({ x, y, direction: d });

    // Try to simply turn left and find another locked square.
    const d2 = anticlockwise(d);
    let o = offset(x, y, d2, w, h);
    if (!stepsWithin(g, x, y, o) || tiles[o.y * w + o.x] & SETTLED) {
      d = d2;
    } else {
      // Step left into the new square and look in front.
      x = o.x;
      y = o.y;
      o = offset(x, y, d, w, h);
      if (stepsWithin(g, x, y, o) && !(tiles[o.y * w + o.x] & SETTLED)) {
        // Step forward into that square and turn right.
        x = o.x;
        y = o.y;
        d = clockwise(d);
      }
    }
  } while (x !== start.x || y !== start.y || d !== start.direction);
  return perimeter;
}

/** Search the perimeter, in shuffled order, for a join that makes no cross
 * either side, and make it; the join, or `null` where there is none. */
function joinPerimeter(
  g: Wires,
  perimeter: readonly Xyd[],
  rs: RandomState,
): Xyd | null {
  const { w, h, tiles } = g;
  const shuffled = perimeter.slice();
  shuffleArray(shuffled, rs);
  for (const at of shuffled) {
    const { x, y, direction: d } = at;
    const o = offset(x, y, d, w, h);
    if (!stepsWithin(g, x, y, o)) continue;
    if (tiles[y * w + x] & d) continue; // already linked this way
    if (((tiles[y * w + x] | d) & 15) === 15) continue; // would make a cross
    if (((tiles[o.y * w + o.x] | opposite(d)) & 15) === 15) continue; // other side
    tiles[y * w + x] |= d;
    tiles[o.y * w + o.x] |= opposite(d);
    return { x, y, direction: d };
  }
  return null;
}

/** Find the loop the new link `joined` is part of, using two parallel
 * wall-followers (one hugging the left wall, one the right); as soon as
 * either closes, sever the loop at a random point other than the join. */
function severLoop(g: Wires, joined: Xyd, rs: RandomState): void {
  const { w, h, tiles } = g;
  const loop: Xyd[][] = [[], []];
  const looppos: Xyd[] = [joined, joined];
  for (;;) {
    for (let i = 0; i < 2; i++) {
      const { x, y } = looppos[i];
      let d = looppos[i].direction;
      const o = offset(x, y, d, w, h);

      // Add this segment to the loop — unless it exactly reverses the previous
      // one, in which case take that one away.
      const last = loop[i][loop[i].length - 1];
      if (
        loop[i].length > 0 &&
        last.x === o.x &&
        last.y === o.y &&
        last.direction === opposite(d)
      ) {
        loop[i].pop();
      } else {
        loop[i].push(looppos[i]);
      }

      d = opposite(d);
      for (let j = 0; j < 4; j++) {
        d = i === 0 ? anticlockwise(d) : clockwise(d);
        if (tiles[o.y * w + o.x] & d) {
          looppos[i] = { x: o.x, y: o.y, direction: d };
          break;
        }
      }

      const first = loop[i][0];
      if (
        looppos[i].x === first.x &&
        looppos[i].y === first.y &&
        looppos[i].direction === first.direction
      ) {
        // Sever the loop at a random point other than the join (loop[i][0]).
        const cut = loop[i][randomUpto(rs, loop[i].length - 1) + 1];
        const so = offset(cut.x, cut.y, cut.direction, w, h);
        tiles[cut.y * w + cut.x] &= ~cut.direction;
        tiles[so.y * w + so.x] &= ~opposite(cut.direction);
        return;
      }
    }
  }
}

/** Lock the whole disputed section so it isn't perturbed again this pass:
 * sort the perimeter into columns (each in vertical order) and fill each
 * column from an Up edge down to the matching Down edge. */
function lockSection(g: Wires, perimeter: Xyd[]): void {
  const { w, h, tiles } = g;
  perimeter.sort((a, b) => a.x - b.x || a.y - b.y || a.direction - b.direction);
  let x = -1;
  let y = -1;
  for (let i = 0; i <= perimeter.length; i++) {
    if (i === perimeter.length || perimeter[i].x > x) {
      // Close out the previous column.
      if (x !== -1) {
        while (y < h) {
          tiles[y * w + x] |= SETTLED;
          y++;
        }
        x = -1;
        y = -1;
      }
      if (i === perimeter.length) break;
      x = perimeter[i].x;
      y = 0;
    }

    if (perimeter[i].direction === U) {
      x = perimeter[i].x;
      y = perimeter[i].y;
    } else if (perimeter[i].direction === D) {
      while (y <= perimeter[i].y) {
        tiles[y * w + x] |= SETTLED;
        y++;
      }
      x = -1;
      y = -1;
    }
  }
}
