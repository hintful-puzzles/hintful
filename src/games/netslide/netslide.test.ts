/**
 * Netslide behavioral tests.
 *
 * Tier 1 (pure logic) for the codec, the slide primitives, the ring cursor, the
 * generator's structural invariants, input mapping and the win condition; tier
 * 2.5 (`renderScenario` against a real `Midend`) for the frames — the opener and
 * a mid-slide animation frame.
 */

import { describe, expect, it } from "vitest";
import {
  D,
  DIRECTIONS,
  dirCount,
  L,
  opposite,
  R,
  U,
} from "../../engine/board/square-edges.ts";
import { resolvePalette } from "../../engine/color/color-mkhighlight.ts";
import { COL_FLASH, COL_FLASH_LEAD } from "../../engine/color/roles.ts";
import {
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
  descBadCharacter,
  validateDesc,
} from "../../engine/contract/desc-error.ts";
import { describeParams, presetMenu } from "../../engine/game-id/param-label.ts";
import { paramsError } from "../../engine/game-id/params.ts";
import { slidePieces } from "../../engine/hint/slide-planner.ts";
import {
  CURSOR_RIGHT,
  CURSOR_SELECT,
  LEFT_BUTTON,
  RIGHT_BUTTON,
} from "../../engine/input/pointer.ts";
import { offset } from "../../engine/mechanics/wires.ts";
import { Midend } from "../../engine/midend/midend.ts";
import { COL_ARROW, tilesColors, tilesScheme } from "../../engine/position/tiles.ts";
import { randomNew } from "../../engine/random/index.ts";
import type { Flash } from "../../engine/render/win-wave.ts";
import { driveMidend } from "../../engine/testing/drive-midend.ts";
import { preferredDrawState } from "../../engine/testing/preferred-draw-state.ts";
import { leafPresets } from "../../engine/testing/presets.ts";
import type { DrawOp } from "../../engine/testing/recording-drawing.ts";
import { opsOfKind, RecordingDrawing } from "../../engine/testing/recording-drawing.ts";
import { renderScenario } from "../../engine/testing/render-scenario.ts";
import { expectWinFlashTravels, winFlashRun } from "../../engine/testing/win-flash.ts";
import { newDesc } from "./generator.ts";
import { netslideGame } from "./index.ts";
import {
  border,
  COL_BARRIER,
  COL_BORDER,
  COL_LOWLIGHT,
  COL_POWERED,
  COL_WIRE,
  PREFERRED_TILE_SIZE,
} from "./render.ts";
import {
  ACTIVE,
  c2pos,
  computeActive,
  decodeParams,
  encodeParams,
  hasNoSolution,
  isComplete,
  type NetslideParams,
  newState,
  newUi,
  pos2c,
  positionOf,
  poweredTiles,
  rulesOf,
  slideCol,
  slideRow,
} from "./state.ts";

const EASY_5x5: NetslideParams = {
  w: 5,
  h: 5,
  wrapping: false,
  barrierProbability: 1,
  movetarget: 0,
};

const hexGrid = (aux: string) => Uint8Array.from(aux, (c) => Number.parseInt(c, 16));

/* ----------------------------------------------------------------------
 * Params + desc codec.
 */

