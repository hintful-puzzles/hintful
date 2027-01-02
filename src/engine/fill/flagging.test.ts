/**
 * A player's mark on a square beside an answer on the edges (`play.squares`),
 * on the `flagging` fixture: where a press aims, what the mark settles, how
 * Check & Save, Solve and the hint read it, and how it is drawn.
 */

import { describe, expect, it } from "vitest";
import * as flagging from "../../generated/engine/testing/fixtures/flagging/flagging.compiled.ts";
import { HELD_SQUARE, RULED_OUT } from "../color/palette.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { rulesOf } from "./answer.ts";
import { paramSpaceOf, ruledValues } from "./board.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { holdsLine } from "./line-at.ts";
import { lineFits } from "./line-room.ts";
import { marksOf } from "./solving.ts";
import { squareSlot } from "./squares/state.ts";

const TS = 32;
const LINE = 1;
const CROSS = 2;

const game = fillGame("flagging", flagging);
const sp = paramSpaceOf(flagging, { w: 3, h: 3 });
/** A 3 by 3 board with a ring of lines round the middle square as its
 * answer: every square but the middle holds two. */
const RING = "222202222";
const ID = `3x3:${RING}`;
const fresh = () => game.newState({ w: 3, h: 3, diff: 0 }, RING);
/** A board with the middle square's 0 alone, which settles that square and no
 * line: a hint has only notes to give. */
const LONE = "d0d";
const lone = () => game.newState({ w: 3, h: 3, diff: 0 }, LONE);
const ds = game.newDrawState(fresh(), TS);

/** The pixel `(dx, dy)` tiles from square `c`'s middle. */
const near = (c: number, dx = 0, dy = 0) => {
  const at = game.targetVerbs?.geometry.pointAt(
    fresh(),
    ds,
    { x: 2 * (c % 3) + 1, y: 2 * Math.floor(c / 3) + 1 },
    game.newUi(fresh()),
  );
  if (at === undefined) throw new Error("flagging: no geometry");
  return { x: at.x + dx * TS, y: at.y + dy * TS };
};
const press = (button: number, at: { x: number; y: number }, board = fresh()) => {
  const ui = game.newUi(board);
  const made = game.interpretMove(board, ui, ds, at, button);
  const released = game.interpretMove(
    board,
    ui,
    ds,
    at,
    button === LEFT_BUTTON ? LEFT_RELEASE : RIGHT_RELEASE,
  );
  // A click acts on the release, and a refused one changes no move.
  expect(made).toBe(UI_UPDATE);
  return released === UI_UPDATE ? null : released;
};
/** A drag of `button` from `from` through each point of `to`, its moves made
 * on the board as they come. */
const drag = (
  button: number,
  from: { x: number; y: number },
  to: readonly { x: number; y: number }[],
  start = fresh(),
) => {
  const ui = game.newUi(start);
  let board = start;
  const [dragged, released] =
    button === LEFT_BUTTON ? [LEFT_DRAG, LEFT_RELEASE] : [RIGHT_DRAG, RIGHT_RELEASE];
  const send = (b: number, at: { x: number; y: number }) => {
    const move = game.interpretMove(board, ui, ds, at, b);
    if (move !== null && move !== UI_UPDATE) board = game.executeMove(board, move);
  };
  send(button, from);
  for (const at of to) send(dragged, at);
  send(released, to.at(-1) ?? from);
  return board;
};
/** The answer's lines laid. */
const ring = (): Edit => ({
  set: [0, 1, 2, 5, 8, 7, 6, 3].flatMap((c, i, all) => [
    sp.edgeOf(c, all[(i + 1) % all.length]),
    LINE,
  ]),
});

