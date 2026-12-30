/**
 * A board on a tiling (`space.tiling` by a setting) on the `tessellating`
 * fixture: the grid type as a setting, the game ID's `<grid>_<clues>`, the
 * board read on the grid's own space, the deal on a patch, the answer check,
 * Solve and the mistake check over its edges, the drawing and text copy, the
 * notes, and the hint walked through its own gestures.
 */

import { describe, expect, it } from "vitest";
import * as tessellating from "../../generated/engine/testing/fixtures/tessellating/tessellating.compiled.ts";
import { gridNew, gridNewDesc } from "../board/grid/index.ts";
import { loadVerdict } from "../contract/desc-error.ts";
import { type HintStep, UI_UPDATE } from "../contract/game.ts";
import { presetMenu } from "../game-id/param-label.ts";
import { generateLoop } from "../generate/loopgen.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_SHFT,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { clueList, tilingSpace } from "../solve/describe-runtime.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { bindingDefects } from "../testing/hint-binding.ts";
import { type DrawOp, opsOfKind } from "../testing/recording-drawing.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { clearMistakes, findMistakes, solve, status } from "./answer.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { applyEdit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { marksOf, solveBoard } from "./solving.ts";
import { tilingType, writeTiling } from "./tessellation.ts";
import { tilingPoint } from "./tiling/geometry.ts";
import {
  ALIKE,
  AT_LEAST_ONE,
  AT_MOST_ONE,
  cornerArc,
  cornerAt,
  EXACTLY_ONE,
  OPPOSED,
  pairKey,
  tilingNoteSlot,
} from "./tiling/notes.ts";
import { tilingUi } from "./tiling/ui.ts";

const game = fillGame("tessellating", tessellating);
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

type Board = FillBoard;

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
    expect([...(board.dealt as tessellating.Dealt).number.v]).toEqual(counts);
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
    const shown = (board.dealt as tessellating.Dealt).number.v.length;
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

  it("names the tiling on the menu, with the rarer boards under More...", () => {
    const menu = presetMenu(game).submenu ?? [];
    expect(menu[0]?.title).toBe("4x4 Squares Easy");
    expect(menu.at(-1)?.title).toBe("More...");
    expect(menu.at(-1)?.submenu?.map((m) => m.title)).toEqual(["5x5 Honeycomb Normal"]);
  });

  it("bounds a tiling's width apart from its height, and names it in a refusal", () => {
    const refusal = (params: string) =>
      game.validateParams?.(game.decodeParams(params), true);
    expect(refusal("3x5t1de")).toBe("Honeycomb: width must be at least 4.");
    expect(refusal("5x3t1de")).toBeNull();
    expect(refusal("3x3t2dn")).toBe("No 3x3 Penrose (rhombs) puzzle is Normal.");
  });

  // A patch of three faces round a point holds a handful of loops: its clues
  // are hidden at the asked tier, which pins the board a seed deals.
  it("deals a small patch hidden from at the tier asked for", () => {
    const p = game.decodeParams("4x3t2dh");
    expect(game.newDesc(p, randomNew("x4x3t2dh")).desc).toMatchInlineSnapshot(
      `"50DDYYCCXY_22a"`,
    );
  });

  // Most draws on this patch stop short with every clue, and are not counted
  // against it: counted, the deal runs out of patches.
  it("deals a patch whose boards are few among its draws", () => {
    const p = game.decodeParams("5x3t2dn");
    const { desc } = game.newDesc(p, randomNew("x5x3t2dn"));
    expect(loadVerdict(game, p, desc)).toBeNull();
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
    expect(opsOfKind(ops, "text").length).toBe(
      (board.dealt as tessellating.Dealt).number.v.length,
    );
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
    for (const k of (board.dealt as tessellating.Dealt).number.v)
      expect(lines.join("")).toContain(String(k));
    expect(game.textFormat?.(solvable("5x5t2").board)).toBeNull();
  });

  it("counts the numbers not yet met in the status bar", () => {
    const { board, answer } = solvable("4x4t0");
    const ui = game.newUi(board);
    const clues = (board.dealt as tessellating.Dealt).number.v.length;
    expect(statusAt(game, board, ui)).toBe(`Clues left: ${clues}`);
    expect(statusAt(game, draw(board, answer), ui)).toBe("");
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

  it("shows its cursor at an arrow with no edge to walk", () => {
    const { board, ui, press } = at();
    // The cursor starts at the top-left dot, where nothing goes further up.
    expect(press(board, CURSOR_UP)).toBe(UI_UPDATE);
    expect(ui.cursor.visible).toBe(true);
    expect(press(board, CURSOR_UP)).toBeNull();
  });

  it("walks the dots, marking the edge behind, and aims without walking", () => {
    const { board, ui, g, press, thenBoard } = at();
    expect(press(board, CURSOR_RIGHT)).toBe(UI_UPDATE);
    const { dotCursor } = tilingUi.of(ui);
    const walked = dotCursor.edge;
    expect(walked).toBeGreaterThanOrEqual(0);
    expect(thenBoard(board, CURSOR_SELECT).values[walked]).toBe(1);
    expect(thenBoard(board, CURSOR_SELECT2).values[walked]).toBe(2);
    const { dot } = dotCursor;
    press(board, CURSOR_RIGHT | MOD_SHFT);
    expect(tilingUi.of(ui).dotCursor.dot).toBe(dot);
    expect(g.dots[dot].edges.map((e) => e.index)).toContain(
      tilingUi.of(ui).dotCursor.edge,
    );
  });

  it("rules out what a drawn line settles by counting, unless told not to", () => {
    const { board, ui, g, point, thenBoard } = at();
    // A dot with three edges: two lines at it settle the third.
    const dot = g.dots.find((d) => d.edges.length === 3)?.index ?? -1;
    const [a, b, c] = g.dots[dot].edges.map((e) => e.index);
    tilingUi.of(ui).autoRuleOut = false;
    const bare = thenBoard(
      thenBoard(board, LEFT_BUTTON, point(a)),
      LEFT_BUTTON,
      point(b),
    );
    expect(bare.values[c]).toBe(0);
    tilingUi.of(ui).autoRuleOut = true;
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
    tilingUi.of(ui).autoFollow = 1;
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
    expect(tilingUi.of(ui).hoverEdge).toBe(a);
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
    tilingUi.of(ui).autoFollow = 2;
    // The board the midend's presses leave, followed here.
    let state = shown;
    let pressed = 0;
    for (let i = 0; i < 100 && midend.hint() === null; i++) {
      const move = midend.activeHintStep()?.move;
      if (move === undefined || "type" in move) break;
      // A note is taken by its gesture, in the tests of hints below.
      if (move.set === undefined) {
        state = game.executeMove(state, move);
        expect(midend.executeHint()).toBeNull();
        midend.timer(10);
        continue;
      }
      const asked = move.set;
      // The step shrinks as it is taken, so its first edge is the next one.
      const [e, v] = asked;
      const at = game.targetVerbs?.geometry.pointAt(shown, ds, e, ui);
      if (at === undefined) throw new Error("no point");
      const button = v === 1 ? LEFT_BUTTON : RIGHT_BUTTON;
      const made = game.interpretMove(state, ui, ds, at, button);
      if (made === null || made === UI_UPDATE) throw new Error("no move");
      state = game.executeMove(state, made);
      midend.processInput(at.x, at.y, button);
      pressed++;
      // A step with some of it left is still shown; the aids may finish one.
      if (asked.some((x, k) => k % 2 === 0 && state.values[x] !== asked[k + 1]))
        expect(midend.activeHintStep(), `step ${i} dropped`).not.toBeNull();
      midend.timer(10);
    }
    expect(pressed).toBeGreaterThan(0);
    expect(last("game-state-change")?.status).toBe("solved");
  });
});

describe("a board on a tiling, hinted", () => {
  /** Walk a board's hints to the end through their gestures, each step's frame
   * bound to its words. */
  function walk(params: string, noting = false) {
    const p = game.decodeParams(`${params}dh`);
    const { desc } = game.newDesc(p, randomNew(`hinted${params}`));
    const { midend, last } = driveMidend(game);
    expect(midend.newGameFromId(`${params}dh:${desc}`)).toBeNull();
    midend.size(game.computeSize(p, 32));
    if (noting) midend.processInput(0, 0, PENCIL_MODE_BUTTON);
    let state = game.newState(p, desc);
    const ui = game.newUi(state);
    const steps: HintStep<Move>[] = [];
    const defects: string[] = [];
    while (steps.length < 400 && midend.hint() === null) {
      const step = midend.activeHintStep() as HintStep<Move>;
      steps.push(step);
      defects.push(...bindingDefects(game as never, state, ui, step));
      state = game.executeMove(state, step.move);
      expect(midend.executeHint(), step.rung).toBeNull();
      midend.timer(60);
    }
    expect(defects.slice(0, 3)).toEqual([]);
    expect(last("game-state-change")?.status).toBe("solved");
    return { steps, state, midend };
  }
  type Move = Parameters<typeof game.executeMove>[1];

  it("walks each tiling to its answer, placing the notes its steps cite", () => {
    const steps = TILINGS.flatMap((t) => walk(t).steps);
    const moves = steps.map((s) => s.move as { corner?: unknown; pair?: unknown });
    expect(moves.some((m) => m.corner !== undefined)).toBe(true);
    expect(moves.some((m) => m.pair !== undefined)).toBe(true);
    // A note a step places, a later step outlines.
    for (const kind of ["corner", "pair"])
      expect(
        steps.some((s) =>
          s.words?.refs.some((r) => r.role === "outline" && r.kind.name === kind),
        ),
        kind,
      ).toBe(true);
  });

  // The count a clue's sentence quotes, the notes each step leads to and the
  // order they come in are the walk's own, so one board's plan is kept whole.
  it("says one board's plan as it did", () => {
    const { steps } = walk("4x4t0");
    expect(
      steps.map((s) => `${s.continuesPrevious ? "+ " : ""}${s.explanation}`),
    ).toMatchSnapshot();
  });

  // The walk stops once its loop closes, so most of these crosses no firing
  // makes: the closed loop is what decides them.
  it.each(TILINGS)("holds every cross of %s one line short", (t) => {
    const { board, answer } = solvable(t);
    for (const miss of answer.flatMap((v, e) => (v === 1 ? [e] : [])).slice(0, 4)) {
      const before = draw(
        board,
        answer.map((v, e) => (v === 1 && e !== miss ? 1 : 0)),
      );
      answer.forEach((v, e) => {
        if (v !== 2) return;
        const after = game.executeMove(before, { set: [e, 2] });
        const verdict = game.hint?.judgeMove?.(before, after);
        expect(verdict?.followed, `edge ${e} without ${miss}`).toBe(true);
      });
    }
  });

  it("counts a clue's corners as its sentences quote them", () => {
    const quoted = TILINGS.flatMap((t) =>
      walk(t)
        .steps.filter((s) => ["cornerFromClue", "clueBound"].includes(s.rung))
        .map((s) => s.explanation),
    );
    expect(quoted).toMatchSnapshot();
  });

  it("rings what is left of a step half taken", () => {
    const { board } = solvable("4x4t0");
    const plan = game.hint?.plan(board);
    if (!plan?.ok) throw new Error("no plan");
    const set = (s: HintStep<Move>) => (s.move as { set?: number[] }).set ?? [];
    const at = plan.steps.findIndex((s) => set(s).length > 2);
    let state = board;
    for (const s of plan.steps.slice(0, at)) state = game.executeMove(state, s.move);
    const [e, v] = set(plan.steps[at]);
    const after = game.executeMove(state, { set: [e, v] });
    const left = game.hint?.refreshStep?.(plan.steps[at], after);
    if (!left) throw new Error("the step is gone");
    const rung = left.words?.refs.flatMap((r) => (r.role === "ring" ? r.elements : []));
    expect(rung).toHaveLength(set(left).length / 2);
    expect(set(left).length).toBe(set(plan.steps[at]).length - 2);
  });

  it("plays a step from notes mode as from outside it", () => {
    const { steps } = walk("4x4t0", true);
    expect(steps.length).toBeGreaterThan(0);
  });

  it("keeps a note step while the note is turned round to it", () => {
    const p = game.decodeParams("4x4t0dh");
    const { desc } = game.newDesc(p, randomNew("hinted4x4t0"));
    let state = game.newState(p, desc);
    const plan = game.hint?.plan(state);
    if (!plan?.ok) throw new Error("no plan");
    const at = plan.steps.findIndex((s) => "corner" in s.move);
    for (const s of plan.steps.slice(0, at)) state = game.executeMove(state, s.move);
    const step = plan.steps[at];
    const [angle, mask] = (step.move as { corner: number[] }).corner;
    const keeps = (m: number) =>
      game.hint?.keepTrack({ corner: [angle, m] }, step, state);
    expect(keeps(mask)).toBe("completed");
    const other = [AT_LEAST_ONE, AT_MOST_ONE, EXACTLY_ONE].find((m) => m !== mask);
    expect(keeps(other as number)).toBe("onTrack");
    const next = (angle + 1) % (tilingNoteSlot.of(state).corners?.length ?? 1);
    expect(game.hint?.keepTrack({ corner: [next, mask] }, step, state)).toBe("off");
  });

  it("says of a right move it never showed that it follows", () => {
    const { board, answer } = solvable("4x4t0");
    const plan = game.hint?.plan(board);
    if (!plan?.ok) throw new Error("no plan");
    const asked = (plan.steps[0].move as { set: number[] }).set;
    // An edge the first step does not ask for.
    const e = answer.findIndex((_, i) => !asked.includes(i));
    const after = game.executeMove(board, { set: [e, answer[e]] });
    expect(game.hint?.judgeMove?.(board, after)?.followed).toBeDefined();
  });
});

describe("the notes of a board on a tiling", () => {
  const TS = 32;
  /** The tier whose ladder reads every note. */
  const TOP = 3;
  /** A 4x4 square board with no numbers, so nothing is decided but what a
   * note or a line says. */
  function bare() {
    const { p } = dealt("4x4t0", "notes");
    const sp = tilingSpace(gridNew(tilingType(tessellating.deal, p), 4, 4, null));
    const desc = encodeDesc(tessellating, tessellating.deal, sp, {
      number: clueList(
        [...sp.faces],
        sp.faces.map(() => -1),
        sp.faces.length,
      ),
    });
    const board = game.newState(p, desc);
    // A corner of four edges at its dot, so no dot's count settles it.
    const angle = sp.angles.find((a) => sp.cellEdges[sp.angleCell[a]].length === 4);
    if (angle === undefined) throw new Error("no inner dot");
    return { board, sp, angle, edges: sp.angleEdges[angle] };
  }

  it("reads a corner note as the counts it leaves, and nothing where none", () => {
    const { board, angle, edges } = bare();
    const [a, b] = edges;
    const empty = draw(board, Object.assign([], { [a]: 2 }));
    // With no note, one empty edge says nothing of the other.
    expect(solveBoard(tessellating, empty, TOP).values[b]).toBe(0);
    const noted = game.executeMove(empty, { corner: [angle, AT_LEAST_ONE] });
    expect(solveBoard(tessellating, noted, TOP).values[b]).toBe(1);
  });

  it("reads a pair note as the relation it names", () => {
    const { board, edges } = bare();
    const [a, b] = edges;
    const lined = draw(board, Object.assign([], { [a]: 1 }));
    const key = pairKey(board.values.length, a, b);
    for (const [relation, other] of [
      [ALIKE, 1],
      [OPPOSED, 2],
    ]) {
      const noted = game.executeMove(lined, { pair: [key, relation] });
      expect(solveBoard(tessellating, noted, TOP).values[b]).toBe(other);
    }
    expect(marksOf(tessellating, board).marks.pairs.related(a)).toEqual([a]);
  });

  it.each(TILINGS)("finds every corner of %s by a point just inside it", (params) => {
    const { board } = solvable(params);
    const g = board.tiling as NonNullable<Board["tiling"]>;
    const sp = spaceOf(tessellating, board);
    for (const a of sp.angles) {
      if (sp.angleCell[a] < 0) continue;
      const { dot, from, sweep } = cornerArc(g, sp, a);
      const r = 0.05 * g.tileSize;
      const x = dot.x + r * Math.cos(from + sweep / 2);
      const y = dot.y + r * Math.sin(from + sweep / 2);
      expect(cornerAt(g, sp, x, y)).toBe(a);
    }
  });

  /** A board in notes mode, and the hands on it. */
  function noting() {
    const { board, sp, angle, edges } = bare();
    const g = board.tiling as NonNullable<Board["tiling"]>;
    const ui = game.newUi(board);
    const ds = game.newDrawState(board, TS);
    game.interpretMove(board, ui, ds, { x: 0, y: 0 }, PENCIL_MODE_BUTTON);
    const press = (b: Board, button: number, p = { x: 0, y: 0 }): Board => {
      const m = game.interpretMove(b, ui, ds, p, button);
      return m === null || m === UI_UPDATE ? b : game.executeMove(b, m);
    };
    const inside = () => {
      const { dot, from, sweep } = cornerArc(g, sp, angle);
      return tilingPoint(
        g,
        TS,
        dot.x + 0.3 * g.tileSize * Math.cos(from + sweep / 2),
        dot.y + 0.3 * g.tileSize * Math.sin(from + sweep / 2),
      );
    };
    const middle = (e: number) =>
      game.targetVerbs?.geometry.pointAt(board, ds, e, ui) ?? { x: -1, y: -1 };
    return { board, sp, g, ui, ds, angle, edges, press, inside, middle };
  }
  const tap = (
    h: ReturnType<typeof noting>,
    b: Board,
    down: number,
    up: number,
    at: { x: number; y: number },
  ): Board => h.press(h.press(b, down, at), up, at);

  it("takes a corner round its notes by either button", () => {
    const h = noting();
    const at = h.inside();
    let b = h.board;
    for (const want of [AT_LEAST_ONE, AT_MOST_ONE, EXACTLY_ONE, 0]) {
      b = tap(h, b, LEFT_BUTTON, LEFT_RELEASE, at);
      expect(tilingNoteSlot.of(b).corners?.[h.angle]).toBe(want);
    }
    b = tap(h, b, RIGHT_BUTTON, RIGHT_RELEASE, at);
    expect(tilingNoteSlot.of(b).corners?.[h.angle]).toBe(EXACTLY_ONE);
    // No line was drawn by any of it.
    expect([...b.values].every((v) => v === 0)).toBe(true);
  });

  it("notes a pair by a drag from one edge to the other", () => {
    const h = noting();
    const [a, c] = h.edges;
    const key = pairKey(h.board.values.length, a, c);
    const dragged = (b: Board, down: number, drag: number, up: number): Board => {
      const started = h.press(b, down, h.middle(a));
      const far = { x: h.middle(c).x + 20, y: h.middle(c).y };
      // Out past half a square and back onto the edge: a drag, not a tap.
      h.press(started, drag, far);
      return h.press(started, up, h.middle(c));
    };
    const alike = dragged(h.board, LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE);
    expect(tilingNoteSlot.of(alike).pairs?.get(key)).toBe(ALIKE);
    const opposed = dragged(alike, LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE);
    expect(tilingNoteSlot.of(opposed).pairs?.get(key)).toBe(OPPOSED);
    const off = dragged(opposed, RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE);
    expect(tilingNoteSlot.of(off).pairs?.get(key)).toBe(ALIKE);
  });

  it("notes from the keyboard: the corner by Enter, a pinned pair by Space", () => {
    const h = noting();
    let b = h.press(h.board, CURSOR_RIGHT);
    const first = tilingUi.of(h.ui).dotCursor.edge;
    b = h.press(b, CURSOR_SELECT);
    const corner = [...(tilingNoteSlot.of(b).corners ?? [])].findIndex((m) => m !== 0);
    expect(corner).toBeGreaterThanOrEqual(0);
    expect(h.sp.angleEdges[corner]).toContain(first);
    b = h.press(b, 8 /* Backspace */);
    expect(tilingNoteSlot.of(b).corners?.[corner]).toBe(0);
    b = h.press(b, CURSOR_SELECT2);
    expect(h.ui.pin).toBe(first);
    h.press(b, CURSOR_DOWN);
    const second = tilingUi.of(h.ui).dotCursor.edge;
    b = h.press(b, CURSOR_SELECT2);
    expect(
      tilingNoteSlot.of(b).pairs?.get(pairKey(b.values.length, first, second)),
    ).toBe(ALIKE);
    expect(h.ui.pin).toBeNull();
  });

  it("leaves lines alone in notes mode, and draws them again out of it", () => {
    const h = noting();
    const noted = tap(h, h.board, LEFT_BUTTON, LEFT_RELEASE, h.middle(h.edges[0]));
    expect(noted.values[h.edges[0]]).toBe(0);
    h.press(h.board, PENCIL_MODE_BUTTON);
    const drawn = h.press(h.board, LEFT_BUTTON, h.middle(h.edges[0]));
    expect(drawn.values[h.edges[0]]).toBe(1);
  });

  it("flags a note the answer breaks, clears it, and Solve takes all off", () => {
    const { board, answer } = solvable("4x4t0");
    const sp = spaceOf(tessellating, board);
    const lines = (a: number) => sp.angleEdges[a].filter((e) => answer[e] === 1).length;
    const corners = sp.angles.filter((a) => sp.angleCell[a] >= 0);
    const wrong = corners.find((a) => lines(a) === 0) as number;
    const right = corners.find((a) => lines(a) === 1) as number;
    const [a, c] = [answer.indexOf(1), answer.indexOf(2)];
    const n = answer.length;
    const noted = game.executeMove(board, {
      corner: [wrong, AT_LEAST_ONE, right, EXACTLY_ONE],
      pair: [
        pairKey(n, a, c),
        ALIKE,
        pairKey(n, a, a + 1),
        answer[a + 1] === 1 ? ALIKE : OPPOSED,
      ],
    });
    const mistakes = findMistakes(tessellating, noted);
    expect(mistakes).toEqual([
      { cell: wrong, kind: "corner" },
      { cell: pairKey(n, a, c), kind: "pair" },
    ]);
    let cleared = noted;
    for (const m of clearMistakes(tessellating, noted, mistakes))
      cleared = game.executeMove(cleared, m);
    expect(tilingNoteSlot.of(cleared).corners?.[wrong]).toBe(0);
    expect(tilingNoteSlot.of(cleared).corners?.[right]).toBe(EXACTLY_ONE);
    expect(tilingNoteSlot.of(cleared).pairs?.size).toBe(1);
    const solved = solve(tessellating, board, noted, undefined);
    if (!solved.ok) throw new Error(solved.error);
    const done = game.executeMove(noted, solved.move);
    expect([...(tilingNoteSlot.of(done).corners ?? [])].every((m) => m === 0)).toBe(
      true,
    );
    expect(tilingNoteSlot.of(done).pairs?.size).toBe(0);
  });

  it("refuses a note no press makes", () => {
    const { board } = bare();
    for (const move of [
      { corner: [0, 0b100] },
      { pair: [pairKey(board.values.length, 0, 1), 3] },
      { pair: [1 * board.values.length, ALIKE] },
    ])
      expect(() => game.executeMove(board, move)).toThrow();
  });

  it("draws a corner's band, a pair's sign and the notes-mode pencil", () => {
    const { desc } = solvable("4x4t0");
    const shown = (moves: unknown[]) =>
      renderScenario({ game, id: `4x4t0:${desc}`, moves: moves as never }).recording
        .ops;
    const plain = shown([]);
    const noted = shown([
      { corner: [1, EXACTLY_ONE], pair: [pairKey(24, 0, 9), OPPOSED] },
    ]);
    // A filled band and its second arc, a connector and its two ends, a sign.
    expect(opsOfKind(noted, "polygon").length).toBe(
      opsOfKind(plain, "polygon").length + 1,
    );
    expect(opsOfKind(noted, "circle").length).toBe(
      opsOfKind(plain, "circle").length + 2,
    );
    expect(opsOfKind(noted, "line").length).toBeGreaterThan(
      opsOfKind(plain, "line").length + 1,
    );
    expect(opsOfKind(noted, "text").map((t) => t.text)).toContain("≠");
  });
});
