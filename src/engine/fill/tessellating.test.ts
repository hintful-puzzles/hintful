/**
 * A board on a tiling (`space.tiling` by a setting) on the `tessellating`
 * fixture: the grid type as a setting, the game ID's `<grid>_<clues>`, the
 * board read on the grid's own space, the deal on a patch, the answer check,
 * Solve and the mistake check over its edges, and the drawing and text copy.
 */

import { describe, expect, it } from "vitest";
import * as tessellating from "../../generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts";
import { gridNew, gridNewDesc } from "../board/grid/index.ts";
import { loadVerdict } from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import { generateLoop } from "../generate/loopgen.ts";
import {
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_SHFT,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { clueList, tilingSpace } from "../solve/describe-runtime.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { type DrawOp, opsOfKind } from "../testing/recording-drawing.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { findMistakes, solve, status } from "./answer.ts";
import { type FillBoard, solveBoard, spaceOf } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { applyEdit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { tilingType, writeTiling } from "./tessellation.ts";

const game = fillGame<tessellating.Dealt>("tessellating", tessellating);
const reading = { blank: 2 } as Parameters<typeof status>[1];

/** A loop grown on the tiling the params `params` name, every face's count
 * its clue, and the game ID they make. */
function dealt(params: string, seed: string) {
  const p = game.decodeParams(params);
  const type = tilingType(tessellating.deal, p);
  const rs = randomNew(`${params}${seed}`);
  const gridDesc = gridNewDesc(type, p.w, p.h, rs);
  const grid = gridNew(type, p.w, p.h, gridDesc);
  const inside = new Int8Array(grid.numFaces);
  generateLoop(grid, inside, rs);
  const color = (f: { index: number } | null) => (f === null ? 2 : inside[f.index]);
  const answer = grid.edges.map((e) => (color(e.face1) === color(e.face2) ? 2 : 1));
  const counts = grid.faces.map(
    (f) => f.edges.filter((e) => e !== null && answer[e.index] === 1).length,
  );
  const sp = tilingSpace(grid);
  const clues = encodeDesc(tessellating, tessellating.deal, sp, {
    number: clueList([...sp.faces], counts, sp.faces.length),
  });
  return { p, gridDesc, grid, answer, counts, desc: writeTiling(gridDesc, clues) };
}

type Board = FillBoard<tessellating.Dealt>;

/** `board` with each edge `values` names drawn or crossed. */
const draw = (board: Board, values: readonly number[]): Board =>
  applyEdit(tessellating, board, {
    set: values.flatMap((v, e) => (v === 0 ? [] : [e, v])),
  });

/** A board of each tiling whose counts the ladder finishes. */
function solvable(params: string) {
  for (let i = 0; i < 50; i++) {
    const deal = dealt(params, `seed${i}`);
    const board = game.newState(deal.p, deal.desc);
    if (solveBoard(tessellating, board, 0).verdict === "solved")
      return { ...deal, board };
  }
  throw new Error(`no board of ${params} the ladder finishes`);
}

const TILINGS = ["4x4t0", "4x4t1", "5x5t2"];

describe("a fill board on a tiling", () => {
  it.each(TILINGS)("reads %s's grid and clues back from its ID", (params) => {
    const { p, gridDesc, grid, counts, desc } = dealt(params, "read");
    const board = game.newState(p, desc);
    expect(game.encodeParams(p, true)).toContain(params);
    expect(board.tiling?.numFaces).toBe(grid.numFaces);
    expect(board.values.length).toBe(grid.numEdges);
    expect(spaceOf(tessellating, board).cells.length).toBe(grid.numDots);
    expect([...board.dealt.number.v]).toEqual(counts);
    // Only an aperiodic patch has a description of its own to carry.
    expect(desc.includes("_")).toBe(gridDesc !== null);
    // A second load is the same board on the same grid.
    expect(game.newState(p, desc).tiling).toBe(board.tiling);
  });

  it.each(TILINGS)("deals %s a board its ID loads, clues hidden", (params) => {
    const p = game.decodeParams(`${params}de`);
    const deal = () => game.newDesc(p, randomNew(`deal${params}`));
    const { desc, aux } = deal();
    expect(loadVerdict(game, p, desc)).toBeNull();
    const board = game.newState(p, desc);
    // Only some faces keep their number.
    const shown = board.dealt.number.v.length;
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(board.tiling?.numFaces ?? 0);
    // The deal's answer is the board's, one loop its numbers allow.
    const solved = game.solve?.(board, board, aux);
    if (!solved?.ok) throw new Error("no answer");
    expect(status(tessellating, reading, game.executeMove(board, solved.move))).toBe(
      "solved",
    );
    expect(deal().desc).toBe(desc);
  });

  it("refuses an ID short a face, or with a grid its tiling cannot have", () => {
    const square = dealt("4x4t0", "refuse");
    expect(loadVerdict(game, square.p, square.desc.slice(0, -1))).not.toBeNull();
    expect(loadVerdict(game, square.p, `01_${square.desc}`)).not.toBeNull();
    // An ID that loads must be one deduction solves, so take a board that is.
    const penrose = solvable("5x5t2");
    const clues = penrose.desc.slice(penrose.desc.indexOf("_") + 1);
    expect(loadVerdict(game, penrose.p, clues)).not.toBeNull();
    expect(loadVerdict(game, penrose.p, penrose.desc)).toBeNull();
  });

  it.each(TILINGS)("is solved by %s's loop, its other edges left open", (params) => {
    const { p, desc, answer } = dealt(params, "answer");
    const board = game.newState(p, desc);
    const loop = answer.map((v) => (v === 1 ? 1 : 0));
    expect(status(tessellating, reading, draw(board, loop))).toBe("solved");
    const short = [...loop];
    short[loop.indexOf(1)] = 0;
    expect(status(tessellating, reading, draw(board, short))).toBe("ongoing");
  });

  it.each(TILINGS)("solves %s and judges an edge against the answer", (params) => {
    const { board, answer } = solvable(params);
    const solved = solve(tessellating, board, board, undefined);
    if (!solved.ok) throw new Error(solved.error);
    const finished = game.executeMove(board, solved.move);
    expect(status(tessellating, reading, finished)).toBe("solved");
    expect([...finished.values].map((v) => (v === 1 ? 1 : 2))).toEqual(answer);

    const off = answer.indexOf(2);
    const on = answer.indexOf(1);
    const wrong = draw(
      board,
      answer.map((_, e) => (e === off ? 1 : e === on ? 1 : 0)),
    );
    expect(findMistakes(tessellating, wrong)).toEqual([{ cell: off, kind: "value" }]);
  });
});

describe("a board on a tiling, drawn", () => {
  /** A square board with an edge ruled out, and its ops under `prefs`. */
  function shown(values: (answer: number[]) => number[], prefs = {}) {
    const { board, desc, answer } = solvable("4x4t0");
    const moves = [{ set: values(answer).flatMap((v, e) => (v === 0 ? [] : [e, v])) }];
    const { recording, size } = renderScenario({
      game,
      id: `4x4t0:${desc}`,
      moves,
      preferences: prefs,
      showMistakes: true,
    });
    return { board, answer, ops: recording.ops, size };
  }
  /** The colors of the edges drawn, each edge one line. */
  const strokes = (ops: readonly DrawOp[]): string[] =>
    opsOfKind(ops, "line").map((l) => l.rgb);
  const distinct = (ops: readonly DrawOp[]) => new Set(strokes(ops)).size;

  it("draws a line, a ruled-out edge and an open one apart", () => {
    const { board, ops } = shown((a) => a.map((v, e) => (e % 3 === 0 ? 0 : v)));
    const edges = board.tiling?.numEdges ?? 0;
    expect(strokes(ops).length).toBe(edges);
    expect(opsOfKind(ops, "circle").length).toBe(board.tiling?.numDots);
    expect(opsOfKind(ops, "text").length).toBe(board.dealt.number.v.length);
    expect(distinct(ops)).toBeGreaterThanOrEqual(3);
  });

  it("leaves the ruled-out edges out where the player hides them", () => {
    const all = shown((a) => a);
    const hidden = shown((a) => a, { "draw-faint-lines": false });
    expect(strokes(hidden.ops).length).toBe(all.answer.filter((v) => v === 1).length);
    expect(strokes(all.ops).length).toBe(all.answer.length);
  });

  it("crosses a wrong ruled-out edge, hidden or not", () => {
    const off = shown(
      (a) => a.map((v, e) => (e === a.indexOf(1) ? 2 : v === 1 ? 0 : v)),
      { "draw-faint-lines": false },
    );
    // The two strokes of the cross over the one edge the loop needs.
    const red = strokes(off.ops).filter((c) => c !== strokes(off.ops)[0]);
    expect(red.length).toBe(2);
  });

  it("fills the canvas the params size, on a trimmed patch too", () => {
    const { desc } = solvable("5x5t2");
    const { recording, size } = renderScenario({ game, id: `5x5t2:${desc}` });
    expect(opsOfKind(recording.ops, "rect")[0]).toMatchObject({
      x: 0,
      y: 0,
      w: size.w,
      h: size.h,
    });
  });

  it("prints a square tiling as a boxed grid, and no other tiling", () => {
    const { board, answer } = solvable("4x4t0");
    const lines = game.textFormat?.(draw(board, answer))?.split("\n") ?? [];
    expect(lines).toHaveLength(10);
    expect(lines.join("")).toContain("---");
    for (const k of board.dealt.number.v) expect(lines.join("")).toContain(String(k));
    expect(game.textFormat?.(solvable("5x5t2").board)).toBeNull();
  });

  it("counts the numbers not yet met in the status bar", () => {
    const { board, answer } = solvable("4x4t0");
    const ui = game.newUi(board);
    const clues = board.dealt.number.v.length;
    expect(game.statusbarText?.(board, ui)).toBe(`Clues left: ${clues}`);
    expect(game.statusbarText?.(draw(board, answer), ui)).toBe("");
  });
});

describe("a board on a tiling, played", () => {
  const TS = 32;
  /** A 4x4 square board with its Ui and the hands a player has on it. */
  function at(params = "4x4t0") {
    const made = dealt(params, "play");
    const board = game.newState(made.p, made.desc);
    const ui = game.newUi(board);
    const ds = game.newDrawState(board, TS);
    const g = board.tiling as NonNullable<Board["tiling"]>;
    const point = (e: number) =>
      game.targetVerbs?.geometry.pointAt(board, ds, e, ui) ?? { x: -1, y: -1 };
    const press = (b: Board, button: number, p = { x: 0, y: 0 }) =>
      game.interpretMove(b, ui, ds, p, button);
    const thenBoard = (b: Board, button: number, p = { x: 0, y: 0 }): Board => {
      const m = press(b, button, p);
      if (m === null || m === UI_UPDATE) throw new Error(`no move: ${String(m)}`);
      return game.executeMove(b, m);
    };
    /** The edges round dot `d`. */
    const round = (d: number) => g.dots[d].edges.map((e) => e.index);
    return { board, ui, ds, g, point, press, thenBoard, round };
  }
  /** A board's values at `edges`. */
  const held = (b: Board, edges: readonly number[]) => edges.map((e) => b.values[e]);
  /** The two edges of a corner of the square grid, which has no other. */
  const corner = (g: NonNullable<Board["tiling"]>) =>
    g.dots.find((d) => d.edges.length === 2)?.edges.map((e) => e.index) ?? [];

  it("draws with the left button, crosses with the right, and takes both off", () => {
    const { board, point, thenBoard } = at();
    const p = point(5);
    const line = thenBoard(board, LEFT_BUTTON, p);
    expect(line.values[5]).toBe(1);
    expect(thenBoard(line, LEFT_BUTTON, p).values[5]).toBe(0);
    expect(thenBoard(board, RIGHT_BUTTON, p).values[5]).toBe(2);
  });

  it("paints along the edges a drag passes over", () => {
    const { board, g, point, thenBoard, press } = at();
    const [a, b] = corner(g);
    const first = thenBoard(board, LEFT_BUTTON, point(a));
    const moved = press(first, LEFT_DRAG, point(b));
    expect(moved).not.toBeNull();
    press(first, LEFT_RELEASE, point(b));
    if (moved === null || moved === UI_UPDATE) throw new Error("no sweep");
    expect(game.executeMove(first, moved).values[b]).toBe(1);
  });

  it("walks the dots, marking the edge behind, and aims without walking", () => {
    const { board, ui, g, press, thenBoard } = at();
    expect(press(board, CURSOR_RIGHT)).toBe(UI_UPDATE);
    const walked = ui.dotCursor?.edge ?? -1;
    expect(walked).toBeGreaterThanOrEqual(0);
    expect(thenBoard(board, CURSOR_SELECT).values[walked]).toBe(1);
    expect(thenBoard(board, CURSOR_SELECT2).values[walked]).toBe(2);
    const dot = ui.dotCursor?.dot ?? -1;
    press(board, CURSOR_RIGHT | MOD_SHFT);
    expect(ui.dotCursor?.dot).toBe(dot);
    expect(g.dots[dot].edges.map((e) => e.index)).toContain(ui.dotCursor?.edge);
  });

  it("rules out what a drawn line settles by counting, unless told not to", () => {
    const { board, ui, g, point, thenBoard } = at();
    // A dot with three edges: two lines at it settle the third.
    const dot = g.dots.find((d) => d.edges.length === 3)?.index ?? -1;
    const [a, b, c] = g.dots[dot].edges.map((e) => e.index);
    ui.autoRuleOut = false;
    const bare = thenBoard(
      thenBoard(board, LEFT_BUTTON, point(a)),
      LEFT_BUTTON,
      point(b),
    );
    expect(bare.values[c]).toBe(0);
    ui.autoRuleOut = true;
    const ruled = thenBoard(
      thenBoard(board, LEFT_BUTTON, point(a)),
      LEFT_BUTTON,
      point(b),
    );
    expect(ruled.values[c]).toBe(2);
  });

  it("follows a line round a corner where the preference says to", () => {
    const { board, ui, g, point, thenBoard } = at();
    const [a, b] = corner(g);
    expect(thenBoard(board, LEFT_BUTTON, point(a)).values[b]).toBe(0);
    ui.autoFollow = 1;
    expect(held(thenBoard(board, LEFT_BUTTON, point(a)), [a, b])).toEqual([1, 1]);
  });

  it("lights the run of lines under the pointer", () => {
    const { board, ui, ds, g, point } = at();
    const [a, b] = corner(g);
    const drawn = draw(
      board,
      g.edges.map((_, e) => (e === a || e === b ? 1 : 0)),
    );
    // An edge with no line on it has no run.
    expect(game.hover?.(board, ui, ds, point(a))).toBeNull();
    expect(game.hover?.(drawn, ui, ds, point(a))).toBe(UI_UPDATE);
    expect(ui.hoverEdge).toBe(a);
    expect(game.hover?.(drawn, ui, ds, point(a))).toBeNull();
    expect(game.hover?.(drawn, ui, ds, null)).toBe(UI_UPDATE);
  });

  it.each(TILINGS)("keeps a hint taken by hand on %s with the aids on", (params) => {
    const { p, desc } = solvable(params);
    const { midend, last } = driveMidend(game);
    expect(midend.newGameFromId(`${params}:${desc}`)).toBeNull();
    midend.setPreferences({ "auto-follow": 2 });
    midend.size(game.computeSize(p, TS));
    const shown = game.newState(p, desc);
    const ui = game.newUi(shown);
    const ds = game.newDrawState(shown, TS);
    let pressed = 0;
    for (let i = 0; i < 100 && midend.hint() === null; i++) {
      const move = midend.activeHintStep()?.move;
      if (move === undefined || !("set" in move)) break;
      const asked = move.set ?? [];
      // The step shrinks as it is taken, so its first edge is the next one.
      const [e, v] = asked;
      const at = game.targetVerbs?.geometry.pointAt(shown, ds, e, ui);
      if (at === undefined) throw new Error("no point");
      const button = v === 1 ? LEFT_BUTTON : RIGHT_BUTTON;
      midend.processInput(at.x, at.y, button);
      pressed++;
      if (asked.length > 2)
        expect(midend.activeHintStep(), `step ${i} dropped`).not.toBeNull();
      midend.timer(10);
    }
    expect(pressed).toBeGreaterThan(0);
    expect(last("game-state-change")?.status).toBe("solved");
  });
});