describe("a fill board whose squares are marked", () => {
  it("aims at a square near its middle, and at an edge past it", () => {
    expect(press(LEFT_BUTTON, near(4, 0.2))).toEqual({ square: [4, LINE] });
    expect(press(LEFT_BUTTON, near(4, 0.3))).toEqual({
      set: [sp.edgeOf(4, 5), LINE],
    });
  });

  it("gives the right button an edge only close along it", () => {
    expect(press(RIGHT_BUTTON, near(4, 0.3))).toEqual({ square: [4, CROSS] });
    expect(press(RIGHT_BUTTON, near(4, 0.45))).toEqual({
      set: [sp.edgeOf(4, 5), CROSS],
    });
  });

  it("takes a mark off with a second press of its button", () => {
    const marked = applyEdit(flagging, fresh(), { square: [4, CROSS] });
    expect(press(RIGHT_BUTTON, near(4), marked)).toEqual({ square: [4, 0] });
  });

  it("marks the square the cursor starts on from the keyboard", () => {
    const board = fresh();
    const ui = game.newUi(board);
    const key = (b: number) => game.interpretMove(board, ui, ds, near(0), b);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT)).toEqual({ square: [0, LINE] });
    expect(key(CURSOR_SELECT2)).toEqual({ square: [0, CROSS] });
  });

  it("says in the controls what each button does in a square", () => {
    expect(game.targetVerbs?.primary.does).toBe(
      "draw a line on an edge, or mark a square as holding a line, or empty it if it is already filled",
    );
    expect(game.targetVerbs?.secondary?.does).toContain(
      "on an edge, or mark a square as holding none",
    );
  });

  it("is read by the ladder as each square's mark narrowed", () => {
    const board = applyEdit(flagging, fresh(), { square: [0, LINE, 4, CROSS] });
    const { marks } = marksOf(flagging, board);
    expect([0, 1, 4].map((c) => marks.edgeCands[c])).toEqual([2, 6, 4]);
  });

  it("counts a square's mark against its lines while being filled", () => {
    const broken = (moves: readonly Edit[]) => {
      const board = moves.reduce((b, m) => applyEdit(flagging, b, m), fresh());
      return rulesOf(flagging).violations(board, ruledValues(flagging, board)).length;
    };
    const line: Edit = { set: [sp.edgeOf(0, 1), LINE] };
    expect(broken([line])).toBe(0);
    // Marked off the loop, square 1 may hold no line.
    expect(broken([line, { square: [1, CROSS] }])).toBeGreaterThan(0);
  });

  it("is solved only with every mark holding", () => {
    const right = applyEdit(flagging, fresh(), ring());
    expect(game.status(right)).toBe("solved");
    expect(game.status(applyEdit(flagging, right, { square: [4, CROSS] }))).toBe(
      "solved",
    );
    expect(game.status(applyEdit(flagging, right, { square: [4, LINE] }))).toBe(
      "ongoing",
    );
  });

  it("is checked against the answer, and a wrong mark cleared", () => {
    const board = applyEdit(flagging, fresh(), { square: [4, LINE, 0, LINE] });
    const wrong = game.mistakes?.find?.(board) ?? [];
    expect(wrong).toEqual([{ cell: 4, kind: "square" }]);
    const cleared = (game.mistakes?.clear?.(board, wrong) ?? []).reduce(
      (b, m) => game.executeMove(b, m),
      board,
    );
    expect([...squareSlot.of(cleared)]).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("keeps no mark once solved for the player", () => {
    const board = applyEdit(flagging, fresh(), { square: [4, LINE] });
    const got = game.solve(fresh(), board);
    if (got === undefined || !got.ok) throw new Error("flagging: no solve");
    const solved = game.executeMove(board, got.move);
    expect([...squareSlot.of(solved)]).toEqual(new Array(9).fill(0));
    expect(game.status(solved)).toBe("solved");
  });

  it("is solved by the hint's steps, and asked no mark they can do without", () => {
    let board = fresh();
    const asked: number[] = [];
    while (game.status(board) !== "solved") {
      const got = game.hint.plan(board);
      if (!got.ok) throw new Error(got.error);
      const [step] = got.steps;
      asked.push(...((step.move as Edit).square ?? []));
      board = game.executeMove(board, step.move);
    }
    expect(asked).toEqual([]);
  });

  it("is hinted a square's mark where deduction has no line left to give", () => {
    const got = game.hint.plan(lone());
    if (!got.ok) throw new Error(got.error);
    expect(got.steps[0].move).toEqual({ square: [4, CROSS] });
  });

  it("has a hint's square clicked with the button that marks it", () => {
    const board = lone();
    const got = game.hint.plan(board);
    if (!got.ok) throw new Error(got.error);
    const [step] = got.steps;
    const actions =
      game.hint.play.gesture?.(board, game.newUi(board), ds, step.move, step) ?? [];
    expect(actions).toEqual([{ kind: "click", button: "secondary", at: near(4) }]);
  });

  it("follows a step a player makes, and leaves it on another mark", () => {
    const board = lone();
    const got = game.hint.plan(board);
    if (!got.ok) throw new Error(got.error);
    const [step] = got.steps;
    expect(game.hint.keepTrack({ square: [4, LINE] }, step, board)).toBe("off");
    expect(game.hint.keepTrack({ square: [4, CROSS] }, step, board)).toBe("completed");
  });

  it("asks no mark of a square a line runs to", () => {
    let board = applyEdit(flagging, fresh(), ring());
    board = applyEdit(flagging, board, { set: [sp.edgeOf(0, 1), 0] });
    const got = game.hint.plan(board);
    if (!got.ok) throw new Error(got.error);
    expect(got.steps.flatMap((s) => (s.move as Edit).square ?? [])).toEqual([]);
  });

  describe("whose squares take two lines", () => {
    const line = (a: number, b: number): Edit => ({ set: [sp.edgeOf(a, b), LINE] });
    const played = (...moves: Edit[]) =>
      moves.reduce((b, m) => applyEdit(flagging, b, m), fresh());
    /** What the rules read edge `a`-`b` as. */
    const ruled = (board: ReturnType<typeof fresh>, a: number, b: number) =>
      ruledValues(flagging, board)[sp.edgeOf(a, b)];
    const edge = (a: number, b: number) => ({
      x: (near(a).x + near(b).x) / 2,
      y: (near(a).y + near(b).y) / 2,
    });

    it("refuses a third line at a square", () => {
      const board = played(line(1, 4), line(3, 4));
      expect(press(LEFT_BUTTON, edge(4, 5), board)).toBeNull();
      // Its cross still goes, and a line at the squares beside it.
      expect(press(RIGHT_BUTTON, edge(4, 5), board)).toEqual({
        set: [sp.edgeOf(4, 5), CROSS],
      });
      expect(press(LEFT_BUTTON, edge(2, 5), board)).toEqual({
        set: [sp.edgeOf(2, 5), LINE],
      });
    });

    it("refuses a line at a square marked to hold none, and that mark on a square with one", () => {
      const none = played({ square: [4, CROSS] });
      expect(press(LEFT_BUTTON, edge(4, 5), none)).toBeNull();
      expect(press(RIGHT_BUTTON, near(1), played(line(0, 1)))).toBeNull();
      expect(press(LEFT_BUTTON, near(1), played(line(0, 1)))).toEqual({
        square: [1, LINE],
      });
    });

    it("reads a full square's open edges, and an unused one's, as none", () => {
      expect(ruled(fresh(), 4, 5)).toBe(0);
      expect(ruled(played(line(1, 4), line(3, 4)), 4, 5)).toBe(CROSS);
      expect(ruled(played({ square: [4, CROSS] }), 4, 5)).toBe(CROSS);
    });

    it("reads every open edge as none once a piece of line is complete", () => {
      // A loop round the top left four squares.
      const loop = played(line(0, 1), line(1, 4), line(4, 3), line(3, 0));
      expect(ruled(loop, 5, 8)).toBe(CROSS);
      const open = played(line(0, 1), line(1, 4), line(4, 3));
      expect(ruled(open, 5, 8)).toBe(0);
    });

    it("counts a line leaving the board as one of a square's two", () => {
      // The fixture deals no exit; a module saying square 0 has one.
      const exiting = {
        ...flagging,
        exitsOf: (_s: unknown, _d: unknown, c: number) => (c === 0 ? 1 : 0),
      };
      const board = played(line(0, 1));
      expect(ruledValues(exiting, board)[sp.edgeOf(0, 3)]).toBe(CROSS);
      expect(lineFits(exiting, fresh(), sp.edgeOf(0, 1))).toBe(true);
      expect(lineFits(exiting, board, sp.edgeOf(0, 3))).toBe(false);
      expect(holdsLine(exiting, fresh(), 0)).toBe(true);
      // From that exit to square 1's end of line is a piece still open; with
      // an exit at each end it is complete.
      expect(ruledValues(exiting, board)[sp.edgeOf(5, 8)]).toBe(0);
      const both = {
        ...flagging,
        exitsOf: (_s: unknown, _d: unknown, c: number) => (c < 2 ? 1 : 0),
      };
      expect(ruledValues(both, board)[sp.edgeOf(5, 8)]).toBe(CROSS);
    });
  });

  describe("is dragged", () => {
    const marks = (b: ReturnType<typeof fresh>) => [...squareSlot.of(b)];
    const lines = (b: ReturnType<typeof fresh>) =>
      sp.edges.filter((e) => b.values[e] === LINE);

    it("marking the squares along a row, from a square with no line", () => {
      const board = drag(LEFT_BUTTON, near(0), [near(1), near(2)]);
      expect(marks(board)).toEqual([1, 1, 1, 0, 0, 0, 0, 0, 0]);
      expect(lines(board)).toEqual([]);
      // Again from a marked square, which now holds a line, draws lines.
      expect(lines(drag(LEFT_BUTTON, near(0), [near(1)], board))).toEqual([
        sp.edgeOf(0, 1),
      ]);
    });

    it("marking down a column with the right button, a line there or not", () => {
      const lined = applyEdit(flagging, fresh(), { set: [sp.edgeOf(4, 5), LINE] });
      const board = drag(RIGHT_BUTTON, near(1), [near(4), near(7)], lined);
      // Square 4 holds a line, so it is not marked to hold none.
      expect(marks(board)).toEqual([0, 2, 0, 0, 0, 0, 0, 2, 0]);
    });

    it("keeping its last row or column where the pointer leaves both", () => {
      const board = drag(LEFT_BUTTON, near(0), [near(1), near(8)]);
      expect(marks(board)).toEqual([1, 1, 0, 0, 0, 0, 0, 0, 0]);
    });

    it("clearing the marks its first square's click would clear", () => {
      const marked = applyEdit(flagging, fresh(), { square: [0, CROSS, 1, CROSS] });
      const board = drag(RIGHT_BUTTON, near(0), [near(1), near(2)], marked);
      // Square 2 held no mark, unlike the first, so it gets none.
      expect(marks(board)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    });

    it("drawing the edges it crosses, from anywhere in a square with a line", () => {
      const lined = applyEdit(flagging, fresh(), { set: [sp.edgeOf(0, 1), LINE] });
      const board = drag(LEFT_BUTTON, near(1, -0.2, 0.1), [near(4), near(7)], lined);
      expect(lines(board)).toEqual(
        [sp.edgeOf(0, 1), sp.edgeOf(1, 4), sp.edgeOf(4, 7)].sort((a, b) => a - b),
      );
      expect(marks(board).every((m) => m === 0)).toBe(true);
    });

    it("clicking nothing where a drag that drew ends on its press", () => {
      const lined = applyEdit(flagging, fresh(), { set: [sp.edgeOf(0, 1), LINE] });
      const board = drag(LEFT_BUTTON, near(1), [near(4), near(1)], lined);
      expect(marks(board).every((m) => m === 0)).toBe(true);
    });

    it("says both drags in the controls", () => {
      expect(game.targetVerbs?.sweep?.says).toContain("marks the squares");
    });
  });

  describe("is drawn", () => {
    const colors = game.colors([1, 1, 1]);
    const ops = (moves: readonly Edit[]) =>
      renderScenario({ game, id: ID, moves }).recording.ops;
    const colored = (moves: readonly Edit[], color: readonly number[], op: string) =>
      ops(moves).filter(
        (o) => o.op === op && "color" in o && String(colors[o.color]) === String(color),
      ).length;

    it("with a square holding a line washed, marked or drawn to", () => {
      expect(colored([], HELD_SQUARE, "rect")).toBe(0);
      expect(colored([{ square: [4, LINE] }], HELD_SQUARE, "rect")).toBe(1);
      expect(colored([{ set: [sp.edgeOf(0, 1), LINE] }], HELD_SQUARE, "rect")).toBe(2);
    });

    it("with a hint's square ringed, around the cross it asks for", () => {
      const state = lone();
      const got = game.hint.plan(state);
      if (!got.ok) throw new Error(got.error);
      const dr = new RecordingDrawing(colors);
      game.redraw(dr, ds, {
        state,
        prev: null,
        dir: 1,
        ui: game.newUi(state),
        animTime: 0,
        flash: NO_FLASH,
        hint: got.steps[0],
      });
      const drawn = dr.ops;
      const rings = drawn.flatMap((o) => (o.op === "ring" ? [o.color] : []));
      expect(rings).toHaveLength(1);
      expect(drawn.filter((o) => o.op === "line" && o.color === rings[0])).toHaveLength(
        2,
      );
    });

    it("with a cross on a square marked to hold none", () => {
      const crosses = (moves: readonly Edit[]) => colored(moves, RULED_OUT, "line");
      expect(crosses([])).toBe(0);
      expect(crosses([{ square: [4, CROSS] }])).toBe(2);
    });
  });
});
