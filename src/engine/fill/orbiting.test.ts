/**
 * Clues at centers (`at: center`), the middle of a square, an edge or a
 * corner, on the `orbiting` fixture: Galaxies' rules and the plainest of its
 * techniques. Written as upstream Galaxies' dot runs, a black dot's letter
 * its capital and nothing after the last dot; dealt one at the middle of
 * each region, white; drawn as a disc there, white or black, red where its
 * region breaks it. No wall runs between two squares under one dot: the
 * answer's domain fixes those edges open, drawn as none and never played. A
 * square's mark naming a dot (`play.links`) is an arrow in it aimed at the
 * dot, saved as the square's mark, red where Check & Save finds it wrong,
 * and read and asked for by the ladder and the hint. It is dragged from the
 * dot, the square opposite about it pointed along, and dragged on to move
 * it or off the board to take it away.
 */

import { describe, expect, it } from "vitest";
import * as orbiting from "../../generated/engine/testing/fixtures/orbiting/orbiting.compiled.ts";
import { game as galaxies } from "../../generated/games/galaxies/galaxies.game.ts";
import { DRAG_ADD, darkRegion } from "../color/palette.ts";
import { COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import {
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
  descBadCharacter,
  validateDesc,
} from "../contract/desc-error.ts";
import { type HintStep, UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_LEFT,
  CURSOR_SELECT,
  CURSOR_UP,
  cancelDrags,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { sweepPending } from "../input/target-verb.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { type GridSpace, opp } from "../solve/describe-runtime.ts";
import { seeded } from "../testing/dealt.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../testing/render-scenario.ts";
import { aimUi } from "./aim-drag.ts";
import { aimBranch } from "./aim-search.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import type { FillHint } from "./hint.ts";
import type { FillMove } from "./notes.ts";
import { searchAgainst, searchBoard, searchedPositions } from "./search.ts";
import { marksOf, solveBoard } from "./solving.ts";

const game = fillGame("orbiting", orbiting);
type Board = FillBoard;

const params = (w: number, h = w) => ({ w, h, diff: orbiting.TIER.easy });
const board = (w: number, h: number, desc: string): Board =>
  game.newState(params(w, h), desc);
const written = (b: Board): string =>
  encodeDesc(orbiting, orbiting.deal, spaceOf(orbiting, b), b.dealt as orbiting.Dealt);

/** The squares joined to square `c` across the edges `g` holds open. */
function regionOf(sp: GridSpace, g: ArrayLike<number>, c: number): number[] {
  const seen = new Set([c]);
  for (const x of seen)
    for (const e of sp.edges) {
      const [a, z] = [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]];
      if (g[e] !== 2 || (a !== x && z !== x)) continue;
      seen.add(a === x ? z : a);
    }
  return [...seen];
}

// A 4x4 board of four 2x2 regions: their dots at the corners 8, 12, 36 and 40
// of its 7x7 centers, the last black.
const FOUR = "idxD";

/** Galaxies' first step from a 7x7 board that `is` the one wanted, with the
 * moves before it: the fixture has no technique that sets an arrow, as the
 * squares under a dot are the dot's with none, and none that outlines a
 * line. */
function galaxiesStep(
  id: string,
  is: (step: { move: FillMove; explanation: string }) => boolean,
) {
  const moves: FillMove[] = [];
  for (;;) {
    const r = renderScenario({ game: galaxies, id, moves, showHint: true });
    if (r.hint === undefined) throw new Error("the hint ran out");
    if (is(r.hint)) return { r, step: r.hint, moves };
    moves.push(r.hint.move);
  }
}

/** The arrows a hint's move sets. */
const markOfMove = (m: FillMove) => ("mark" in m ? m.mark : undefined);

const AIMS = "7x7dn:cgqkdqdzcjdptkdb";

describe("a clue at a center in the desc", () => {
  it("reads a letter a dot, its case its color, and writes it back", () => {
    const b = board(4, 4, FOUR);
    expect(Array.from((b.dealt as orbiting.Dealt).dot.at)).toEqual([8, 12, 36, 40]);
    expect(Array.from((b.dealt as orbiting.Dealt).dot.v)).toEqual([1, 1, 1, 2]);
    expect(written(b)).toBe(FOUR);
  });

  it("is printed where it sits, a white dot an o and a black one an O", () => {
    // A white dot at the first square's middle and on the edge after the
    // second square, and a black one at the first square's corner.
    expect(game.textFormat?.(board(3, 3, "acC"))?.split("\n")).toEqual([
      "+---+---+---+",
      "| o x   o   |",
      "+ x O x +   +",
      "|   x       |",
      "+   +   +   +",
      "|           |",
      "+---+---+---+",
      "",
    ]);
  });

  it("gives the squares under a dot to the dot from the deal", () => {
    // A 3x3 board's middle square, under the one dot's middle; a dot on an
    // edge has the two squares it lies between, and no other.
    expect(marksOf(orbiting, board(3, 3, "m")).marks.markOf(4)).toBe(0);
    const edge = marksOf(orbiting, board(4, 3, "p")).marks;
    expect(Array.from({ length: 12 }, (_, c) => edge.markOf(c))).toEqual(
      Array.from({ length: 12 }, (_, c) => (c === 4 || c === 5 ? 0 : -1)),
    );
  });

  it("reads a z as 25 centers with no dot, whichever color follows", () => {
    // The last center of a 9x9 board's 17x17 is 288, eleven 25s and a 13.
    const z = `${"z".repeat(11)}N`;
    const b = board(9, 9, z);
    expect(Array.from((b.dealt as orbiting.Dealt).dot.at)).toEqual([288]);
    expect(Array.from((b.dealt as orbiting.Dealt).dot.v)).toEqual([2]);
    expect(written(b)).toBe(z);
  });

  it("refuses a run past the centers, a z ending it, a Z and a closing letter", () => {
    const p = params(4);
    expect(validateDesc(game, p, FOUR)).toBeNull();
    // 49 centers: a dot at 48 is the last, and at 49 past them.
    expect(validateDesc(game, p, "zx")).toBeNull();
    expect(validateDesc(game, p, "zy")).toBe(DESC_TOO_LONG);
    expect(validateDesc(game, p, "idxDz")).toBe(DESC_TOO_SHORT);
    expect(validateDesc(game, p, "iZ")).toBe(descBadCharacter("Z"));
    // The closed form's letter for the eight centers after the last dot.
    expect(validateDesc(game, p, "idxDi")).toBe(DESC_TOO_LONG);
  });
});

describe("a clue at a center dealt", () => {
  it("is one white dot at the center of each region, grown symmetric, and writes back", () => {
    let bent = 0;
    for (const seed of ["a", "b", "c", "d"]) {
      const p = params(5);
      const { desc } = game.newDesc(p, randomNew(seed));
      const b = game.newState(p, desc);
      const solved = solveBoard(orbiting, b, orbiting.TIER.easy);
      expect(solved.verdict).toBe("solved");
      const sp = spaceOf(orbiting, b);
      const g = solved.values;
      expect(orbiting.violations(g, sp, b.dealt as orbiting.Dealt)).toEqual([]);
      expect(Array.from((b.dealt as orbiting.Dealt).dot.v).every((v) => v === 1)).toBe(
        true,
      );
      // Each region holds one dot, at the middle of its box, on the half
      // grid where a square's middle is odd both ways.
      const across = 2 * sp.w - 1;
      const held = new Set<number>();
      for (const p of (b.dealt as orbiting.Dealt).dot.at) {
        const region = regionOf(sp, g, sp.centerCells[p][0]);
        for (const c of region) {
          expect(held.has(c), `square ${c} in two regions`).toBe(false);
          held.add(c);
        }
        const xs = region.map((c) => c % sp.w);
        const ys = region.map((c) => Math.floor(c / sp.w));
        expect((p % across) + 1).toBe(Math.min(...xs) + Math.max(...xs) + 1);
        expect(Math.floor(p / across) + 1).toBe(Math.min(...ys) + Math.max(...ys) + 1);
        const box =
          (Math.max(...xs) - Math.min(...xs) + 1) *
          (Math.max(...ys) - Math.min(...ys) + 1);
        if (box !== region.length) bent++;
      }
      expect(held.size).toBe(sp.cells.length);
      expect(written(b)).toBe(desc);
    }
    // Grown symmetric, not cut into rectangles: some region turns a corner.
    expect(bent).toBeGreaterThan(0);
  });
});

describe("a search on a board of arrows", () => {
  // A 5x5 board the ladder stops short of, which the search proves in 1,000
  // positions branching on edges alone (measured 2026-12-11).
  const STUCK = "denrnddp";

  it("assumes an arrow, its mirror with it, and proves one answer in 100", () => {
    const b = board(5, 5, STUCK);
    expect(solveBoard(orbiting, b, orbiting.TIER.easy).verdict).not.toBe("solved");
    expect(searchBoard(orbiting, b, 100).kind).toBe("one");
  });

  it("meets another answer before the one it is held against", () => {
    // Three dots on a 3x4 board, which two divisions of it both satisfy.
    const b = board(3, 4, "occ");
    const two = searchedPositions(orbiting, b, { budget: 2000 }, 2) ?? [];
    expect(two).toHaveLength(2);
    for (const answer of two)
      expect(searchAgainst(orbiting, b, answer).kind).toBe("several");
  });

  it("branches on an open square, one branch a dot it may be, with its mirror", () => {
    const b = board(5, 5, STUCK);
    const sp = spaceOf(orbiting, b);
    const { marks } = marksOf(orbiting, b);
    const branch = aimBranch(orbiting, b, sp, (m) => m.fork());
    const got = branch?.(marks) ?? [];
    expect(got.length).toBeGreaterThan(0);
    const markedIn = (m: CellMarks) =>
      sp.cells.filter((x) => m.markOf(x) >= 0 && marks.markOf(x) < 0);
    // The square assumed is in every branch, a different dot each.
    const shared = markedIn(got[0]).filter((x) => got.every((m) => m.markOf(x) >= 0));
    expect(shared.length).toBeGreaterThan(0);
    const dots = got.map((m) => m.markOf(shared[0]));
    expect(new Set(dots).size).toBe(got.length);
    for (const [i, m] of got.entries()) {
      const marked = markedIn(m);
      const o = opp(sp, shared[0], (b.dealt as orbiting.Dealt).dot.at[dots[i]]);
      expect(marked, `branch ${i}`).toEqual(
        [...new Set([shared[0], o])].sort((x, y) => x - y),
      );
      expect(m.markOf(o)).toBe(dots[i]);
    }
  });
});

describe("no wall between two squares under one dot", () => {
  /** The edges board `b` deals fixed. */
  const fixedEdges = (b: Board): number[] =>
    spaceOf(orbiting, b).edges.filter((e) => b.fixed[e] === 1);

  it("fixes open the edges a dot sits on or between: four at a corner, one on an edge, none in a square", () => {
    const b = board(4, 4, FOUR);
    const sp = spaceOf(orbiting, b);
    // Each corner dot's four squares and the four edges among them.
    const under = Array.from((b.dealt as orbiting.Dealt).dot.at).flatMap((p) => {
      const C = sp.centerCells[p];
      return sp.edges.filter(
        (e) => C.includes(sp.edgeEnds[2 * e]) && C.includes(sp.edgeEnds[2 * e + 1]),
      );
    });
    expect(under.length).toBe(16);
    expect(fixedEdges(b)).toEqual([...under].sort((x, y) => x - y));
    for (const e of under) expect(b.values[e]).toBe(2);
    const edged = board(4, 3, "p");
    expect(fixedEdges(edged)).toEqual([spaceOf(orbiting, edged).edgeOf(4, 5)]);
    expect(fixedEdges(board(3, 3, "m"))).toEqual([]);
  });

  it("finishes a dealt board with no technique for them", () => {
    for (const seed of ["e", "f"]) {
      const p = params(5);
      const b = seeded(game, p, seed).state;
      expect(fixedEdges(b).length).toBeGreaterThan(0);
      expect(solveBoard(orbiting, b, orbiting.TIER.easy).verdict).toBe("solved");
    }
  });

  it("takes no click on a fixed edge, and draws it as none", () => {
    const b = board(4, 3, "p");
    const ds = game.newDrawState(b, TS);
    const o = (game.computeSize(params(4, 3), TS).w - 4 * TS) / 2;
    const click = (x: number) => {
      const ui = game.newUi(b);
      const at = { x: o + x * TS, y: o + 1.5 * TS };
      const made: unknown[] = [];
      for (const button of [LEFT_BUTTON, LEFT_RELEASE])
        do {
          const got = game.interpretMove(b, ui, ds, at, button);
          if (got !== null && got !== UI_UPDATE) made.push(got);
        } while (sweepPending(ui));
      return made;
    };
    // The edge under the dot, between the middle row's first two squares,
    // and the one beside it.
    expect(click(1)).toEqual([]);
    expect(click(2)).toEqual([{ set: [spaceOf(orbiting, b).edgeOf(5, 6), 1] }]);
    const e = spaceOf(orbiting, b).edgeOf(4, 5);
    const fixed = b.fixed.slice();
    fixed[e] = 0;
    const values = b.values.slice();
    values[e] = 0;
    expect(draw(b)).toEqual(draw({ ...b, fixed, values }));
  });
});

const TS = 48;
const colors = game.colors(DEFAULT_BACKGROUND);
function draw(
  b: Board,
  mistakes?: ReturnType<NonNullable<NonNullable<typeof game.mistakes>["find"]>>,
): readonly DrawOp[] {
  const dr = new RecordingDrawing(colors);
  game.redraw(dr, game.newDrawState(b, TS), {
    state: b,
    prev: null,
    dir: 1,
    ui: game.newUi(b),
    animTime: 0,
    flash: NO_FLASH,
    ...(mistakes === undefined ? {} : { mistakes }),
  });
  return dr.ops;
}

describe("a clue at a center drawn", () => {
  const discs = (ops: readonly DrawOp[]) =>
    ops.flatMap((op) => (op.op === "circle" && op.r === TS / 4 ? [op] : []));

  it("draws a disc at each dot's corner, white or black, rimmed in ink", () => {
    const b = board(4, 4, FOUR);
    const o = (game.computeSize(params(4), TS).w - 4 * TS) / 2;
    const ds = discs(draw(b));
    expect(ds.map((d) => [d.cx - o, d.cy - o])).toEqual([
      [TS, TS],
      [3 * TS, TS],
      [TS, 3 * TS],
      [3 * TS, 3 * TS],
    ]);
    expect(ds.map((d) => colors[d.fill])).toEqual([
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
      [0, 0, 0],
    ]);
    expect(ds.every((d) => d.outline !== COL_ERROR)).toBe(true);
  });

  it("fills a finished region dark round a black dot, and only there", () => {
    const b = board(4, 4, FOUR);
    const { values } = solveBoard(orbiting, b, orbiting.TIER.easy);
    const o = (game.computeSize(params(4), TS).w - 4 * TS) / 2;
    const dark = JSON.stringify(darkRegion(DEFAULT_BACKGROUND));
    const squares = new Set(
      draw({ ...b, values }).flatMap((op) =>
        op.op === "rect" && JSON.stringify(colors[op.color]) === dark
          ? [`${Math.floor((op.x - o) / TS)},${Math.floor((op.y - o) / TS)}`]
          : [],
      ),
    );
    // The black dot is the last, at the corner of the bottom right four.
    expect([...squares].sort()).toEqual(["2,2", "2,3", "3,2", "3,3"]);
  });

  it("draws a dot at a square's middle and at an edge's", () => {
    // A 3x3 board's middle square, 12 of its 5x5 centers; a 4x3 board's
    // edge between its first two squares of the middle row, 15 of 7x5.
    const o3 = (game.computeSize(params(3), TS).w - 3 * TS) / 2;
    expect(discs(draw(board(3, 3, "m"))).map((d) => [d.cx - o3, d.cy - o3])).toEqual([
      [1.5 * TS, 1.5 * TS],
    ]);
    const o4 = (game.computeSize(params(4, 3), TS).w - 4 * TS) / 2;
    expect(discs(draw(board(4, 3, "p"))).map((d) => [d.cx - o4, d.cy - o4])).toEqual([
      [TS, 1.5 * TS],
    ]);
  });

  it("rims a dot red where the region walled round it is not turned about it", () => {
    // The dot between the first two squares of a 4x3 board's middle row,
    // walled into its first `cut` columns: two turn about it, three do not.
    const b = board(4, 3, "p");
    const sp = spaceOf(orbiting, b);
    const red = (cut: number) => {
      const values = b.values.slice();
      for (const e of sp.edges)
        if (
          sp.edgeEnds[2 * e] % 4 === cut - 1 &&
          sp.edgeEnds[2 * e + 1] === sp.edgeEnds[2 * e] + 1
        )
          values[e] = 1;
      return discs(draw({ ...b, values })).map((d) => d.outline === COL_ERROR);
    };
    expect(red(3)).toEqual([true]);
    expect(red(2)).toEqual([false]);
  });
});

describe("a square's arrow aimed at a dot", () => {
  const lines = (ops: readonly DrawOp[]) =>
    ops.flatMap((op) => (op.op === "line" ? [op] : []));
  /** Board `b` with square `c`'s arrow naming dot `q`. */
  const aimed = (b: Board, c: number, q: number): Board =>
    game.executeMove(b, { mark: [c, q] });

  it("is the square's mark, which a move past the squares may not set", () => {
    // 16 squares and 24 edges: a mark is a square's, whatever the values'
    // count.
    const b = board(4, 4, FOUR);
    expect(aimed(b, 15, 3).mark[15]).toBe(3);
    expect(() => aimed(b, 16, 3)).toThrow("no cell 16");
  });

  it("is drawn in its square aimed at the dot, and not where the dot is its middle", () => {
    // Square 0's dot is at its bottom right corner: a shaft and a head of
    // two lines, the tip right of and below the square's middle.
    const b = board(4, 4, FOUR);
    const o = (game.computeSize(params(4), TS).w - 4 * TS) / 2;
    expect(lines(draw(b))).toEqual([]);
    const arrow = lines(draw(aimed(b, 0, 0)));
    expect(arrow).toHaveLength(3);
    const [tip] = arrow;
    expect(tip.x1 - o).toBeGreaterThan(TS / 2);
    expect(tip.y1 - o).toBeGreaterThan(TS / 2);
    expect(tip.x1 - o).toBe(tip.y1 - o);
    expect(arrow.every((l) => l.x1 === tip.x1 && l.y1 === tip.y1)).toBe(true);
    expect(arrow.every((l) => l.color !== COL_ERROR)).toBe(true);
    // A 3x3 board's middle square holds its dot: nothing to aim at.
    const m = board(3, 3, "m");
    expect(lines(draw(aimed(m, 4, 0)))).toEqual([]);
  });

  it("is red where Check & Save finds it names another region's dot, and cleared there", () => {
    const b = aimed(aimed(board(4, 4, FOUR), 0, 0), 5, 1);
    const wrong = game.mistakes?.find?.(b) ?? [];
    expect(wrong).toEqual([{ cell: 5, kind: "mark" }]);
    const ops = lines(draw(b, wrong));
    expect(ops.filter((l) => l.color === COL_ERROR)).toHaveLength(3);
    expect(ops.filter((l) => l.color !== COL_ERROR)).toHaveLength(3);
    let cleared = b;
    for (const m of game.mistakes?.clear?.(b, wrong) ?? [])
      cleared = game.executeMove(cleared, m);
    expect(Array.from(cleared.mark)).toEqual(
      Array.from(b.mark).map((q, c) => (c === 5 ? -1 : q)),
    );
  });

  it("is asked for by the hint, a ring round each arrow with the arrow in it", () => {
    // No technique of the fixture sets an arrow, so Galaxies' does, a
    // pair of squares given to one dot.
    const { r, step } = galaxiesStep(AIMS, (s) => markOfMove(s.move) !== undefined);
    expect(step.move).toEqual({ mark: [6, 1, 3, 1] });
    const rings = r.recording.ops.flatMap((o) => (o.op === "ring" ? [o] : []));
    expect(rings).toHaveLength(2);
    // Each round one square of the seven across: none round two.
    for (const ring of rings)
      expect(Math.max(ring.w, ring.h)).toBeLessThanOrEqual(r.size.w / 7);
    expect(new Set(rings.map((g) => `${g.x},${g.y}`)).size).toBe(2);
    // Each ring holds its arrow, a shaft and two barbs.
    expect(lines(r.recording.ops).length).toBeGreaterThanOrEqual(6);
    // The outlined dot wears a halo, and no other does.
    const halos = r.recording.ops.filter(
      (op) => op.op === "circle" && op.fill === COL_HINT_OUTLINE,
    );
    expect(halos).toHaveLength(1);
  });

  it("draws an outlined line in the outline's color, where it lies", () => {
    // No technique of the fixture outlines a line, so Galaxies' does: a step
    // on this board mirrors a line through a dot.
    const { r } = galaxiesStep("7x7dn:mkibeyrzadbdkzb", (step) =>
      /like the outlined one\.$/.test(step.explanation),
    );
    const sides = (r.hint?.words?.refs ?? []).filter((ref) => ref.kind.name === "side");
    const [side, ...more] = sides.flatMap((ref) => ref.elements) as Point[];
    expect(more).toEqual([]);
    // On the half grid, so an edge across the board has an odd x.
    const ts = Math.floor(r.size.w / 7);
    const o = (r.size.w - 7 * ts) / 2;
    const [x, y] = [o + (side.x / 2) * ts - 1, o + (side.y / 2) * ts - 1];
    const inOutline = r.recording.ops.filter(
      (op) =>
        op.op === "rect" &&
        op.color === COL_HINT_OUTLINE &&
        op.x <= x &&
        x < op.x + op.w &&
        op.y <= y &&
        y < op.y + op.h,
    );
    expect(inOutline.length).toBeGreaterThan(0);
  });

  it("is read by the ladder: squares side by side pointing at different dots are walled apart", () => {
    // Squares 1 and 2, under different dots, with no wall between them yet.
    const b = aimed(aimed(board(4, 4, FOUR), 1, 0), 2, 1);
    const e = spaceOf(orbiting, b).edgeOf(1, 2);
    const got = game.hint.plan(b, undefined, game.newUi(b));
    if (!got.ok) throw new Error("no plan");
    const walls = got.steps.find((s) => "set" in s.move && s.move.set?.[0] === e);
    expect(walls?.explanation).toBe(
      "This edge runs between squares pointing at two different dots, so it must be a wall.",
    );
  });
});

describe("an arrow dragged from a dot", () => {
  /** Board `b`'s pixel `(x, y)` tiles in from its top left. */
  const px = (b: Board, x: number, y: number) => {
    const o = (game.computeSize(params(b.w, b.h), TS).w - b.w * TS) / 2;
    return { x: o + x * TS, y: o + y * TS };
  };
  /** What a drag from tile point `from` to `to` on `b` makes, its release
   * the button's, and the `Ui` it leaves. */
  function dragged(
    b: Board,
    from: readonly [number, number],
    to: readonly [number, number],
    buttons = [LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE],
  ) {
    const ds = game.newDrawState(b, TS);
    const ui = game.newUi(b);
    const [press, drag, release] = buttons;
    game.interpretMove(b, ui, ds, px(b, ...from), press);
    const shown = game.interpretMove(b, ui, ds, px(b, ...to), drag);
    const made = game.interpretMove(b, ui, ds, px(b, ...to), release);
    return { shown, made, ui };
  }
  const aimed = (b: Board, mark: number[]): Board => game.executeMove(b, { mark });
  const lines = (ops: readonly DrawOp[]) => ops.filter((op) => op.op === "line");
  /** The drag's color: the board's own slot of the authored drag blue. */
  const DRAG = colors.findIndex((c, i) => i > 0 && c === DRAG_ADD);
  /** Board `b` drawn fresh with `ui`. */
  function drawnWith(b: Board, ui: ReturnType<typeof game.newUi>): readonly DrawOp[] {
    const dr = new RecordingDrawing(colors);
    game.redraw(dr, game.newDrawState(b, TS), {
      state: b,
      prev: null,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    return dr.ops;
  }
  // A 4x4 board's two dots, in the middles of squares 5 and 10. A board of
  // one dot is a finished region whole, which takes no arrow.
  const TWO = board(4, 4, "qp");

  it("points the square and the one opposite about the dot at it, with either button", () => {
    expect(dragged(TWO, [1.5, 1.5], [1.5, 0.5]).made).toEqual({ mark: [1, 0, 9, 0] });
    const right = [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE];
    expect(dragged(TWO, [1.5, 1.5], [0.5, 1.5], right).made).toEqual({
      mark: [4, 0, 6, 0],
    });
    // A dot at a corner, pressed within half a square of it.
    const four = board(4, 4, FOUR);
    expect(dragged(four, [1.3, 0.8], [1.5, 0.5]).made).toEqual({ mark: [1, 0, 4, 0] });
  });

  it("is drawn while under way as its release would leave the board, in the drag's color", () => {
    const ds = game.newDrawState(TWO, TS);
    const ui = game.newUi(TWO);
    game.interpretMove(TWO, ui, ds, px(TWO, 1.5, 1.5), LEFT_BUTTON);
    game.interpretMove(TWO, ui, ds, px(TWO, 1.5, 0.5), LEFT_DRAG);
    const shown = lines(drawnWith(TWO, ui));
    const placed = lines(draw(aimed(TWO, [1, 0, 9, 0])));
    const at = (l: DrawOp[]) =>
      l.map((op) => JSON.stringify({ ...op, color: 0, rgb: "" }));
    expect(at(shown)).toEqual(at(placed));
    expect(shown).toHaveLength(6);
    expect(new Set(shown.map((op) => op.color))).toEqual(new Set([DRAG]));
    expect(placed.every((op) => op.color !== DRAG)).toBe(true);
  });

  it("makes no arrow where it or its mirror would be off the board or round another dot", () => {
    // The dot between the first two squares of a 4x3 board's middle row: the
    // last square of that row turns off the board.
    const edged = board(4, 3, "p");
    expect(dragged(edged, [1, 1.5], [3.5, 1.5]).made).toBe(UI_UPDATE);
    // From the dot in square 5's middle to square 10, the other dot's,
    // whose mirror, square 0, is free.
    expect(dragged(board(4, 4, "qp"), [1.5, 1.5], [2.5, 2.5]).made).toBe(UI_UPDATE);
    // Nor in the dot's own middle square, which has nothing to point at.
    expect(dragged(TWO, [1.5, 1.5], [1.6, 1.4]).made).toBe(UI_UPDATE);
    // Nor in a region already finished: a 3x3 board's one dot's.
    expect(dragged(board(3, 3, "m"), [1.5, 1.5], [0.5, 0.5]).made).toBe(UI_UPDATE);
    // Nor in a square the dot's region cannot reach for the dots between:
    // the dot in square 7's middle of a 5x3 board, walled in by the dots on
    // the edges below squares 1 and 3, to square 0, whose mirror 14 is free.
    expect(dragged(board(5, 3, "ldg"), [2.5, 1.5], [0.5, 0.5]).made).toBe(UI_UPDATE);
  });

  it("takes a square's old partner's arrow away with the square's", () => {
    // Dots in the middles of squares 5 and 10 of a 4x4 board: square 9
    // points at the first with square 1, then is dragged to the second,
    // which brings square 11 along.
    const two = aimed(TWO, [1, 0, 9, 0]);
    expect(dragged(two, [2.5, 2.5], [1.5, 2.5]).made).toEqual({
      mark: [1, -1, 9, 1, 11, 1],
    });
  });

  it("moves an arrow dragged from its square, and takes it away dragged off the board", () => {
    const b = aimed(TWO, [1, 0, 9, 0]);
    expect(dragged(b, [1.5, 0.5], [0.5, 1.5]).made).toEqual({
      mark: [1, -1, 4, 0, 6, 0, 9, -1],
    });
    expect(dragged(b, [1.5, 0.5], [1.5, -0.5]).made).toEqual({ mark: [1, -1, 9, -1] });
    // Back on its own square, it stays.
    expect(dragged(b, [1.5, 0.5], [1.4, 0.6]).made).toBe(UI_UPDATE);
  });

  it("leaves a click on a dot or an arrow, and a drag from a line, the edges'", () => {
    const b = aimed(TWO, [0, 0, 10, 0]);
    const sp = spaceOf(orbiting, b);
    // A click in the arrow's square, nearer its right side: that edge.
    expect(dragged(b, [0.7, 0.5], [0.7, 0.5]).made).toEqual({
      set: [sp.edgeOf(0, 1), 1],
    });
    // A press on the line just inside the arrow's square, dragged down along
    // it, walls it.
    const ds = game.newDrawState(b, TS);
    const ui = game.newUi(b);
    const made: unknown[] = [];
    for (const [at, button] of [
      [px(b, 0.95, 0.5), LEFT_BUTTON],
      [px(b, 0.95, 1.5), LEFT_DRAG],
      [px(b, 0.95, 1.5), LEFT_RELEASE],
    ] as const) {
      const got = game.interpretMove(b, ui, ds, at, button);
      if (got !== null && got !== UI_UPDATE) made.push(got);
    }
    expect(made[0]).toEqual({ set: [sp.edgeOf(0, 1), 1] });
    expect(aimUi.of(ui).drag).toBeNull();
  });

  it("is ended by a board change where a key began it, as a pointer's is", () => {
    const ds = game.newDrawState(TWO, TS);
    const ui = game.newUi(TWO);
    ui.cursor.visible = true;
    game.interpretMove(TWO, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT);
    expect(aimUi.of(ui).drag?.live).toBe(true);
    // What the midend does when Undo or a move replaces the board.
    expect(cancelDrags(ui)).toBe(1);
    expect(aimUi.of(ui).drag?.live).toBe(false);
    // Enter now begins another, and does not finish the old one.
    const old = aimUi.of(ui).drag;
    expect(game.interpretMove(TWO, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT)).toBe(
      UI_UPDATE,
    );
    expect(aimUi.of(ui).drag).not.toBe(old);
    expect(aimUi.of(ui).drag?.live).toBe(true);
  });

  it("is the hint's gesture, one drag a pair of squares opposite about the dot", () => {
    const { step, moves } = galaxiesStep(AIMS, (s) => markOfMove(s.move) !== undefined);
    const [id, desc] = AIMS.split(":");
    const b = moves.reduce(
      (at, m) => galaxies.executeMove(at, m),
      galaxies.newState(galaxies.decodeParams(id), desc),
    );
    const ds = galaxies.newDrawState(b, TS);
    const ui = galaxies.newUi(b);
    expect(markOfMove(step.move)).toHaveLength(4);
    const actions =
      galaxies.hint.play.gesture?.(
        b,
        ui,
        ds,
        step.move,
        step as HintStep<FillMove, FillHint>,
      ) ?? [];
    expect(actions).toHaveLength(1);
    let after = b;
    for (const a of actions) {
      if (a.kind !== "drag") throw new Error(a.kind);
      const fresh = galaxies.newUi(after);
      galaxies.interpretMove(after, fresh, ds, a.from, LEFT_BUTTON);
      galaxies.interpretMove(after, fresh, ds, a.to, LEFT_DRAG);
      const made = galaxies.interpretMove(after, fresh, ds, a.to, LEFT_RELEASE);
      if (made === null || made === UI_UPDATE) throw new Error("no move");
      after = galaxies.executeMove(after, made);
    }
    expect(Array.from(after.mark)).toEqual(
      Array.from(galaxies.executeMove(b, step.move).mark),
    );
  });

  it("is told of in the Controls paragraph", () => {
    expect(galaxies.targetVerbs?.drags).toBe(
      "Drag from a dot to a square to point the square's arrow at the dot, and " +
        "the square opposite it about the dot points there too. Drag an arrow to " +
        "another square to move it, or off the board to take it away. Drag from " +
        "a square with no arrow toward a dot to point it there; the dots it may " +
        "point at are ringed. With the cursor on a dot or a square's middle, " +
        "Enter or Space begins the same, the arrows move its free end, the key " +
        "again makes it, and Escape drops it.",
    );
  });

  /** Square 6, between the two dots, may point at either. */
  const reverse = (ui = game.newUi(TWO)) => {
    const ds = game.newDrawState(TWO, TS);
    game.interpretMove(TWO, ui, ds, px(TWO, 2.5, 1.5), LEFT_BUTTON);
    return { ui, ds };
  };

  it("points a square dragged from toward a dot at the nearest it may", () => {
    expect(dragged(TWO, [2.5, 1.5], [1.7, 1.5]).made).toEqual({ mark: [4, 0, 6, 0] });
    expect(dragged(TWO, [2.5, 1.5], [2.5, 2.3]).made).toEqual({ mark: [6, 1, 14, 1] });
    // Square 1 may point at the first dot only: its mirror about the second
    // is off the board.
    expect(dragged(TWO, [1.5, 0.5], [2.5, 2.4]).made).toBe(UI_UPDATE);
    // Further than a square from any dot, it picks none.
    expect(dragged(TWO, [0.5, 3.5], [0.6, 3.2]).made).toBe(UI_UPDATE);
  });

  it("rings the dots a square dragged from may point at, the picked one thicker, as the player chooses", () => {
    const { ui, ds } = reverse();
    game.interpretMove(TWO, ui, ds, px(TWO, 1.7, 1.5), LEFT_DRAG);
    const ringed = (u: typeof ui) =>
      drawnWith(TWO, u).flatMap((op) =>
        op.op === "circle" && op.outline === DRAG ? [op.cx] : [],
      );
    const o = px(TWO, 0, 0).x;
    // Three circles round the first dot, one round the second.
    expect(ringed(ui).map((x) => (x - o) / TS)).toEqual([1.5, 1.5, 1.5, 2.5]);
    aimUi.of(ui).rings = false;
    expect(ringed(ui)).toEqual([]);
    const pref = game.prefs?.find((p) => p.kw === "orbiting-rings");
    expect(pref?.get(game.newUi(TWO))).toBe(true);
  });

  it("is begun, steered, made and dropped by the keyboard", () => {
    const ds = game.newDrawState(TWO, TS);
    const key = (ui: ReturnType<typeof game.newUi>, ...buttons: number[]) =>
      buttons.map((b) => game.interpretMove(TWO, ui, ds, { x: 0, y: 0 }, b)).at(-1);
    // From the first dot, at half-grid (3, 3), up to square 1's middle.
    const ui = game.newUi(TWO);
    ui.cursor = { x: 3, y: 3, visible: true };
    expect(key(ui, CURSOR_SELECT, CURSOR_UP, CURSOR_UP, CURSOR_SELECT)).toEqual({
      mark: [1, 0, 9, 0],
    });
    // From square 6, at (5, 3), the reverse drag: left to the first dot.
    const back = game.newUi(TWO);
    back.cursor = { x: 5, y: 3, visible: true };
    expect(key(back, CURSOR_SELECT, CURSOR_LEFT, CURSOR_LEFT, CURSOR_SELECT)).toEqual({
      mark: [4, 0, 6, 0],
    });
    // Escape drops it.
    const dropped = game.newUi(TWO);
    dropped.cursor = { x: 3, y: 3, visible: true };
    key(dropped, CURSOR_SELECT, CURSOR_UP, CURSOR_UP);
    expect(key(dropped, ESCAPE)).toBe(UI_UPDATE);
    expect(aimUi.of(dropped).drag).toBeNull();
  });
});