describe("netslide params", () => {
  it("round-trips wrapping, a fractional barrier probability and a move target", () => {
    const p: NetslideParams = {
      w: 5,
      h: 5,
      wrapping: true,
      barrierProbability: 0.5,
      movetarget: 20,
    };
    expect(encodeParams(p, true)).toBe("5x5wb0.5m20");
    expect(decodeParams("5x5wb0.5m20")).toEqual(p);
  });

  it("keeps the move target in the short encoding, but drops the barriers", () => {
    // Upstream is explicit that the shuffle limit is part of the *limited*
    // params: a game id has to name it, since the status bar reports against it.
    const p: NetslideParams = {
      w: 4,
      h: 4,
      wrapping: false,
      barrierProbability: 1,
      movetarget: 7,
    };
    expect(encodeParams(p, false)).toBe("4x4m7");
    expect(encodeParams(p, true)).toBe("4x4b1m7");
  });

  it("reads a bare size as a square grid", () => {
    expect(decodeParams("6")).toMatchObject({ w: 6, h: 6 });
  });

  it("rejects degenerate params", () => {
    const error = (p: NetslideParams) => paramsError(netslideGame, p, true);
    expect(error({ ...EASY_5x5, w: 1 })).toBe("Width must be at least 2.");
    expect(error({ ...EASY_5x5, h: 1 })).toBe("Height must be at least 2.");
    expect(error({ ...EASY_5x5, barrierProbability: -0.1 })).toBe(
      "Barrier probability must be at least 0.",
    );
    expect(error({ ...EASY_5x5, barrierProbability: 1.5 })).toBe(
      "Barrier probability must be at most 1.",
    );
    expect(error({ ...EASY_5x5, movetarget: -1 })).toBe(
      "Number of shuffling moves must be at least 0.",
    );
    expect(error(EASY_5x5)).toBeNull();
  });

  it("names its presets, and labels a custom grid by its fields", () => {
    const sections = presetMenu(netslideGame).submenu ?? [];
    expect(sections.map((s) => s.title)).toEqual(["Bordered", "Wrapping"]);
    expect(sections.map((s) => s.submenu?.[0]?.title)).toEqual([
      "3x3 easy",
      "3x3 hard",
    ]);
    expect(
      describeParams(netslideGame, {
        w: 4,
        h: 5,
        wrapping: true,
        barrierProbability: 0.5,
        movetarget: 12,
      }),
    ).toBe("Wrapping: 4x5, 50% barriers, 12 shuffles");
  });
});

describe("netslide desc", () => {
  it("parses barriers back symmetrically", () => {
    const { desc } = newDesc(EASY_5x5, randomNew("desc-roundtrip"));
    expect(validateDesc(netslideGame, EASY_5x5, desc)).toBeNull();

    // A wall between two tiles must be recorded on both of them, or the flood
    // fill would leak through it in one direction only.
    const s = newState(EASY_5x5, desc);
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        for (const dir of DIRECTIONS) {
          if (!(s.barriers[y * s.w + x] & dir)) continue;
          const n = offset(x, y, dir, s.w, s.h);
          expect(s.barriers[n.y * s.w + n.x] & opposite(dir)).toBeTruthy();
        }
      }
    }
  });

  it("fences a non-wrapping game in with a border wall", () => {
    const s = newState(EASY_5x5, newDesc(EASY_5x5, randomNew("border")).desc);
    for (let x = 0; x < s.w; x++) {
      expect(s.barriers[x] & U).toBeTruthy();
      expect(s.barriers[(s.h - 1) * s.w + x] & D).toBeTruthy();
    }
    for (let y = 0; y < s.h; y++) {
      expect(s.barriers[y * s.w] & L).toBeTruthy();
      expect(s.barriers[y * s.w + (s.w - 1)] & R).toBeTruthy();
    }
  });

  it("leaves a wrapping, barrier-free game entirely unwalled", () => {
    const p = { ...EASY_5x5, wrapping: true, barrierProbability: 0 };
    const s = newState(p, newDesc(p, randomNew("wrap")).desc);
    expect(s.barriers.every((b) => b === 0)).toBe(true);
  });

  it("rejects a short, a long, and a corrupt desc", () => {
    const p: NetslideParams = { ...EASY_5x5, w: 2, h: 2 };
    expect(validateDesc(netslideGame, p, "1234")).toBeNull();
    expect(validateDesc(netslideGame, p, "123")).toBe(DESC_TOO_SHORT);
    expect(validateDesc(netslideGame, p, "12345")).toBe(DESC_TOO_LONG);
    expect(validateDesc(netslideGame, p, "12z4")).toBe(descBadCharacter("z"));
  });

  it("proves no slides finish a board with too few arms, or a tile with none", () => {
    const p: NetslideParams = { ...EASY_5x5, w: 2, h: 2 };
    // Three joins make one network of four tiles, and take six arm ends.
    expect(hasNoSolution(newState(p, "1111"))).toBe(true);
    expect(hasNoSolution(newState(p, "1113"))).toBe(true);
    expect(hasNoSolution(newState(p, "1133"))).toBe(false);
    // Arms enough, and a tile nothing can join.
    expect(hasNoSolution(newState(p, "0fff"))).toBe(true);
  });
});

