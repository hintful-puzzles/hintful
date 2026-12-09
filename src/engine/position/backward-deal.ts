/** A planning game's start built backward: a board of groups that fall,
 * made by playing its removal in reverse from the empty board. */

import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/** The start a deal builds backward: each cell of layer `backward` a color
 * from 1, and each layer of `zero` 0, a count of the board where it is
 * `board`. */
export interface Backward {
  readonly backward: string;
  readonly zero: readonly { readonly layer: string; readonly board: boolean }[];
}

/**
 * Upstream samegame.c's `gen_grid`: build a soluble board by playing the game backwards,
 * repeatedly inserting a verified connected two-square blob whose removal
 * reproduces the previous grid, so the intended solution always receives the
 * minimum possible score.
 *
 * The `randomUpto` calls (the blob-color seed, the shuffle-and-consume of the
 * insertion list, the neighbor-excluding color pick, the extension direction)
 * happen in upstream's order. Returns the grid as a flat color array.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: grid generation with color-run constraints and solvability retry.
export function backwardGrid(
  w: number,
  h: number,
  nc: number,
  rng: RandomState,
): number[] {
  const wh = w * h;
  const tc = nc + 1; // sentinel "provisional" color during verification
  const grid = new Array<number>(wh).fill(0);
  const grid2 = new Array<number>(wh).fill(0);
  const list = new Array<number>(wh + w).fill(0);

  const attempt = retryLimit("position: a board built backward with every cell filled");
  for (;;) {
    attempt();
    // Start with two or three squares (parity of w*h) of a random color.
    grid.fill(0);
    const j = 2 + (wh % 2);
    let c = 1 + randomUpto(rng, nc);
    if (j <= w) {
      for (let i = 0; i < j; i++) grid[(h - 1) * w + i] = c;
    } else {
      // Only reachable for w === 1 (j up to 3); place vertically.
      for (let i = 0; i < j; i++) grid[(h - 1 - i) * w] = c;
    }

    for (;;) {
      let n = 0;

      // Build the list of insertion points (column-internal, encoded
      // `y*w+x`; new columns, encoded `h*w+x`).
      if (grid[wh - 1] === 0) {
        for (let i = 0; i < w; i++) {
          list[n++] = wh + i;
          if (grid[(h - 1) * w + i] === 0) break;
        }
      }
      for (let i = 0; i < w; i++) {
        if (grid[(h - 1) * w + i] === 0) break; // no more columns
        if (grid[i] !== 0) continue; // this column is full
        for (let jj = h - 1; jj >= 0; jj--) {
          list[n++] = jj * w + i;
          if (grid[jj * w + i] === 0) break; // this column is exhausted
        }
      }

      if (n === 0) break; // we're done

      // Try each list element in random order until one yields a verified
      // inverse move.
      while (n-- > 0) {
        const idx = randomUpto(rng, n + 1);
        const pos = list[idx];
        list[idx] = list[n];

        const x = pos % w;
        let y = Math.floor(pos / w);

        for (let i = 0; i < wh; i++) grid2[i] = grid[i];

        if (y === h) {
          // Insert a column at position x: shift columns >x rightward,
          // clear column x, then drop y into the grid proper.
          for (let i = w - 1; i > x; i--)
            for (let jj = 0; jj < h; jj++) grid2[jj * w + i] = grid2[jj * w + (i - 1)];
          for (let jj = 0; jj < h; jj++) grid2[jj * w + x] = 0;
          y--;
        }

        // Insert a square within column x at position y (shift the column
        // above y up by one).
        for (let i = 0; i + 1 <= y; i++) grid2[i * w + x] = grid2[(i + 1) * w + x];

        // Pick a color distinct from all neighbors of (x,y): skipping the
        // neighbors' colors needs them sorted and deduplicated.
        const neighbors: number[] = [];
        if (x > 0) neighbors.push(grid2[y * w + (x - 1)]);
        if (x + 1 < w) neighbors.push(grid2[y * w + (x + 1)]);
        if (y > 0) neighbors.push(grid2[(y - 1) * w + x]);
        if (y + 1 < h) neighbors.push(grid2[(y + 1) * w + x]);
        const wrongcol = [...new Set(neighbors)]
          .filter((col) => col > 0)
          .sort((a, b) => a - b);
        if (wrongcol.length === nc) continue; // no color will go here
        c = 1 + randomUpto(rng, nc - wrongcol.length);
        for (const col of wrongcol) {
          if (c >= col) c++;
          else break;
        }

        // Place the new square provisionally as the sentinel color `tc`.
        grid2[y * w + x] = tc;

        // Extend the blob left, right, or up.
        const dirs: number[] = [];
        if (
          x > 0 &&
          grid2[y * w + (x - 1)] !== c &&
          grid2[x - 1] === 0 &&
          (y + 1 >= h || grid2[(y + 1) * w + (x - 1)] !== c) &&
          (y + 1 >= h || grid2[(y + 1) * w + (x - 1)] !== 0) &&
          (x <= 1 || grid2[y * w + (x - 2)] !== c)
        )
          dirs.push(-1); // left
        if (
          x + 1 < w &&
          grid2[y * w + (x + 1)] !== c &&
          grid2[x + 1] === 0 &&
          (y + 1 >= h || grid2[(y + 1) * w + (x + 1)] !== c) &&
          (y + 1 >= h || grid2[(y + 1) * w + (x + 1)] !== 0) &&
          (x + 2 >= w || grid2[y * w + (x + 2)] !== c)
        )
          dirs.push(+1); // right
        if (
          y > 0 &&
          grid2[x] === 0 &&
          (x <= 0 || grid2[(y - 1) * w + (x - 1)] !== c) &&
          (x + 1 >= w || grid2[(y - 1) * w + (x + 1)] !== c)
        ) {
          // Added twice so a vertical domino is about as likely as a
          // horizontal one (debias).
          dirs.push(0, 0);
        }

        if (dirs.length === 0) continue;
        const dir = dirs[randomUpto(rng, dirs.length)];

        // Insert the blob's second square within column (x+dir).
        for (let i = 0; i + 1 <= y; i++)
          grid2[i * w + x + dir] = grid2[(i + 1) * w + x + dir];
        grid2[y * w + x + dir] = tc;

        // Reject placements that split the remaining squares into a
        // sub-area of odd size we can't complete (a spare column can fix
        // one odd subarea when h is odd).
        {
          let nerrs = 0;
          let nfix = 0;
          let k = 0; // current subarea size
          for (let i = 0; i < w; i++) {
            if (grid2[(h - 1) * w + i] === 0) {
              if (h % 2) nfix++;
              continue;
            }
            let jj = 0;
            for (; jj < h && grid2[jj * w + i] === 0; jj++);
            if (jj === 0) {
              if (k % 2) nerrs++;
              k = 0;
            } else {
              k += jj;
            }
          }
          if (k % 2) nerrs++;
          if (nerrs > nfix) continue; // try a different placement
        }

        // Verify the inverse move: removing every `tc` square (and
        // shuffling up) reproduces `grid`, no `tc` is adjacent to `c`, and
        // the `tc` squares form one connected component (checked by the
        // BFS fill below).
        let ok = true;
        let fillstart = -1;
        for (let x1 = 0, x2 = 0; x2 < w; x2++) {
          let usedcol = false;
          let y1 = h - 1;
          for (let y2 = h - 1; y2 >= 0; y2--) {
            if (grid2[y2 * w + x2] === tc) {
              if (fillstart === -1) fillstart = y2 * w + x2;
              if (
                (y2 + 1 < h && grid2[(y2 + 1) * w + x2] === c) ||
                (y2 - 1 >= 0 && grid2[(y2 - 1) * w + x2] === c) ||
                (x2 + 1 < w && grid2[y2 * w + x2 + 1] === c) ||
                (x2 - 1 >= 0 && grid2[y2 * w + x2 - 1] === c)
              )
                ok = false;
              continue;
            }
            if (grid2[y2 * w + x2] === 0) break;
            usedcol = true;
            if (grid2[y2 * w + x2] !== grid[y1 * w + x1]) ok = false;
            y1--;
          }
          if (usedcol) {
            while (y1 >= 0) {
              if (grid[y1 * w + x1] !== 0) ok = false;
              y1--;
            }
          }
          if (!ok) break;
          if (usedcol) x1++;
        }

        // Upstream asserts this never happens; its NDEBUG build skips the
        // placement and hopes the next one avoids the fault. So does this.
        if (!ok) continue;

        // BFS-fill the `tc` region as color `c` (also proves connectivity).
        {
          const queue: number[] = [fillstart];
          let qi = 0;
          while (qi < queue.length) {
            const k = queue[qi++];
            const qx = k % w;
            const qy = Math.floor(k / w);
            grid2[k] = c;
            if (qx > 0 && grid2[k - 1] === tc) queue.push(k - 1);
            if (qx + 1 < w && grid2[k + 1] === tc) queue.push(k + 1);
            if (qy > 0 && grid2[k - w] === tc) queue.push(k - w);
            if (qy + 1 < h && grid2[k + w] === tc) queue.push(k + w);
          }
        }

        for (let i = 0; i < wh; i++) grid[i] = grid2[i];
        break; // done it!
      }

      if (n < 0) break; // tried every insertion point, none worked
    }

    // Retry the whole board if any cell stayed empty.
    if (!grid.includes(0)) break;
  }

  return grid;
}

// --- desc -------------------------------------------------------------

/** The start `start` deals on a board of `w` by `h` of `colors` colors: the
 * board built backward in its layer, every other layer 0. */
export function backwardStart<P>(
  start: Backward,
  w: number,
  h: number,
  colors: number,
  rng: RandomState,
): P {
  const p: Record<string, Int32Array | Float64Array> = {
    [start.backward]: Int32Array.from(backwardGrid(w, h, colors, rng)),
  };
  for (const { layer, board } of start.zero)
    p[layer] = board ? new Float64Array(1) : new Int32Array(w * h);
  return p as unknown as P;
}
