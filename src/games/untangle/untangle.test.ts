/**
 * Tier-1 behavioral tests for the Untangle port: the exact integer
 * crossing primitive, crossing/completion derivation, generation
 * invariants (planar / degree-capped / starts tangled), the
 * drag→executeMove round-trip, the 8-symmetry Solve, and the
 * move-log-replaces-supersede guarantee (save → moves → load reproduces
 * the vertex positions exactly).
 */

import { describe, expect, it } from "vitest";
import {
  DESC_REPEATED,
  DESC_TOO_SHORT,
  descValue,
  validateDesc,
} from "../../engine/contract/desc-error.ts";
import { UI_UPDATE } from "../../engine/contract/game.ts";
import { NO_SOLUTION } from "../../engine/contract/solve-failure.ts";
import { presetMenu } from "../../engine/game-id/param-label.ts";
import { paramsError } from "../../engine/game-id/params.ts";
import {
  CURSOR_DOWN,
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../../engine/input/pointer.ts";
import { Midend } from "../../engine/midend/midend.ts";
import { decodeSave } from "../../engine/midend/save.ts";
import { readLayout } from "../../engine/position/points-layout.ts";
import { randomNew, randomUpto } from "../../engine/random/index.ts";
import { driveMidend } from "../../engine/testing/drive-midend.ts";
import { untangleGame } from "./index.ts";
import {
  cross,
  crossedFrom,
  type Edge,
  findCrossings,
  isUntangled,
  parseDesc,
  type RationalPoint,
  type UntangleMove,
} from "./state.ts";

const pt = (x: number, y: number, d = 1): RationalPoint => ({ x, y, d });

describe("cross() — exact integer segment intersection", () => {
  it("detects a clean X crossing", () => {
    expect(cross(pt(0, 0), pt(2, 2), pt(0, 2), pt(2, 0))).toBe(true);
  });
  it("rejects two clearly separate segments", () => {
    expect(cross(pt(0, 0), pt(1, 0), pt(0, 1), pt(1, 2))).toBe(false);
  });
  it("rejects parallel disjoint segments", () => {
    expect(cross(pt(0, 0), pt(2, 0), pt(0, 1), pt(2, 1))).toBe(false);
  });
  it("counts an endpoint lying on the other segment as a crossing", () => {
    // (1,1) is the midpoint of the first segment and an endpoint of the second.
    expect(cross(pt(0, 0), pt(2, 2), pt(1, 1), pt(3, 0))).toBe(true);
  });
  it("counts a collinear overlap as a crossing", () => {
    expect(cross(pt(0, 0), pt(2, 0), pt(1, 0), pt(3, 0))).toBe(true);
  });
  it("rejects a collinear gap (no overlap)", () => {
    expect(cross(pt(0, 0), pt(1, 0), pt(2, 0), pt(3, 0))).toBe(false);
  });
  it("is denominator-independent (mixed d)", () => {
    // Same geometry as the clean X, but the second segment uses d=2.
    expect(cross(pt(0, 0), pt(2, 2), pt(0, 4, 2), pt(4, 0, 2))).toBe(true);
  });
});

describe("findCrossings", () => {
  const edges = [
    { a: 0, b: 2 },
    { a: 1, b: 3 },
  ];
  it("flags both edges of a crossing pair and reports not-completed", () => {
    // A square's two diagonals cross.
    const pts = [pt(0, 0), pt(2, 0), pt(2, 2), pt(0, 2)];
    const { crosses, completed } = findCrossings(pts, edges);
    expect(crosses).toEqual([true, true]);
    expect(completed).toBe(false);
  });
  it("reports completed when no edges cross", () => {
    // Move the points so 0-2 and 1-3 no longer cross.
    const pts = [pt(0, 0), pt(1, 0), pt(0, 1), pt(1, 1)];
    const { crosses, completed } = findCrossings(pts, edges);
    expect(crosses).toEqual([false, false]);
    expect(completed).toBe(true);
  });
  it("ignores adjacent edges (sharing a vertex)", () => {
    const adj = [
      { a: 0, b: 1 },
      { a: 1, b: 2 },
    ];
    const pts = [pt(0, 0), pt(1, 0), pt(2, 0)];
    expect(findCrossings(pts, adj).completed).toBe(true);
  });

  // The render's flags and the hint's counts are this, for speed; the board's
  // finish is the description's. Points on a 3×3 grid of mixed denominators
  // put ends on lines, lines on one line and points on one another, where
  // `cross` reads the two lines unequally.
  it("crosses as the description says", () => {
    const rng = randomNew("untangle crosses");
    const upto = (k: number) => randomUpto(rng, k);
    const n = 6;
    const all: Edge[] = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) all.push({ a, b });
    let finished = 0;
    for (let k = 0; k < 3000; k++) {
      const edges = all.filter(() => upto(3) === 0);
      const board = { n, edges };
      const pts = Array.from({ length: n }, () => {
        const d = 1 + upto(2);
        return pt(upto(3) * d, upto(3) * d, d);
      });
      const { crosses, completed } = findCrossings(pts, edges);
      expect(isUntangled(board, pts)).toBe(completed);
      if (completed) finished++;
      edges.forEach((e, i) => {
        expect(crossedFrom(board, pts, e.a).includes(e.b)).toBe(crosses[i]);
      });
    }
    // Both answers met, often.
    expect(finished).toBeGreaterThan(300);
    expect(finished).toBeLessThan(2700);
  });
});