/* ----------------------------------------------------------------------
 * Sliding.
 */

describe("netslide slides", () => {
  it("slides a row, wrapping around", () => {
    // `dir = +1` shifts contents toward *lower* x — the way the arrow the
    // player clicked points — and the tile falling off the left reappears right.
    const tiles = Uint8Array.from([1, 2, 3, 4, 5, 6]); // 3 wide, 2 tall
    slideRow(3, tiles, +1, 0);
    expect([...tiles]).toEqual([2, 3, 1, 4, 5, 6]);
    slideRow(3, tiles, -1, 0);
    expect([...tiles]).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("slides a column, wrapping around", () => {
    const tiles = Uint8Array.from([1, 2, 3, 4, 5, 6]); // 2 wide, 3 tall
    slideCol(2, 3, tiles, +1, 0);
    expect([...tiles]).toEqual([3, 2, 5, 4, 1, 6]);
    slideCol(2, 3, tiles, -1, 0);
    expect([...tiles]).toEqual([1, 2, 3, 4, 5, 6]);
  });

  // The generator's shuffle, the planner's slide and the board's powered
  // highlight are each the game's own, held to the description's.
  it("slides and powers as the description says", () => {
    const rng = randomNew("netslide described");
    let boards = 0;
    for (const { params: p } of leafPresets(netslideGame)) {
      for (let deal = 0; deal < 3; deal++) {
        let s = newState(p, newDesc(p, rng).desc);
        const rules = rulesOf(s);
        for (let step = 0; step < 12; step++) {
          boards++;
          const at = positionOf(s.tiles);
          const lit = [...computeActive(s, -1, -1)].flatMap((a, c) =>
            a !== 0 ? [c] : [],
          );
          expect(poweredTiles(s)).toEqual(lit);
          expect(isComplete(s)).toBe(lit.length === s.w * s.h);
          const moves = rules.moves(at);
          for (const m of moves) {
            const axis = m.L < s.h ? "row" : "col";
            const index = axis === "row" ? m.L : m.L - s.h;
            const delta = m.k === 1 ? 1 : -1;
            const planned = new Int32Array(s.w * s.h);
            slidePieces(at.tile, planned, s.w, s.h, { axis, index, delta });
            expect([...planned]).toEqual([...rules.play(at, m).tile]);
            const shuffled = Uint8Array.from(s.tiles);
            if (axis === "row") slideRow(s.w, shuffled, -delta, index);
            else slideCol(s.w, s.h, shuffled, -delta, index);
            expect([...shuffled]).toEqual([...planned]);
          }
          const m = moves[step % moves.length];
          s = netslideGame.executeMove(s, {
            type: "slide",
            axis: m.L < s.h ? "row" : "col",
            index: m.L < s.h ? m.L : m.L - s.h,
            dir: m.k === 1 ? -1 : 1,
          });
        }
      }
    }
    expect(boards).toBeGreaterThan(300);
  });
});

/* ----------------------------------------------------------------------
 * The generator's structural invariants.
 */

describe("netslide generator", () => {
  it("builds a spanning tree: all reachable, no full crosses, no loops", () => {
    for (const seed of ["tree-0", "tree-1", "tree-2"]) {
      for (const p of [
        EASY_5x5,
        { ...EASY_5x5, wrapping: true, barrierProbability: 0 },
        { ...EASY_5x5, w: 6, h: 4 },
      ]) {
        const { desc, aux } = newDesc(p, randomNew(seed));
        const solution = { ...newState(p, desc), tiles: hexGrid(aux) };

        // Every tile is powered from the center.
        expect(isComplete(solution)).toBe(true);

        // No full crosses: a four-armed tile is identical in every orientation,
        // so it would tell the player nothing.
        for (const tile of solution.tiles) expect(dirCount(tile)).toBeLessThan(4);

        // No loops: a spanning tree over w·h tiles has exactly w·h − 1 edges,
        // and every edge is counted once from each of its two ends.
        const arms = [...solution.tiles].reduce((n, t) => n + dirCount(t), 0);
        expect(arms / 2).toBe(p.w * p.h - 1);
      }
    }
  });

  it("wires are symmetric — both tiles agree a connection exists", () => {
    const { desc, aux } = newDesc(EASY_5x5, randomNew("symmetry"));
    const s = newState(EASY_5x5, desc);
    const tiles = hexGrid(aux);
    let wires = 0;
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        for (const dir of DIRECTIONS) {
          if (!(tiles[y * s.w + x] & dir)) continue;
          const n = offset(x, y, dir, s.w, s.h);
          expect(tiles[n.y * s.w + n.x] & opposite(dir)).toBeTruthy();
          wires++;
        }
      }
    }
    // An all-blank grid — or a `hexGrid` returning zeros — would pass silently.
    expect(wires, "the grid carried no wires at all").toBeGreaterThan(s.w * s.h);
  });

  it("more barriers on one seed keeps the same grid and only adds walls", () => {
    // Upstream picks barriers *after* shuffling, one at a time from the
    // candidate list, precisely so a player who finds a board too hard and asks
    // for more barriers keeps the ones they had already worked out.
    const at = (bprob: number) => {
      const p = { ...EASY_5x5, barrierProbability: bprob };
      return newState(p, newDesc(p, randomNew("superset")).desc);
    };
    const low = at(0.5);
    const high = at(1);

    expect([...high.tiles]).toEqual([...low.tiles]); // the same shuffled grid

    for (let i = 0; i < low.barriers.length; i++) {
      const lowWalls = low.barriers[i] & 0x0f;
      expect(high.barriers[i] & 0x0f & lowWalls).toBe(lowWalls);
    }
  });

  it("honors an explicit shuffle target and reports it", () => {
    const p = { ...EASY_5x5, movetarget: 12 };
    const s = newState(p, newDesc(p, randomNew("target")).desc);
    expect(netslideGame.statusbarText?.(s, newUi(s))).toContain("(target 12)");
  });
});

