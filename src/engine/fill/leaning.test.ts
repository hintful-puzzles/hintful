/**
 * Clues at points (`at: point`), the rim's among them, and lines from corner
 * to corner (`paint: falling` and `rising`), on the `leaning` fixture:
 * Slant's rules and the plainest of its techniques. Written as upstream
 * Slant's run letters and digits over the points, each drawn on a disc where
 * its grid lines cross, red where its number breaks and in the hint's color
 * where a step reads it, and printed in its point's place in the board's
 * text. The player may swap the two buttons, and have each line joined to
 * the edge drawn faded.
 */

import { describe, expect, it } from "vitest";
import * as leaning from "../../generated/engine/testing/fixtures/leaning/leaning.compiled.ts";
import { highlightWash } from "../color/palette.ts";
import { COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import {
  DESC_OUT_OF_RANGE,
  DESC_TOO_SHORT,
  validateDesc,
} from "../contract/desc-error.ts";
import { stepMarks } from "../contract/hint-words.ts";
import {
  CURSOR_DOWN,
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { path } from "../solve/describe-runtime.ts";
import { TIERS } from "../solve/ladder-runtime.ts";
import { ladderWalk } from "../solve/ladder-walk.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import type { FillMistake } from "./answer.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { applyEdit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { premiseOf } from "./hint/described-hint.ts";
import { SIDE } from "./marks.ts";
import { marksOf, solveBoard } from "./solving.ts";
import { ASKED_TIE, tieSlot } from "./ties/state.ts";

const game = fillGame("leaning", leaning);
type Board = FillBoard;

const params = (w: number, h = w) => ({ w, h, diff: leaning.TIER.easy });
const board = (w: number, h: number, desc: string): Board =>
  game.newState(params(w, h), desc);
const written = (b: Board): string =>
  encodeDesc(leaning, leaning.deal, spaceOf(leaning, b), b.dealt as leaning.Dealt);

// A 2x2 board: a 1 at the top left point and a 2 at the middle one.
const TWO = "1c2d";

const TS = 48;
const colors = game.colors(DEFAULT_BACKGROUND);
function draw(b: Board, hint?: ReturnType<typeof stepOf>): readonly DrawOp[] {
  const dr = new RecordingDrawing(colors);
  game.redraw(dr, game.newDrawState(b, TS), {
    state: b,
    prev: null,
    dir: 1,
    ui: game.newUi(b),
    animTime: 0,
    flash: NO_FLASH,
    ...(hint === undefined ? {} : { hint }),
  });
  return dr.ops;
}

function stepOf(b: Board) {
  const plan = game.hint.plan(b);
  if (plan.ok !== true) throw new Error("no hint");
  return plan.steps[0];
}

/** The discs of a frame, each by the point it sits on and its rim. */
const discs = (ops: readonly DrawOp[], o: number) =>
  ops.flatMap((op) =>
    op.op === "circle" && op.r === TS / 3
      ? [{ x: (op.cx - o) / TS, y: (op.cy - o) / TS, rim: op.outline }]
      : [],
  );

const originOf = (w: number) => (game.computeSize(params(w), TS).w - w * TS) / 2;

describe("a clue at a point in the desc", () => {
  it("reads a digit a point and letters between, over the rim, and writes it back", () => {
    const b = board(2, 2, TWO);
    expect(Array.from((b.dealt as leaning.Dealt).n.at)).toEqual([0, 4]);
    expect(Array.from((b.dealt as leaning.Dealt).n.v)).toEqual([1, 2]);
    expect(written(b)).toBe(TWO);
  });

  it("refuses a number more than the squares at its point, and a short desc", () => {
    // Two lines at a corner of the board, where one square is.
    expect(validateDesc(game, params(2), "2c2d")).toBe(DESC_OUT_OF_RANGE);
    expect(validateDesc(game, params(2), "1c2c")).toBe(DESC_TOO_SHORT);
  });
});

describe("a clue at a point drawn", () => {
  it("draws a disc where each number's grid lines cross, wholly on the canvas", () => {
    const b = board(2, 2, TWO);
    const o = originOf(2);
    expect(o).toBeGreaterThan(TS / 3);
    expect(discs(draw(b), o).map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [1, 1],
    ]);
  });

  it("reddens a number too many lines meet", () => {
    // Two lines meet the corner point of the top left square alone when its
    // diagonal and its neighbors' do: the middle point's 2, over-full.
    const b = board(2, 2, "1c2d");
    const values = Int16Array.from([1, 2, 2, 1]);
    const over = { ...b, values };
    const rims = discs(draw(over), originOf(2)).map((d) => d.rim);
    expect(rims[1]).toBe(COL_ERROR);
  });

  it("draws a lone digit at half a tile", () => {
    const sizes = draw(board(2, 2, TWO)).flatMap((op) =>
      op.op === "text" ? [op.size] : [],
    );
    expect(sizes).toEqual([TS / 2, TS / 2]);
  });

  it("colors the number a hint reads", () => {
    const b = board(2, 2, TWO);
    const step = stepOf(b);
    const rims = discs(draw(b, step), originOf(2)).map((d) => d.rim);
    expect(rims.filter((r) => r === COL_HINT_OUTLINE)).toHaveLength(1);
  });

  it("prints each number in its point's place", () => {
    const lines = String(game.textFormat?.(board(2, 2, TWO))).split("\n");
    expect(lines[0]).toMatch(/^1-/);
    expect(lines[2]).toMatch(/^\+---2/);
  });
});

describe("a line from corner to corner", () => {
  it("goes round falling, rising and empty on a click", () => {
    const b = board(2, 2, TWO);
    const ds = game.newDrawState(b, TS);
    const o = originOf(2);
    const at = { x: o + TS / 2, y: o + TS / 2 };
    let state = b;
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      const ui = game.newUi(state);
      for (const button of [LEFT_BUTTON, LEFT_RELEASE]) {
        const move = game.interpretMove(state, ui, ds, at, button);
        if (move !== null && typeof move === "object" && "set" in move)
          state = game.executeMove(state, move);
      }
      seen.push(state.values[0]);
    }
    expect(seen).toEqual([1, 2, 0]);
  });

  it("is placed by its own key", () => {
    const b = board(2, 2, TWO);
    const ui = game.newUi(b);
    const ds = game.newDrawState(b, TS);
    ui.cursor.visible = true;
    const press = (key: string) =>
      game.interpretMove(b, ui, ds, { x: 0, y: 0 }, key.charCodeAt(0));
    expect(press("\\")).toEqual({ set: [0, 1] });
    expect(press("/")).toEqual({ set: [0, 2] });
  });

  it("is the other button's where the player swaps them", () => {
    const b = board(2, 2, TWO);
    const ds = game.newDrawState(b, TS);
    const o = originOf(2);
    const at = { x: o + TS / 2, y: o + TS / 2 };
    const pref = game.prefs?.find((p) => p.kw === "left-button");
    if (pref?.type !== "choices") throw new Error("no buttons preference");
    const press = (button: number, v: number) => {
      const ui = game.newUi(b);
      pref.set(ui, v);
      game.interpretMove(b, ui, ds, at, button);
      return game.interpretMove(b, ui, ds, at, button + 6);
    };
    expect(press(LEFT_BUTTON, 0)).toEqual({ set: [0, 1] });
    expect(press(LEFT_BUTTON, 1)).toEqual({ set: [0, 2] });
    expect(press(RIGHT_BUTTON, 1)).toEqual({ set: [0, 1] });
  });

  it("fades the lines joined to the edge, where the player asks", () => {
    // A 4x4 board: a line from the rim, and one inside that meets none.
    const b = board(4, 4, "y");
    const values = new Int16Array(16);
    values[0] = 1;
    values[6] = 1;
    const lines = (faded: boolean) => {
      const ui = game.newUi(b);
      const pref = game.prefs?.find((p) => p.kw === "fade-grounded");
      if (pref?.type !== "boolean") throw new Error("no fade preference");
      expect(pref.get(ui)).toBe(false);
      pref.set(ui, faded);
      const dr = new RecordingDrawing(colors);
      game.redraw(dr, game.newDrawState(b, TS), {
        state: { ...b, values },
        prev: null,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops.flatMap((op) =>
        op.op === "polygon" && op.points.length === 6 ? [op.fill] : [],
      );
    };
    const [a, z] = lines(false);
    expect(a).toBe(z);
    const [corner, middle] = lines(true);
    expect(middle).toBe(a);
    expect(corner).not.toBe(a);
  });

  it("draws the corner a line beside it spills into, and repaints it away", () => {
    // Two rising lines side by side on the diagonal: each spills into the two
    // squares the other shares no side with.
    const b = board(2, 2, TWO);
    const ui = game.newUi(b);
    const ds = game.newDrawState(b, TS);
    const frame = (values: Int16Array) => {
      const dr = new RecordingDrawing(colors);
      game.redraw(dr, ds, {
        state: { ...b, values },
        prev: null,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    const stubs = (ops: readonly DrawOp[]) =>
      ops.filter((op) => op.op === "polygon" && op.points.length === 3);
    // Rising lines in the top right and bottom left squares meet at the
    // middle point, a corner of the other two.
    expect(stubs(frame(Int16Array.from([0, 2, 2, 0])))).toHaveLength(2);
    const gone = frame(Int16Array.from([0, 0, 0, 0]));
    expect(stubs(gone)).toEqual([]);
    expect(gone.filter((op) => op.op === "clip").length).toBeGreaterThanOrEqual(4);
  });

  it("washes the cursor's square, where the discs would hide its corners", () => {
    const b = board(2, 2, TWO);
    const ui = game.newUi(b);
    ui.cursor = { x: 1, y: 1, visible: true };
    const dr = new RecordingDrawing(colors);
    game.redraw(dr, game.newDrawState(b, TS), {
      state: b,
      prev: null,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    const wash = String(highlightWash(DEFAULT_BACKGROUND));
    const washed = dr.ops.filter(
      (op) => op.op === "rect" && String(colors[op.color]) === wash,
    );
    expect(washed).toHaveLength(1);
  });

  it("reddens a loop's lines and no other", () => {
    // The four diagonals round the middle point of a 3x3 board's top left.
    const b = board(3, 3, "p");
    const values = Int16Array.from([2, 1, 0, 1, 2, 0, 0, 0, 0]);
    const red = draw({ ...b, values }).flatMap((op) =>
      op.op === "polygon" && op.points.length === 6 && op.fill === COL_ERROR
        ? [op]
        : [],
    );
    expect(red).toHaveLength(4);
  });

  it("takes the numbers that say most off first above Easy, at random at Easy", () => {
    // Against the same module hiding at random at every tier.
    const unranked = fillGame("leaning", { ...leaning, hideRank: undefined });
    const deals = (g: typeof game, diff: number) =>
      ["a", "b", "c", "d", "e", "f"].map(
        (seed) => g.newDesc({ ...params(5), diff }, randomNew(seed)).desc,
      );
    /** The share of the kept numbers that are 0 or as high as the squares
     * at their point. */
    const ready = (descs: readonly string[]) => {
      const all = descs.flatMap((desc) => {
        const { at, v } = (board(5, 5, desc).dealt as leaning.Dealt).n;
        const rim = (n: number) => n === 0 || n === 5;
        return Array.from(at, (k, i) => {
          const sides = Number(rim(k % 6)) + Number(rim(Math.floor(k / 6)));
          return v[i] === 0 || v[i] === 4 >> sides;
        });
      });
      return all.filter(Boolean).length / all.length;
    };
    expect(deals(game, leaning.TIER.easy)).toEqual(deals(unranked, leaning.TIER.easy));
    const normal = leaning.TIER.normal;
    const [ranked, random] = [
      ready(deals(game, normal)),
      ready(deals(unranked, normal)),
    ];
    expect(ranked + 0.05, `${ranked} against ${random}`).toBeLessThan(random);
  });

  it("finishes a dealt board at its tier", () => {
    const p = params(5);
    const b = game.newState(p, "b01d323b323b2a3c1b33g");
    expect(solveBoard(leaning, b, leaning.TIER.easy).verdict).toBe("solved");
  });
});

describe("a mark on the edges", () => {
  it("starts with every meaning, so that the ladder's ties are made", () => {
    // A dealt board no technique finishes without a pair known to slant
    // alike, from a number's last line and from a capped line of 2s.
    const b = board(4, 4, "f4a1c2211a221a111a");
    const { marks, entries } = marksOf(leaning, b);
    const walk = ladderWalk(marks, entries, { [TIERS]: leaning.TIER.normal }, () => []);
    const fired = new Set<string>();
    for (let f = walk.next(); f !== null && f !== "contradiction"; f = walk.next())
      fired.add(f.entry.id);
    expect([...fired]).toEqual(expect.arrayContaining(["share", "line"]));
    expect(marks.grid).not.toContain(0);
  });

  it("ties every pair along a line of 2s with a 1 at each end", () => {
    // 1s at the points (1,1) and (1,4) of a 2x5 board, 2s between them, so
    // the three pairs of squares on the line slant alike and no other pair.
    const b = board(2, 5, "d1b2b2b1d");
    const { marks, entries } = marksOf(leaning, b);
    const walk = ladderWalk(marks, entries, { [TIERS]: leaning.TIER.normal }, () => []);
    while (walk.next() !== null);
    const sp = spaceOf(leaning, b);
    const tied = [0, 1, 2, 3, 4].filter(
      (row) => marks.edgeCands[sp.edgeOf(2 * row, 2 * row + 1)] === 1 << 3,
    );
    expect(tied).toEqual([1, 2, 3]);
  });
});

describe("what a hint's walk follows", () => {
  it("is the squares round each point and beside each side a step reads", () => {
    const b = board(3, 3, "p");
    const { marks, entries } = marksOf(leaning, b);
    const sp = spaceOf(leaning, b);
    // The point at (1,1) and the side between squares 7 and 8, whose own
    // indices name squares elsewhere.
    const says = { marks: { outline: { point: [5], edge: [sp.edgeOf(7, 8)] } } };
    const reasons = [{ says }];
    const got = premiseOf(marks, { facts: [], reasons, entry: entries[0] });
    expect([...got].sort()).toEqual([0, 1, 3, 4, 7, 8]);
  });
});

describe("a tie across a side", () => {
  // A dealt 5x5 board, and its answer.
  const p = params(5);
  const dealt = game.newState(p, "b01d323b323b2a3c1b33g");
  const answer = solveBoard(leaning, dealt, leaning.TIER.easy).values;
  const o = originOf(5);
  const ds = game.newDrawState(dealt, TS);
  /** A point of square `(x, y)` near its side toward `(dx, dy)`. */
  const near = (x: number, y: number, dx: number, dy: number) => ({
    x: o + (x + 0.5 + 0.35 * dx) * TS,
    y: o + (y + 0.5 + 0.35 * dy) * TS,
  });
  /** A pressing hand in notes mode: each event's move made as it comes. */
  function session() {
    const ui = game.newUi(dealt);
    let state = dealt;
    const send = (button: number, at = { x: 0, y: 0 }) => {
      const move = game.interpretMove(state, ui, ds, at, button);
      if (move !== null && typeof move === "object" && "tie" in move)
        state = game.executeMove(state, move);
      return move;
    };
    send(PENCIL_MODE_BUTTON);
    const tied = () => {
      const sp = spaceOf(leaning, state);
      return Array.from(tieSlot.of(state), (v, e) => [v, e])
        .filter(([v]) => v === 1)
        .map(([, e]) => [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]);
    };
    return { ui, send, tied, state: () => state };
  }

  it("marks the side nearest a press, with either button, and lets it go", () => {
    const s = session();
    expect(s.ui.notes?.on).toBe(true);
    for (const button of [LEFT_BUTTON, RIGHT_BUTTON]) {
      s.send(button, near(1, 1, 1, 0));
      s.send(button + 6, near(1, 1, 1, 0));
      expect(s.tied()).toEqual(button === LEFT_BUTTON ? [[6, 7]] : []);
    }
    // No line is drawn in notes mode, and the board's rim takes no tie.
    expect(s.state().values.every((v) => v === 0)).toBe(true);
    expect(s.send(LEFT_BUTTON, near(0, 0, -1, 0))).toBeNull();
  });

  it("marks every side a drag passes that held what the first held", () => {
    const s = session();
    // The second side tied already, which a drag begun on an open one keeps.
    s.send(LEFT_BUTTON, near(0, 1, 0.9, 0));
    s.send(LEFT_RELEASE, near(0, 1, 0.9, 0));
    // Down the middles of the sides between the first two columns.
    s.send(LEFT_BUTTON, near(0, 0, 0.9, 0));
    s.send(LEFT_DRAG, near(0, 1, 1.1, 0));
    s.send(LEFT_DRAG, near(0, 2, 1.1, 0));
    s.send(LEFT_RELEASE, near(0, 2, 1.1, 0));
    expect(s.tied()).toEqual([
      [0, 1],
      [5, 6],
      [10, 11],
    ]);
  });

  it("pins a square on Enter and ties it to its neighbor on the next", () => {
    const s = session();
    s.send(CURSOR_SELECT);
    s.send(CURSOR_SELECT);
    expect(s.ui.notes?.pin).toBe(0);
    s.send(CURSOR_DOWN);
    s.send(CURSOR_SELECT);
    expect(s.tied()).toEqual([[0, 5]]);
    expect(s.ui.notes?.pin).toBeNull();
    // Out of notes mode Enter draws a line again.
    s.send(PENCIL_MODE_BUTTON);
    expect(s.send(CURSOR_SELECT)).toEqual({ set: [5, 1] });
  });

  it("is wrong where the answer's squares meet in a v, and is let go", () => {
    // Two squares side by side that the answer slants alike, and two it
    // does not.
    const alike = [0, 1, 2, 3].find((c) => answer[c] === answer[c + 1]) as number;
    const unlike = [0, 1, 2, 3].find((c) => answer[c] !== answer[c + 1]) as number;
    const sp = spaceOf(leaning, dealt);
    const edges = [sp.edgeOf(alike, alike + 1), sp.edgeOf(unlike, unlike + 1)];
    const marked = game.executeMove(dealt, { tie: [edges[0], 1, edges[1], 1] });
    const mistakes = game.mistakes?.find?.(marked) ?? [];
    expect(mistakes).toEqual([{ cell: edges[1], kind: "tie" }]);
    let cleared = marked;
    for (const move of game.mistakes?.clear?.(marked, mistakes) ?? [])
      cleared = game.executeMove(cleared, move);
    expect(tieSlot.of(cleared)[edges[0]]).toBe(1);
    expect(tieSlot.of(cleared)[edges[1]]).toBe(0);
  });

  it("is two bars across the side, red where wrong, repainted when let go", () => {
    const ui = game.newUi(dealt);
    const own = game.newDrawState(dealt, TS);
    const frame = (b: Board, mistakes?: readonly FillMistake[]) => {
      const dr = new RecordingDrawing(colors);
      game.redraw(dr, own, {
        state: b,
        prev: null,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
        ...(mistakes === undefined ? {} : { mistakes }),
      });
      return dr.ops;
    };
    /** The bars' colors: the thin rects, standing across the side between a
     * square and the one below it. */
    const bars = (ops: readonly DrawOp[]) =>
      ops.flatMap((op) =>
        op.op === "rect" && op.w === 3 && op.h === 2 * Math.round(TS * 0.18) + 1
          ? [op.color]
          : [],
      );
    const sp = spaceOf(leaning, dealt);
    const e = sp.edgeOf(0, 5);
    expect(bars(frame(dealt))).toEqual([]);
    const marked = game.executeMove(dealt, { tie: [e, 1] });
    // Each square draws both bars, clipped to its half.
    const drawn = bars(frame(marked));
    expect(drawn).toHaveLength(4);
    expect(drawn).not.toContain(COL_ERROR);
    expect(bars(frame(marked, [{ cell: e, kind: "tie" }]))).toEqual(
      Array(4).fill(COL_ERROR),
    );
    const gone = frame(game.executeMove(marked, { tie: [e, 0] }));
    expect(bars(gone)).toEqual([]);
    expect(gone.length).toBeGreaterThan(0);
  });

  it("is kept by no board without one declared", () => {
    const { tie: _tie, ...play } = leaning.play;
    expect(() => applyEdit({ ...leaning, play }, dealt, { tie: [0, 1] })).toThrow(
      /keeps no `tie`/,
    );
  });
});

describe("a tie in the hint", () => {
  // A 4x4 board whose plan opens on a number that ties its two squares, and
  // goes on to the squares that reads.
  const b = board(4, 4, "e11a1b13b13a3f");
  const sp = spaceOf(leaning, b);
  const plan = () => {
    const got = game.hint.plan(b);
    if (got.ok !== true) throw new Error("no plan");
    return got.steps;
  };
  const [tie, then] = plan();
  const tied = game.executeMove(b, tie.move);

  it("is a step of its own, just before the step that cites it", () => {
    expect([tie.rung, tie.move]).toEqual(["share", { tie: [1, 1] }]);
    expect([then.rung, then.continuesPrevious]).toEqual(["pair", true]);
    // The side between squares 0 and 4, asked and then reasoned from.
    const side = { x: 1, y: 2 };
    expect(sp.edgeOf(0, 4)).toBe(1);
    expect(stepMarks(tie).of("ring", ASKED_TIE)).toEqual([side]);
    expect(stepMarks(then).of("outline", SIDE)).toEqual([side]);
  });

  it("is not asked where the player has made it", () => {
    const got = game.hint.plan(tied);
    if (got.ok !== true) throw new Error("no plan");
    expect(got.steps[0].move).toEqual(then.move);
  });

  it("is ringed with its bars, and drawn in the outline's color once cited", () => {
    // A bar stands along the side: thin, and a third of a tile and more long.
    const bars = (ops: readonly DrawOp[], color: number) =>
      ops.filter(
        (op) =>
          op.op === "rect" &&
          op.color === color &&
          Math.min(op.w, op.h) === 3 &&
          Math.max(op.w, op.h) === 2 * Math.round(TS * 0.18) + 1,
      );
    const asked = draw(b, tie);
    expect(asked.filter((op) => op.op === "ring")).toHaveLength(1);
    // Two bars, drawn by each of the two squares, clipped to its half.
    expect(bars(draw(tied, then), COL_HINT_OUTLINE)).toHaveLength(4);
    expect(bars(draw(tied), COL_HINT_OUTLINE)).toHaveLength(0);
  });

  it("is the hint's gesture: a press on the side in notes mode", () => {
    const ds = game.newDrawState(b, TS);
    const ui = game.newUi(b);
    const actions = game.hint.play.gesture?.(b, ui, ds, tie.move, tie) ?? [];
    expect(actions.map((a) => a.kind)).toEqual(["key", "click", "key"]);
    const made: unknown[] = [];
    for (const a of actions) {
      const got =
        a.kind === "click"
          ? game.interpretMove(b, ui, ds, a.at, LEFT_BUTTON)
          : a.kind === "key"
            ? game.interpretMove(b, ui, ds, { x: 0, y: 0 }, a.code)
            : null;
      if (got !== null && typeof got === "object" && "tie" in got) made.push(got);
    }
    expect(made).toEqual([tie.move]);
  });

  it("is a move Check & Save finds a deduction for", () => {
    const verdict = game.hint.judgeMove?.(b, tied);
    expect(verdict?.followed).toBe(true);
    expect(verdict?.words.text).toContain("two squares sharing a number's line");
  });

  it("is cited along a way through tied sides only, the shortest", () => {
    // Squares 0 and 1 side by side, and the way between them round by 4 and 5.
    const round = [sp.edgeOf(0, 4), sp.edgeOf(4, 5), sp.edgeOf(5, 1)];
    expect(path(sp, 0, 1, round)).toEqual(round);
    expect(path(sp, 0, 1, [...round, sp.edgeOf(0, 1)])).toEqual([sp.edgeOf(0, 1)]);
    expect(path(sp, 0, 1, round.slice(1))).toEqual([]);
  });

  it("is what the ladder starts from where the player has made it", () => {
    const marked = game.executeMove(b, { tie: [1, 1] });
    expect(marksOf(leaning, marked).marks.edgeCands[1]).toBe(1 << 3);
    expect(marksOf(leaning, b).marks.edgeCands[1]).toBe(0b1110);
  });
});