describe("params", () => {
  it("round-trips and offers the five presets", () => {
    expect(
      untangleGame.decodeParams(untangleGame.encodeParams({ n: 10 }, true)),
    ).toEqual({
      n: 10,
    });
    const presets = presetMenu(untangleGame).submenu;
    expect(presets?.map((p) => p.params?.n)).toEqual([6, 10, 15, 20, 25]);
    expect(presets?.map((p) => p.title)).toEqual([
      "6 points",
      "10 points",
      "15 points",
      "20 points",
      "25 points",
    ]);
  });
  it("rejects too-few and unreasonably-large", () => {
    const error = (n: number) => paramsError(untangleGame, { n }, true);
    expect(error(3)).toBe("Number of points must be at least 4.");
    expect(error(100000)).toBe("Number of points must be at most 2000.");
    expect(error(10)).toBeNull();
  });
});

describe("desc", () => {
  it("refuses a repeated edge and a board with no edges", () => {
    const p = { n: 4 };
    expect(validateDesc(untangleGame, p, "0-1,1-2,2-3")).toBeNull();
    expect(validateDesc(untangleGame, p, "0-1,1-2,0-1")).toBe(DESC_REPEATED);
    expect(validateDesc(untangleGame, p, "0-1,1-2,1-0")).toBe(DESC_REPEATED);
    expect(validateDesc(untangleGame, p, "")).toBe(DESC_TOO_SHORT);
    expect(validateDesc(untangleGame, p, "0-1,")).toBe(DESC_TOO_SHORT);
  });
});

describe("generation invariants", () => {
  for (const n of [6, 10, 15, 20]) {
    it(`n=${n}: planar solution, degree ≤ 4, starts tangled`, () => {
      for (let seed = 0; seed < 8; seed++) {
        const { desc, aux } = untangleGame.newDesc(
          { n },
          randomNew(`gen-${n}-${seed}`),
        );
        expect(aux).toBeDefined();
        const edges = descValue(parseDesc({ n }, desc));

        // Degree cap: every vertex has at most MAXDEGREE = 4 edges.
        const degree = new Array<number>(n).fill(0);
        for (const e of edges) {
          degree[e.a]++;
          degree[e.b]++;
        }
        expect(Math.max(...degree)).toBeLessThanOrEqual(4);

        // The solved (aux) layout is crossing-free — i.e. planar.
        const solved = readLayout(aux ?? "", n);
        expect(solved).not.toBeNull();
        expect(findCrossings(solved ?? [], edges).completed).toBe(true);

        // The initial circle layout has at least one crossing (never
        // starts solved).
        expect(untangleGame.status(untangleGame.newState({ n }, desc))).toBe("ongoing");
      }
    });
  }
});