/* ----------------------------------------------------------------------
 * Input.
 */

/** The pixel at the center of a gutter cell: `(-1, y)` is the gutter beside row
 * `y` on the left, `(w, y)` the one on the right, and so on around the ring. */
function gutterPoint(cx: number, cy: number) {
  const ts = PREFERRED_TILE_SIZE;
  const b = Math.floor((3 * ts) / 4) + 1; // BORDER, NARROW_BORDERS variant
  return { x: b + cx * ts + ts / 2, y: b + cy * ts + ts / 2 };
}

describe("netslide input", () => {
  const s = newState(EASY_5x5, newDesc(EASY_5x5, randomNew("input")).desc);

  it("maps each of the four gutters to the slide its arrow shows", () => {
    const ui = newUi(s);
    const click = (cx: number, cy: number, button = LEFT_BUTTON) =>
      netslideGame.interpretMove(
        s,
        ui,
        preferredDrawState(netslideGame, s),
        gutterPoint(cx, cy),
        button,
      );

    expect(click(-1, 0)).toEqual({ type: "slide", axis: "row", index: 0, dir: +1 });
    expect(click(s.w, 0)).toEqual({ type: "slide", axis: "row", index: 0, dir: -1 });
    expect(click(0, -1)).toEqual({ type: "slide", axis: "col", index: 0, dir: +1 });
    expect(click(0, s.h)).toEqual({ type: "slide", axis: "col", index: 0, dir: -1 });
  });

  it("reverses the slide on the right button", () => {
    const ui = newUi(s);
    const at = (button: number) =>
      netslideGame.interpretMove(
        s,
        ui,
        preferredDrawState(netslideGame, s),
        gutterPoint(-1, 0),
        button,
      );
    expect(at(LEFT_BUTTON)).toEqual({ type: "slide", axis: "row", index: 0, dir: +1 });
    expect(at(RIGHT_BUTTON)).toEqual({ type: "slide", axis: "row", index: 0, dir: -1 });
  });

  it("refuses the center row and column, which cannot be slid", () => {
    const ui = newUi(s);
    const click = (cx: number, cy: number) =>
      netslideGame.interpretMove(
        s,
        ui,
        preferredDrawState(netslideGame, s),
        gutterPoint(cx, cy),
        LEFT_BUTTON,
      );
    expect(click(-1, s.cy)).toBeNull();
    expect(click(s.w, s.cy)).toBeNull();
    expect(click(s.cx, -1)).toBeNull();
    expect(click(s.cx, s.h)).toBeNull();
  });

  it("refuses a click on the board itself", () => {
    const ui = newUi(s);
    expect(
      netslideGame.interpretMove(
        s,
        ui,
        preferredDrawState(netslideGame, s),
        gutterPoint(1, 1),
        LEFT_BUTTON,
      ),
    ).toBeNull();
  });

  it("walks the cursor round the ring, never stopping on an un-slidable line", () => {
    const ui = newUi(s);
    expect(ui.cursor.visible).toBe(false);

    // Walk further than one full circuit, so every arrow position is visited.
    for (let i = 0; i < 2 * (s.w + s.h) + 3; i++) {
      netslideGame.interpretMove(
        s,
        ui,
        preferredDrawState(netslideGame, s),
        { x: 0, y: 0 },
        CURSOR_RIGHT,
      );
      expect(ui.cursor.visible).toBe(true);
      // Never parked beside the center column or the center row...
      expect(ui.cursor.x === s.cx && ui.cursor.y >= 0 && ui.cursor.y < s.h).toBe(false);
      expect(ui.cursor.y === s.cy && ui.cursor.x >= 0 && ui.cursor.x < s.w).toBe(false);
      // ...and never off the ring.
      expect(() => c2pos(s.w, s.h, ui.cursor.x, ui.cursor.y)).not.toThrow();
    }
  });

  it("select slides the line the cursor is on", () => {
    const ui = newUi(s);
    netslideGame.interpretMove(
      s,
      ui,
      preferredDrawState(netslideGame, s),
      { x: 0, y: 0 },
      CURSOR_RIGHT,
    );
    expect(
      netslideGame.interpretMove(
        s,
        ui,
        preferredDrawState(netslideGame, s),
        { x: 0, y: 0 },
        CURSOR_SELECT,
      ),
    ).toMatchObject({ type: "slide" });
  });

  it("a select with no cursor showing only reveals the cursor", () => {
    const ui = newUi(s);
    const move = netslideGame.interpretMove(
      s,
      ui,
      preferredDrawState(netslideGame, s),
      { x: 0, y: 0 },
      CURSOR_SELECT,
    );
    expect(ui.cursor.visible).toBe(true);
    expect(move).not.toMatchObject({ type: "slide" });
  });

  it("the ring cursor's position ↔ index mapping round-trips", () => {
    for (let pos = 0; pos < 2 * (s.w + s.h); pos++) {
      const { cx, cy } = pos2c(s.w, s.h, pos);
      expect(c2pos(s.w, s.h, cx, cy)).toBe(pos);
    }
  });
});

