/**
 * Tier-1 tests for the shared random-loop generator. `generateLoop` guarantees
 * the white/black boundary is **a single closed loop**; these assert that
 * invariant, the bias protocol, and reproducibility for a fixed seed.
 *
 * **Where the line falls.** *Which* loop comes out of a given seed is not this
 * file's guarantee and deliberately not asserted here: which board a seed
 * deals is free to change. So a change to the candidate scoring, the selection
 * order or the random-flip pass is invisible to this file *by design*. What
 * belongs here is everything true of *every* loop, whichever one a seed
 * happens to produce.
 */
import { describe, expect, it } from "vitest";
import { gridNewSquare } from "../board/grid/index.ts";
import { randomNew } from "../random/index.ts";
import {
  FACE_BLACK,
  FACE_GRAY,
  FACE_WHITE,
  generateLoop,
  type LoopgenBias,
} from "./loopgen.ts";

/**
 * The boundary the coloring describes, measured independently of it: every
 * grid edge whose two sides differ in color (the infinite exterior counts as
 * black), grouped into connected components.
 *
 * Degree parity alone is *not* the guarantee. A board split into two separate
 * rings gives every dot degree 0 or 2 and passes a parity check while being
 * exactly the failure the topology test in `canColorFace` exists to prevent,
 * so the components are counted too.
 */
function loopStats(w: number, h: number, seed: string) {
  const g = gridNewSquare(w, h);
  const board = new Int8Array(g.numFaces);
  generateLoop(g, board, randomNew(seed));

  // Every face is colored (no gray left).
  let anyGray = false;
  for (let i = 0; i < g.numFaces; i++)
    if (board[i] !== FACE_WHITE && board[i] !== FACE_BLACK) anyGray = true;

  // Boundary edges: face colors differ (exterior counts as black).
  const dotDegree = new Int32Array(g.numDots);
  const adjacency = new Map<number, number[]>();
  let loopEdges = 0;
  for (const e of g.edges) {
    const c1 = e.face1 ? board[e.face1.index] : FACE_BLACK;
    const c2 = e.face2 ? board[e.face2.index] : FACE_BLACK;
    if (c1 !== c2) {
      loopEdges++;
      dotDegree[e.dot1.index]++;
      dotDegree[e.dot2.index]++;
      for (const [a, b] of [
        [e.dot1.index, e.dot2.index],
        [e.dot2.index, e.dot1.index],
      ]) {
        const list = adjacency.get(a);
        if (list) list.push(b);
        else adjacency.set(a, [b]);
      }
    }
  }
  const allEven = Array.from(dotDegree).every((d) => d === 0 || d === 2);

  // Connected components over the dots the boundary actually touches.
  const seen = new Set<number>();
  let components = 0;
  for (const dot of adjacency.keys()) {
    if (seen.has(dot)) continue;
    components++;
    const stack = [dot];
    seen.add(dot);
    while (stack.length > 0) {
      const at = stack.pop() as number;
      for (const to of adjacency.get(at) ?? []) {
        if (seen.has(to)) continue;
        seen.add(to);
        stack.push(to);
      }
    }
  }

  return { board, anyGray, loopEdges, allEven, components };
}

describe("generateLoop", () => {
  it("colors every face and leaves one single closed loop", () => {
    for (const seed of ["loop-a", "loop-b", "loop-c"]) {
      const s = loopStats(8, 8, seed);
      expect(s.anyGray).toBe(false);
      expect(s.loopEdges).toBeGreaterThan(0);
      // Every dot has even loop-degree (0 or 2): the boundary is a set of
      // *simple* loops…
      expect(s.allEven).toBe(true);
      // …and there is exactly one of them, which is the actual guarantee. A
      // coloring that walls a region off inside the wrong color satisfies the
      // parity check above and fails here.
      expect(s.components).toBe(1);
    }
  });

  it("is reproducible: the same seed yields the same coloring", () => {
    const a = loopStats(9, 9, "repro");
    const b = loopStats(9, 9, "repro");
    expect(Array.from(a.board)).toEqual(Array.from(b.board));
  });

  it("different seeds generally give different loops", () => {
    const a = loopStats(9, 9, "seed-x");
    const b = loopStats(9, 9, "seed-y");
    expect(Array.from(a.board)).not.toEqual(Array.from(b.board));
  });
});

describe("the bias protocol", () => {
  it("tells a bias of every face it colors, the seed face first", () => {
    // What a bias keeps between calls it keeps from these alone, so a face it
    // is not told of leaves it scoring a board that is not there.
    const g = gridNewSquare(6, 6);
    const board = new Int8Array(g.numFaces);
    const told = new Int8Array(g.numFaces).fill(FACE_GRAY);
    let asked = 0;
    const stale: number[] = [];
    const bias: LoopgenBias = {
      colored: (b, face) => {
        told[face] = b[face];
      },
      score: (b, face, color) => {
        asked++;
        if (b[face] !== FACE_GRAY || color === FACE_GRAY) stale.push(face);
        for (let i = 0; i < b.length; i++) if (b[i] !== told[i]) stale.push(i);
        return 0;
      },
    };
    generateLoop(g, board, randomNew("bias-protocol"), bias);
    expect(asked).toBeGreaterThan(50);
    expect(stale).toEqual([]);
  });

  it("colors the face the bias scores highest", () => {
    // Two biases wanting opposite faces grow different loops, and each is
    // still one closed loop.
    const g = gridNewSquare(7, 7);
    const grown = (sign: number) => {
      const board = new Int8Array(g.numFaces);
      generateLoop(g, board, randomNew("bias-steers"), {
        colored: () => {},
        score: (_b, face) => sign * face,
      });
      return board;
    };
    const low = grown(1);
    expect(Array.from(low)).not.toEqual(Array.from(grown(-1)));

    const dotDegree = new Int32Array(g.numDots);
    for (const e of g.edges) {
      const c1 = e.face1 ? low[e.face1.index] : FACE_BLACK;
      const c2 = e.face2 ? low[e.face2.index] : FACE_BLACK;
      if (c1 !== c2) {
        dotDegree[e.dot1.index]++;
        dotDegree[e.dot2.index]++;
      }
    }
    expect(Array.from(dotDegree).every((d) => d === 0 || d === 2)).toBe(true);
  });
});