describe("moves and solve", () => {
  it("executeMove repositions a vertex and recomputes crossings", () => {
    const { desc } = untangleGame.newDesc({ n: 10 }, randomNew("move-seed"));
    const s0 = untangleGame.newState({ n: 10 }, desc);
    const move: UntangleMove = {
      kind: "place",
      points: [{ i: 0, x: 123, y: 45, d: 64 }],
      solving: false,
    };
    const s1 = untangleGame.executeMove(s0, move);
    expect(s1.pts[0]).toEqual({ x: 123, y: 45, d: 64 });
    expect(s1.pts[1]).toEqual(s0.pts[1]); // others untouched
    expect(s0.pts[0]).not.toEqual(s1.pts[0]); // original state immutable
  });

  it("a drag committed at fractional pointer coords stores integer coords (no BigInt RangeError)", () => {
    // Pointer events can carry sub-pixel coords (dpr scaling), and a
    // fractional vertex coordinate makes `cross()`'s BigInt accumulator
    // throw a RangeError the moment crossings are recomputed.
    const { desc } = untangleGame.newDesc({ n: 10 }, randomNew("frac-drag"));
    const s0 = untangleGame.newState({ n: 10 }, desc);
    const ui = untangleGame.newUi(s0);
    const ds = untangleGame.newDrawState(s0, 64);

    // Grab vertex 0 (circle layout: d = 64 = tileSize, so its rational
    // coordinate is already its pixel), then release at an in-window
    // fractional position.
    const v0 = s0.pts[0];
    untangleGame.interpretMove(s0, ui, ds, { x: v0.x, y: v0.y }, LEFT_BUTTON);
    const move = untangleGame.interpretMove(
      s0,
      ui,
      ds,
      { x: 160.25, y: 100.5 },
      LEFT_RELEASE,
    );
    expect(move).not.toBeNull();
    expect(move).not.toBe(UI_UPDATE);
    const s1 = untangleGame.executeMove(s0, move as UntangleMove);
    expect(Number.isInteger(s1.pts[0].x)).toBe(true);
    expect(Number.isInteger(s1.pts[0].y)).toBe(true);
  });

  it("fuzz: randomized fractional drags keep every coordinate integral and never throw", () => {
    // The fundamental guard: drive many drags through the real input
    // pipeline at arbitrary sub-pixel targets, with snap on and off and an
    // odd tile size that provokes fractional intermediates, and assert the
    // `RationalPoint` integer invariant holds after every committed move
    // (so `cross()` never sees a fraction).
    const { desc } = untangleGame.newDesc({ n: 10 }, randomNew("fuzz-drag"));
    let s = untangleGame.newState({ n: 10 }, desc);
    const ui = untangleGame.newUi(s);
    const ds = untangleGame.newDrawState(s, 53); // odd size → fractional pixel mappings

    // Deterministic LCG so the fuzz is reproducible.
    let seed = 0x9e3779b1;
    const rnd = () => {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };

    const allIntegral = () =>
      s.pts.every(
        (p) => Number.isInteger(p.x) && Number.isInteger(p.y) && Number.isInteger(p.d),
      );

    let committed = 0;
    for (let iter = 0; iter < 250; iter++) {
      ui.snapToGrid = rnd() < 0.5;
      const vi = Math.floor(rnd() * s.n);
      const v = s.pts[vi];
      const px = (v.x * ds.tileSize) / v.d;
      const py = (v.y * ds.tileSize) / v.d;
      untangleGame.interpretMove(s, ui, ds, { x: px, y: py }, LEFT_BUTTON);
      // In-window fractional target (the case the RangeError came from).
      const tx = rnd() * s.w * ds.tileSize;
      const ty = rnd() * s.w * ds.tileSize;
      untangleGame.interpretMove(s, ui, ds, { x: tx, y: ty }, LEFT_DRAG);
      const move = untangleGame.interpretMove(
        s,
        ui,
        ds,
        { x: tx, y: ty },
        LEFT_RELEASE,
      );
      if (move && move !== UI_UPDATE) {
        s = untangleGame.executeMove(s, move as UntangleMove); // must not throw
        expect(allIntegral()).toBe(true);
        committed++;
      }
    }
    // An input change that stopped producing a move would make the fuzz run
    // 250 iterations and assert nothing.
    expect(committed, "the fuzz committed no move at all").toBeGreaterThan(200);
  });

  it("a drag released far outside the area clamps to the boundary and commits (no cancel)", () => {
    // A deliberate divergence from upstream's drag-off-to-cancel: a drop
    // outside the play area pins the vertex at the nearest in-bounds spot
    // and commits there rather than resetting to the start.
    const { desc } = untangleGame.newDesc({ n: 10 }, randomNew("clamp-drag"));
    const s0 = untangleGame.newState({ n: 10 }, desc);
    const ui = untangleGame.newUi(s0);
    const ds = untangleGame.newDrawState(s0, 64);
    const size = s0.w * 64; // 5 * 64 = 320
    const margin = 8; // PLAY_BORDER_INSET (2) + CIRCLE_RADIUS (6)

    const v0 = s0.pts[0];
    untangleGame.interpretMove(s0, ui, ds, { x: v0.x, y: v0.y }, LEFT_BUTTON);
    // Drag far outside, then release (the live position rides the drag).
    untangleGame.interpretMove(s0, ui, ds, { x: 99999, y: -99999 }, LEFT_DRAG);
    const move = untangleGame.interpretMove(
      s0,
      ui,
      ds,
      { x: 99999, y: -99999 },
      LEFT_RELEASE,
    );
    // It commits (a move), not a cancel (UI_UPDATE).
    expect(move).not.toBeNull();
    expect(move).not.toBe(UI_UPDATE);
    const s1 = untangleGame.executeMove(s0, move as UntangleMove);
    const p = s1.pts[0];
    // Pinned to the nearest in-bounds corner: bottom-right x, top y.
    expect(p.x).toBe(size - margin);
    expect(p.y).toBe(margin);
  });

  it("executeMove rejects a non-integer coordinate (contract guard)", () => {
    const { desc } = untangleGame.newDesc({ n: 6 }, randomNew("int-guard"));
    const s0 = untangleGame.newState({ n: 6 }, desc);
    expect(() =>
      untangleGame.executeMove(s0, {
        kind: "place",
        points: [{ i: 0, x: 40.94, y: 10, d: 64 }],
        solving: false,
      }),
    ).toThrow(/integral/);
  });

  it("throws on a malformed move", () => {
    const { desc } = untangleGame.newDesc({ n: 6 }, randomNew("bad-move"));
    const s0 = untangleGame.newState({ n: 6 }, desc);
    expect(() =>
      untangleGame.executeMove(s0, {
        kind: "place",
        points: [{ i: 0, x: 1, y: 1, d: 0 }], // d must be > 0
        solving: false,
      }),
    ).toThrow();
  });

  it("Solve lands a crossing-free board", () => {
    for (let seed = 0; seed < 6; seed++) {
      const { desc, aux } = untangleGame.newDesc({ n: 10 }, randomNew(`solve-${seed}`));
      const init = untangleGame.newState({ n: 10 }, desc);
      const res = untangleGame.solve(init, init, aux);
      expect(res?.ok).toBe(true);
      if (!res?.ok) continue;
      const solved = untangleGame.executeMove(init, res.move);
      expect(untangleGame.status(solved)).toBe("solved");
    }
  });

  it("Solve works from the edges alone, without aux", () => {
    for (const n of [6, 10, 25]) {
      const { desc } = untangleGame.newDesc({ n }, randomNew(`no-aux-${n}`));
      const init = untangleGame.newState({ n }, desc);
      const res = untangleGame.solve(init, init, undefined);
      if (!res?.ok) throw new Error(`Solve refused n=${n}`);
      expect(untangleGame.status(untangleGame.executeMove(init, res.move))).toBe(
        "solved",
      );
    }
  });

  it("Solve refuses a graph that cannot be untangled", () => {
    const init = untangleGame.newState(
      { n: 5 },
      "0-1,0-2,0-3,0-4,1-2,1-3,1-4,2-3,2-4,3-4",
    );
    expect(untangleGame.solve(init, init, undefined)).toEqual({
      ok: false,
      error: NO_SOLUTION,
    });
  });

  it("midend threads aux into Solve and reports solved status (regression)", () => {
    // Solve needs the midend to thread `aux` through from `newDesc`.
    const h = driveMidend(untangleGame);
    const me = h.midend;
    me.newGameFromId("10#midend-aux-status");
    me.solve();
    expect(h.last("game-state-change")?.status).toBe("solved-with-help");
  });

  it("midend Solve works on a loaded game, which has no aux", () => {
    // A resumed save carries no aux; the layout comes from the edges instead.
    const gen = new Midend(untangleGame);
    gen.newGameFromId("10#loaded-no-aux");
    const saved = gen.saveGame();

    const h = driveMidend(untangleGame);
    const loaded = h.midend;
    expect(loaded.loadGame(saved)).toBeNull();
    expect(loaded.solve()).toBeNull();
    expect(h.last("game-state-change")?.status).toBe("solved-with-help");
  });
});