/* ----------------------------------------------------------------------
 * Moves + completion.
 */

describe("netslide play", () => {
  const fresh = () => newState(EASY_5x5, newDesc(EASY_5x5, randomNew("play")).desc);

  it("a slide is undone by the opposite slide", () => {
    const s = fresh();
    const slid = netslideGame.executeMove(s, {
      type: "slide",
      axis: "row",
      index: 0,
      dir: +1,
    });
    expect([...slid.tiles]).not.toEqual([...s.tiles]);

    const back = netslideGame.executeMove(slid, {
      type: "slide",
      axis: "row",
      index: 0,
      dir: -1,
    });
    expect([...back.tiles]).toEqual([...s.tiles]);
    expect(back.moveCount).toBe(2); // playing the reverse still costs a move
  });

  it("executeMove is pure — the source state is untouched", () => {
    const s = fresh();
    const before = [...s.tiles];
    netslideGame.executeMove(s, { type: "slide", axis: "col", index: 0, dir: +1 });
    expect([...s.tiles]).toEqual(before);
  });

  it("records the line that moved, for the animation", () => {
    const s = fresh();
    const row = netslideGame.executeMove(s, {
      type: "slide",
      axis: "row",
      index: 3,
      dir: -1,
    });
    expect(row).toMatchObject({ lastMoveRow: 3, lastMoveCol: -1, lastMoveDir: -1 });

    const col = netslideGame.executeMove(s, {
      type: "slide",
      axis: "col",
      index: 1,
      dir: +1,
    });
    expect(col).toMatchObject({ lastMoveRow: -1, lastMoveCol: 1, lastMoveDir: +1 });
  });

  it("completes exactly when every tile is powered", () => {
    const { desc, aux } = newDesc(EASY_5x5, randomNew("complete"));
    const s = newState(EASY_5x5, desc);
    expect(netslideGame.status(s)).toBe("ongoing");

    const solved = netslideGame.executeMove(s, {
      type: "solve",
      tiles: [...hexGrid(aux)],
    });
    expect(netslideGame.status(solved)).toBe("solved");
    expect(computeActive(solved, -1, -1).every((a) => a === ACTIVE)).toBe(true);
  });

  it("a line in motion is unpowered, so the highlight can't leap across it", () => {
    const { desc, aux } = newDesc(EASY_5x5, randomNew("moving"));
    const solved = { ...newState(EASY_5x5, desc), tiles: hexGrid(aux) };

    // On the finished board every tile is powered...
    expect(computeActive(solved, -1, -1).every((a) => a === ACTIVE)).toBe(true);
    // ...but with row 0 in flight, none of row 0 is.
    const moving = computeActive(solved, 0, -1);
    for (let x = 0; x < solved.w; x++) expect(moving[x]).toBe(0);
  });
});

/* ----------------------------------------------------------------------
 * Solve + save, through a real Midend (that is where the aux threading and the
 * save codec live — a direct call to `game.solve` would pass while the shipped
 * Solve was a no-op; docs/solver-and-generator.md § "Solve and the generator's aux").
 */

/** Drive a midend and keep its notifications, so the status bar is observable. */
function driven(id: string) {
  const h = driveMidend(netslideGame);
  const me = h.midend;
  expect(me.newGameFromId(id)).toBeNull();
  const statusBar = () => h.last("status-bar-change")?.statusBarText ?? "";
  return { me, statusBar };
}

describe("netslide solve and save", () => {
  it("solves a freshly generated game", () => {
    const { me, statusBar } = driven("5x5b1#solve-seed");
    expect(statusBar()).toContain("Active:");
    expect(me.solve()).toBeNull();
    // The engine says the solver finished it; the Solve move counts as a move.
    expect(statusBar()).toMatch(/^Auto-solved\. Moves: 1 Active: 25\/25$/);
  });

  it("solves a game built from a descriptive id, which carries no aux", () => {
    // Upstream gives up here: a `params:desc` id — what a shared link or a
    // bookmark hands you — has no `aux`, and Netslide has no solver. The finished
    // grid is recovered from the board itself instead (`reconstruct.ts`).
    const { desc } = newDesc(EASY_5x5, randomNew("no-aux"));
    const { me, statusBar } = driven(`5x5b1:${desc}`);
    expect(me.solve()).toBeNull();
    expect(statusBar()).toContain("Active: 25/25");
  });

  it("round-trips a game with progress through save/load", () => {
    const { me, statusBar } = driven("5x5b1#save-seed");
    me.playMoves([
      { type: "slide", axis: "row", index: 0, dir: +1 },
      { type: "slide", axis: "col", index: 4, dir: -1 },
    ]);
    const saved = me.saveGame();
    expect(statusBar()).toContain("Moves: 2");

    const me2 = new Midend(netslideGame);
    expect(me2.loadGame(saved)).toBeNull();

    // The restored board must *draw* identically, not merely report the same
    // move count. The playing midend still has the last slide's animation armed,
    // so run its clock out first — a freshly loaded game has nothing in flight.
    me.timer(10);

    const render = (m: typeof me) => {
      const rec = new RecordingDrawing(netslideGame.colors([1, 1, 1]));
      m.redraw(rec);
      return rec.ops;
    };
    expect(render(me2)).toEqual(render(me));
  });
});