describe("a vertex picked up with the keyboard and put down where it was", () => {
  // Vertices are fractions over the preferred tile size, so only another
  // size reads one at a pixel that is not the vertex itself.
  for (const side of [320, 500, 777]) {
    it(`is no step of Undo on a board ${side} pixels across`, () => {
      const h = driveMidend(untangleGame);
      const me = h.midend;
      me.newGameFromId("10#put-down-in-place");
      me.size({ w: side, h: side });
      const moves = () => h.last("game-state-change")?.currentMove;

      me.processInput(0, 0, CURSOR_SELECT);
      me.processInput(0, 0, CURSOR_SELECT);
      me.processInput(0, 0, CURSOR_SELECT);
      expect(moves()).toBe(0);

      // Nudged first, the same put-down is a move.
      me.processInput(0, 0, CURSOR_SELECT);
      me.processInput(0, 0, CURSOR_DOWN);
      me.processInput(0, 0, CURSOR_SELECT);
      expect(moves()).toBe(1);
    });
  }
});

describe("save → moves → load reproduces vertex positions (move-log, no supersede)", () => {
  const playthrough = (): UntangleMove[] => [
    { kind: "place", points: [{ i: 0, x: 50, y: 60, d: 64 }], solving: false },
    { kind: "place", points: [{ i: 3, x: 120, y: 30, d: 64 }], solving: false },
    { kind: "place", points: [{ i: 5, x: 200, y: 180, d: 64 }], solving: false },
  ];

  it("state-level: fresh newState + replay yields identical pts", () => {
    const { desc } = untangleGame.newDesc({ n: 10 }, randomNew("replay"));
    const moves = playthrough();
    const apply = (): RationalPoint[] => {
      let s = untangleGame.newState({ n: 10 }, desc);
      for (const m of moves) s = untangleGame.executeMove(s, m);
      return s.pts;
    };
    expect(apply()).toEqual(apply());
    expect(apply()[0]).toEqual({ x: 50, y: 60, d: 64 });
  });

  it("midend-level: saveGame → loadGame → identical re-save (moves persisted)", () => {
    const me = new Midend(untangleGame);
    expect(me.newGameFromId("10#midend-save")).toBeNull();
    me.playMoves(playthrough());
    const saved = me.saveGame();

    const env = decodeSave(saved);
    expect(env.puzzleId).toBe("untangle");
    expect(env.moves.length).toBe(3);

    const me2 = new Midend(untangleGame);
    expect(me2.loadGame(saved)).toBeNull();
    // Re-saving the loaded game yields the same bytes — desc + move log
    // (and thus every reconstructed position) round-tripped exactly.
    expect(Array.from(me2.saveGame())).toEqual(Array.from(saved));
  });
});

describe("preferences defaults", () => {
  it("ships show-crossed-edges ON, snap OFF, vertex-style Circles", () => {
    const me = new Midend(untangleGame);
    me.newGameFromId("10#prefs");
    expect(me.getPreferences()).toEqual({
      "snap-to-grid": false,
      "show-crossed-edges": true,
      "vertex-style": 0,
      "show-timer": true,
    });
    expect(me.getPreferencesConfig().items["vertex-style"]).toEqual({
      type: "choices",
      name: "Display style for vertices",
      choicenames: ["Circles", "Numbers"],
    });
  });
});