/* ----------------------------------------------------------------------
 * Rendering (tier 2.5).
 */

describe("netslide rendering", () => {
  it("fills a slide arrow as a board of tiles fills its own, clear of the bevel's swap", () => {
    // The two derive the gray differently and meet where the board's tone is
    // the one a near-white page resolves to, which is every page the dark
    // scheme draws on: it generates from pure white.
    const white: [number, number, number] = [1, 1, 1];
    const tiles = resolvePalette({ colors: tilesColors }, white)[COL_ARROW];
    const own = resolvePalette(netslideGame, white)[COL_LOWLIGHT];
    expect(own.map((v) => Math.round(v * 255))).toEqual(
      tiles.map((v) => Math.round(v * 255)),
    );
    // Equal before the dark pass is equal after it only while neither slot is
    // half of a swap.
    expect(tilesScheme.darkSwaps?.flat()).not.toContain(COL_ARROW);
    expect(netslideGame.paletteScheme?.darkSwaps?.flat() ?? []).not.toContain(
      COL_LOWLIGHT,
    );
  });

  it("draws the opener: powered and unpowered wires, and the barriers", () => {
    const { recording } = renderScenario({
      game: netslideGame,
      id: "5x5b1#render-seed",
    });
    const { ops } = recording;

    // Wires are rects, as wide as the tile size makes them. The center tile is
    // powered by definition, so some wire is always drawn in the powered color —
    // and on a scrambled board, most are not.
    expect(ops.some((o) => o.op === "rect" && o.color === COL_POWERED)).toBe(true);
    expect(ops.some((o) => o.op === "rect" && o.color === COL_WIRE)).toBe(true);

    // A barrier-probability-1 non-wrapping board is walled all the way round.
    expect(ops.some((o) => o.op === "rect" && o.color === COL_BARRIER)).toBe(true);

    expect(ops).toMatchSnapshot();
  });

  it("draws the sliding row off-grid mid-animation, and settled once it lands", () => {
    const moves = [{ type: "slide", axis: "row", index: 0, dir: +1 } as const];
    const id = "5x5b1#anim-seed";

    // Without `settle` the capture is animation frame *zero* — which for a slide
    // is the maximum displacement, the pre-move grid still on screen. `settle`
    // runs the clock out to the landed frame.
    const mid = renderScenario({ game: netslideGame, id, moves });
    const settled = renderScenario({ game: netslideGame, id, moves, settle: true });

    // Every tile is blanked with a border-colored (ts+1)² rect before its wires
    // go on, so those rects' x-origins are exactly where the tiles are drawn.
    const ts = PREFERRED_TILE_SIZE;
    const isTileBlank = (o: DrawOp): o is Extract<DrawOp, { op: "rect" }> =>
      o.op === "rect" && o.color === COL_BORDER && o.w === ts + 1 && o.h === ts + 1;
    const tileOrigins = (r: typeof mid) =>
      new Set(r.recording.ops.filter(isTileBlank).map((o) => o.x));

    const b = Math.floor((3 * ts) / 4) + 1;
    // At rest, tiles sit only on the five grid columns.
    expect([...tileOrigins(settled)].sort((p, q) => p - q)).toEqual([
      b,
      b + ts,
      b + 2 * ts,
      b + 3 * ts,
      b + 4 * ts,
    ]);
    // Mid-slide, row 0 is displaced a whole tile to the right, so a tile is drawn
    // at a sixth origin — one tile past the grid's last column, where nothing is
    // ever drawn at rest. (It is the wrapping tile's twin that lands back at `b`.)
    expect(tileOrigins(mid).has(b + 5 * ts)).toBe(true);
    expect(tileOrigins(settled).has(b + 5 * ts)).toBe(false);
  });

  it("judges the board solved from its tiles", () => {
    const { desc, aux } = newDesc(EASY_5x5, randomNew("flash"));
    const s = newState(EASY_5x5, desc);
    expect(netslideGame.status(s)).toBe("ongoing");

    const won = { ...s, tiles: hexGrid(aux), moveCount: 9 };
    expect(netslideGame.status(won)).toBe("solved");
  });

  it("spreads the win flash from the source along the wires", () => {
    const { desc, aux } = newDesc(EASY_5x5, randomNew("flash-frame"));
    const won = { ...newState(EASY_5x5, desc), tiles: hexGrid(aux) };
    expect(netslideGame.status(won)).toBe("solved");
    const { w, h } = won;
    const b = border(PREFERRED_TILE_SIZE);

    const paint = (flash: Flash) => {
      const ds = netslideGame.newDrawState(won, PREFERRED_TILE_SIZE);
      const rec = new RecordingDrawing(netslideGame.colors([1, 1, 1]));
      netslideGame.redraw(rec, ds, {
        prev: null,
        state: won,
        dir: 1,
        ui: newUi(won),
        animTime: 0,
        flash,
      });
      return rec;
    };
    /** The tiles whose wires a frame draws in the flash color, by cell: each
     * arm and box sits inside its tile, so its middle names the tile. */
    const lit = (rec: RecordingDrawing): number[] => {
      const tileAt = (x: number, y: number) =>
        Math.floor((y - b) / PREFERRED_TILE_SIZE) * w +
        Math.floor((x - b) / PREFERRED_TILE_SIZE);
      const arms = opsOfKind(rec.ops, "rect").filter((o) => litSlot(o.color));
      // A tile's face is never lit: the tiles stay as they are.
      expect(
        arms.filter(
          (o) => o.w > PREFERRED_TILE_SIZE / 2 && o.h > PREFERRED_TILE_SIZE / 2,
        ),
      ).toEqual([]);
      const boxes = opsOfKind(rec.ops, "polygon").filter((o) => litSlot(o.fill));
      return [
        ...new Set([
          ...arms.map((o) => tileAt(o.x + o.w / 2, o.y + o.h / 2)),
          ...boxes.map((o) => {
            const xs = o.points.map(([x]) => x);
            const ys = o.points.map(([, y]) => y);
            return tileAt(
              (Math.min(...xs) + Math.max(...xs)) / 2,
              (Math.min(...ys) + Math.max(...ys)) / 2,
            );
          }),
        ]),
      ];
    };
    /** Whether a wire runs from tile `a` into a neighbor in `among`. */
    const wired = (a: number, among: ReadonlySet<number>): boolean =>
      DIRECTIONS.some((d) => {
        if (!(won.tiles[a] & d) || won.barriers[a] & d) return false;
        const o = offset(a % w, Math.floor(a / w), d, w, h);
        const next = o.y * w + o.x;
        return among.has(next) && (won.tiles[next] & opposite(d)) !== 0;
      });

    const source = won.cy * w + won.cx;
    // Each tile's distance from the source, a ring of wired tiles at a time.
    const distance = new Map([[source, 0]]);
    for (let d = 1; distance.size < w * h; d++) {
      const reached = new Set(distance.keys());
      const ring = [...won.tiles.keys()].filter(
        (i) => !reached.has(i) && wired(i, reached),
      );
      expect(ring.length).toBeGreaterThan(0);
      for (const i of ring) distance.set(i, d);
    }
    const run = winFlashRun(paint, lit, 120);
    expectWinFlashTravels(run, w * h, (i) => distance.get(i) ?? -1);
    expect(slotsSeen).toEqual(new Set([COL_FLASH, COL_FLASH_LEAD]));
    expect(run.frames[0]).toEqual([source]);
  });
});

/** The flash's slots the frames read so far were painted with: a lit element
 * is one painted in either, the highlight's body or its leading edge. */
const slotsSeen = new Set<number>();
function litSlot(color: number): boolean {
  if (color !== COL_FLASH && color !== COL_FLASH_LEAD) return false;
  slotsSeen.add(color);
  return true;
}
