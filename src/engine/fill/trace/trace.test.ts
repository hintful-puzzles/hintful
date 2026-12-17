/**
 * Lines drawn from square to square on a fill board (`play.trace`), on the
 * `threading` fixture: the drawing's edits, the line drawn's preview, the
 * squares' cursor and the hint's gesture. The drag's own rules are
 * `line-drawing.test.ts`'s.
 */

import { describe, expect, it } from "vitest";
import * as chaining from "../../../generated/engine/testing/fixtures/chaining/chaining.compiled.ts";
import * as threading from "../../../generated/engine/testing/fixtures/threading/threading.compiled.ts";
import * as pearl from "../../../generated/games/pearl/pearl.compiled.ts";
import { BLACK, FREE, WHITE } from "../../color/colors.ts";
import { DRAG_ADD, DRAG_REMOVE, givenSurface, wallFill } from "../../color/palette.ts";
import { COL_CURSOR, COL_ERROR, COL_FLASH, COL_FLASH_LEAD } from "../../color/roles.ts";
import { UI_UPDATE } from "../../contract/game.ts";
import { carrier } from "../../hint/carried.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_CTRL,
  MOD_SHFT,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../../input/pointer.ts";
import { CHAIN_COLORS } from "../../mechanics/line-chains.ts";
import { type Flash, NO_FLASH } from "../../render/win-wave.ts";
import { PLACE } from "../../solve/describe-runtime.ts";
import { walkHints } from "../../testing/hint-walk.ts";
import type { AnyGame } from "../../testing/input-probe.ts";
import { walkHint } from "../../testing/plan-walk.ts";
import { preferredDrawState } from "../../testing/preferred-draw-state.ts";
import { RecordingDrawing } from "../../testing/recording-drawing.ts";
import { renderScenario } from "../../testing/render-scenario.ts";
import { expectDragRepeatsThePress } from "../../testing/sweep-probe.ts";
import { winFlashRun } from "../../testing/win-flash.ts";
import { rulesOf } from "../answer.ts";
import { type FillBoard, heldValues, paramSpaceOf, ruledValues } from "../board.ts";
import { applyEdit, type Edit } from "../edit.ts";
import { fillGame } from "../game.ts";
import { lineContinuity } from "../numbered.ts";
import { capsOf, marksOf } from "../solving.ts";
import { traceInput } from "./input.ts";

const LINE = 1;
const CROSS = 2;
const TS = 20;
const ds = { tileSize: TS };

const game = fillGame("threading", threading);
const sp = paramSpaceOf(threading, { w: 3, h: 3 });
const input = traceInput<threading.Dealt, typeof ds>(
  threading,
  threading.play,
  () => 0,
);
/** A 3 by 3 board with a ring of lines round the middle square as its
 * answer. */
const RING = "222202222";

const fresh = () => {
  const board = game.newState({ w: 3, h: 3, diff: 0 }, RING);
  return { board, ui: game.newUi(board) };
};
const middle = (c: number) => ({
  x: (c % 3) * TS + TS / 2,
  y: Math.floor(c / 3) * TS + TS / 2,
});

/** Each button at its point in turn, every edit made applied. */
function drive(
  start: ReturnType<typeof fresh>,
  steps: readonly (readonly [number, { x: number; y: number }])[],
) {
  let { board } = start;
  const edits: Edit[] = [];
  for (const [button, p] of steps) {
    const got = input.interpretMove(board, start.ui, ds, p, button);
    if (got !== null && got !== UI_UPDATE) {
      edits.push(got);
      board = applyEdit(threading, board, got);
    }
  }
  return { board, edits };
}
const at = (b: FillBoard<threading.Dealt>, a: number, z: number) =>
  b.values[sp.edgeOf(a, z)];
const stroke = (
  squares: readonly number[],
): (readonly [number, { x: number; y: number }])[] => [
  [LEFT_BUTTON, middle(squares[0])],
  ...squares.slice(1).map((c) => [LEFT_DRAG, middle(c)] as const),
  [LEFT_RELEASE, middle(squares[squares.length - 1])],
];

describe("a fill board whose lines are drawn", () => {
  it("draws a line along every edge a drag passes, in one edit", () => {
    const { board, edits } = drive(fresh(), stroke([0, 1, 2, 5]));
    expect(edits).toHaveLength(1);
    expect([at(board, 0, 1), at(board, 1, 2), at(board, 2, 5)]).toEqual([
      LINE,
      LINE,
      LINE,
    ]);
    expect(board.values.filter((v) => v !== 0)).toHaveLength(3);
  });

  it("closes a loop, and gives no square a third line", () => {
    const ring = [0, 1, 2, 5, 8, 7, 6, 3, 0];
    const { board } = drive(fresh(), stroke(ring));
    expect(board.values.filter((v) => v === LINE)).toHaveLength(8);
    // Square 1 has its two: a drag from it to the middle lays nothing.
    const after = drive({ board, ui: fresh().ui }, stroke([1, 4]));
    expect(after.edits).toEqual([]);
  });

  it("gives each square the lines its clues say: none off the loop", () => {
    // A black bead on the middle square, which takes no line.
    const board = game.newState({ w: 3, h: 3, diff: 0 }, "3x3:W222B2222".slice(4));
    const start = { board, ui: game.newUi(board) };
    expect(drive(start, stroke([3, 4])).edits).toEqual([]);
    const held = heldValues(threading, board, board.values);
    expect([3, 1, 5, 7].map((c) => held[sp.edgeOf(c, 4)])).toEqual([
      CROSS,
      CROSS,
      CROSS,
      CROSS,
    ]);
    expect(held[sp.edgeOf(0, 1)]).toBe(0);
  });

  it("is stopped by a cross, which the right button puts on an edge", () => {
    const s = fresh();
    const near = { x: TS - 2, y: TS / 2 };
    const crossed = drive(s, [
      [RIGHT_BUTTON, near],
      [RIGHT_RELEASE, near],
    ]).board;
    expect(at(crossed, 0, 1)).toBe(CROSS);
    expect(drive({ board: crossed, ui: s.ui }, stroke([0, 1])).edits).toEqual([]);
  });

  it("draws from the keyboard, its cursor on the squares", () => {
    const { board } = drive(fresh(), [
      [CURSOR_SELECT, middle(0)],
      [CURSOR_SELECT, middle(0)],
      [CURSOR_RIGHT, middle(0)],
      [CURSOR_DOWN, middle(0)],
      [CURSOR_SELECT, middle(0)],
      [CURSOR_RIGHT | MOD_CTRL, middle(0)],
      [CURSOR_DOWN | MOD_SHFT, middle(0)],
    ]);
    // Enter showed the cursor, then began a line at square 0, carried right
    // and down, and drew it; Ctrl+Right drew on from square 4, and
    // Shift+Down crossed below square 5.
    expect([at(board, 0, 1), at(board, 1, 4), at(board, 4, 5)]).toEqual([
      LINE,
      LINE,
      LINE,
    ]);
    expect(at(board, 5, 8)).toBe(CROSS);
  });

  it("is given up by Space, drawing nothing", () => {
    const s = fresh();
    const { edits } = drive(s, [
      [CURSOR_SELECT, middle(0)],
      [CURSOR_SELECT, middle(0)],
      [CURSOR_RIGHT, middle(0)],
      [CURSOR_SELECT2, middle(0)],
    ]);
    expect(edits).toEqual([]);
    expect(s.ui.stroke).toBeNull();
  });

  it("is ended when the board is replaced under it", () => {
    const s = fresh();
    input.interpretMove(s.board, s.ui, ds, middle(0), LEFT_BUTTON);
    game.changedState?.(s.ui, s.board, s.board);
    expect(s.ui.stroke).toBeNull();
  });

  it("takes a cross by the right button's drag, as by its press", () => {
    expectDragRepeatsThePress(
      game as unknown as AnyGame,
      "threading",
      input.crossDrag as unknown as Parameters<typeof expectDragRepeatsThePress>[2],
    );
  });

  it("clicks no edge of a step that already holds its value", () => {
    const { board } = fresh();
    const e = sp.edgeOf(0, 1);
    const z = sp.edgeOf(1, 2);
    const laid = applyEdit(threading, board, { set: [e, LINE] });
    const clicks = input.gesture(laid, ds, { set: [e, LINE, z, CROSS] });
    expect(clicks).toHaveLength(1);
  });

  describe("is drawn", () => {
    const id = `3x3:${RING}`;
    const colors = game.colors([1, 1, 1]);
    const ink = (ops: ReturnType<typeof renderScenario>, color: readonly number[]) =>
      ops.recording.ops.filter(
        (o) => o.op === "rect" && String(colors[o.color]) === String(color),
      );

    it("with the line being drawn told from the lines laid", () => {
      // Enter, Enter, Right: a line begun on square 0 and carried one square,
      // not yet drawn.
      const begun = renderScenario({
        game,
        id,
        presses: [CURSOR_SELECT, CURSOR_SELECT, CURSOR_RIGHT],
      });
      expect(ink(begun, DRAG_ADD)).toHaveLength(2);
      // The same over a laid line, which releasing would take up.
      const dropping = renderScenario({
        game,
        id,
        moves: [{ set: [sp.edgeOf(0, 1), LINE] }],
        presses: [CURSOR_SELECT, CURSOR_SELECT, CURSOR_RIGHT],
      });
      expect(ink(dropping, DRAG_REMOVE)).toHaveLength(2);
      expect(ink(dropping, DRAG_ADD)).toHaveLength(0);
    });

    it("with the cursor on a whole square", () => {
      const lines = renderScenario({
        game,
        id,
        presses: [CURSOR_RIGHT, CURSOR_RIGHT],
      }).recording.ops.filter((o) => o.op === "line" && o.color === COL_CURSOR);
      // One square's corner brackets, two strokes a corner.
      expect(lines).toHaveLength(8);
    });
  });

  describe("draws a clue as a stone", () => {
    // A white stone on square 0, a black one on square 4.
    const id = "3x3:W222B2222";
    const colors = game.colors([1, 1, 1]);
    /** The discs of a stone's colors, and of a mistake's, each said. */
    const stones = (moves: readonly Edit[]) =>
      renderScenario({ game, id, moves }).recording.ops.flatMap((o) => {
        if (o.op !== "circle") return [];
        if (o.fill === COL_ERROR) return ["halo"];
        const fill = String(colors[o.fill]);
        return fill === String(BLACK)
          ? ["black"]
          : fill === String(WHITE)
            ? ["white"]
            : [];
      });

    it("dark or light by what its value is said to be", () => {
      expect(stones([])).toEqual(["white", "black"]);
    });

    it("ringed in the mistake's color where the lines break it", () => {
      // A line through the black stone's square, which is off the loop.
      const broken = stones([{ set: [sp.edgeOf(3, 4), LINE, sp.edgeOf(4, 5), LINE] }]);
      expect(broken).toEqual(["white", "halo", "black"]);
    });
  });

  it("draws a wall between two squares, and none round the board", () => {
    const colors = game.colors([1, 1, 1]);
    const wall = String(wallFill([1, 1, 1]));
    const walls = (desc: string, side = 3) =>
      renderScenario({ game, id: `${side}x${side}:${desc}` }).recording.ops.filter(
        // The board's ground is the whole canvas, in the same gray.
        (o) =>
          o.op === "rect" &&
          o.w < game.preferredTileSize + 1 &&
          String(colors[o.color]) === wall,
      ).length;
    expect(walls("W222B2222")).toBe(0);
    // Four black beads in a block, a wall between each two side by side:
    // a half bar from each of the block's squares beside each of the four,
    // and a corner from each square round the block that one reaches.
    expect(walls("22222BB22BB22222", 4)).toBe(16);
  });

  it("draws its squares as a lattice's dots where the player prefers", () => {
    const drawn = (appearance: number) => {
      const { ops } = renderScenario({
        game,
        id: `3x3:${RING}`,
        preferences: { appearance },
      }).recording;
      return {
        dots: ops.filter((o) => o.op === "circle" && o.r <= game.preferredTileSize / 10)
          .length,
        lines: ops.filter((o) => o.op === "line").length,
      };
    };
    expect(drawn(0)).toEqual({ dots: 0, lines: 0 });
    // A dot a square, and half a grid line each way to every neighbor.
    expect(drawn(1)).toEqual({ dots: 9, lines: 24 });
  });

  it("runs the win flash round the loop's lines, lighting no square", () => {
    const { board } = fresh();
    const ring = [0, 1, 2, 5, 8, 7, 6, 3, 0];
    const set: number[] = [];
    for (let i = 1; i < ring.length; i++)
      set.push(sp.edgeOf(ring[i - 1], ring[i]), LINE);
    const state = applyEdit(threading, board, { set });
    const size = game.preferredTileSize;
    const run = winFlashRun(
      (flash) => {
        const dr = new RecordingDrawing(game.colors([1, 1, 1]));
        game.redraw(dr, preferredDrawState(game, state), {
          prev: null,
          state,
          dir: 1,
          ui: game.newUi(state),
          animTime: 0,
          flash,
        });
        return dr.ops;
      },
      (ops) =>
        ops.flatMap((o) => {
          if (o.op !== "rect") return [];
          if (o.color !== COL_FLASH && o.color !== COL_FLASH_LEAD) return [];
          // A square's ground would light all but the whole tile.
          expect(o.w * o.h).toBeLessThan((size * size) / 2);
          return [JSON.stringify([o.x, o.y, o.w, o.h])];
        }),
    );
    // Both halves of each of the loop's eight lines, at one time or another.
    expect(new Set(run.frames.flat()).size).toBe(16);
    expect(run.frames.some((f) => f.length > 0 && f.length < 16)).toBe(true);
  });

  describe("reads what the lines settle", () => {
    const lay = (...squares: number[]) => {
      const set: number[] = [];
      for (let i = 1; i < squares.length; i++)
        set.push(sp.edgeOf(squares[i - 1], squares[i]), LINE);
      return applyEdit(threading, fresh().board, { set });
    };
    const read = (b: FillBoard<threading.Dealt>, a: number, z: number) =>
      heldValues(threading, b, b.values)[sp.edgeOf(a, z)];

    it("with no line at an edge of a square that has its two", () => {
      const b = lay(0, 1, 2);
      expect(read(b, 1, 4)).toBe(CROSS);
      // Squares 0 and 2 have one line each, so their other edges stay open.
      expect([read(b, 0, 3), read(b, 2, 5)]).toEqual([0, 0]);
      expect(b.values[sp.edgeOf(1, 4)]).toBe(0);
    });

    it("with no line anywhere else once a loop is closed", () => {
      const b = lay(0, 1, 4, 3, 0);
      expect(read(b, 7, 8)).toBe(CROSS);
      expect(ruledValues(threading, b).includes(0)).toBe(false);
      // Square 2's number is 2 and the loop left it out, which shows.
      expect(rulesOf(threading).violations(b, ruledValues(threading, b))).not.toEqual(
        [],
      );
    });

    it("and asks for no cross it reads already", () => {
      let asked = 0;
      walkHints(
        game,
        { steps: 200 },
        {
          shown: (step, _i, b) => {
            const move = step.move as Edit;
            // The board the step was asked of, which the midend keeps private.
            const before = (
              b.midend as unknown as { state: FillBoard<threading.Dealt> }
            ).state;
            const held = heldValues(threading, before, before.values);
            const set = move.set ?? [];
            for (let i = 0; i < set.length; i += 2) {
              asked++;
              expect(held[set[i]] === CROSS && set[i + 1] === CROSS).toBe(false);
            }
          },
        },
      );
      expect(asked).toBeGreaterThan(0);
    });
  });

  // Every full square's crosses are a firing that asks for nothing, and a
  // board nearly drawn has more of them than a plan has steps. A board of
  // Pearl's, which has more such squares than any the fixture deals.
  it("hints a board to its end, past the crosses it never asks for", () => {
    const loops = fillGame("pearl", pearl);
    const dealt = loops.newState(
      { w: 8, h: 8, diff: 0 },
      "BaWaBeWcWeBbBWiWWWeWcWeWaWWBbBd",
    );
    const walked = walkHint(loops, dealt, { asks: 100, first: true, refuse: "stop" });
    expect(walked.refusal).toBeNull();
    expect(loops.status(walked.state)).toBe("solved");
  });

  it("copies its pearls as text by their colors", () => {
    const loops = fillGame("pearl", pearl);
    const dealt = loops.newState(
      { w: 8, h: 8, diff: 0 },
      "BaWaBeWcWeBbBWiWWWeWcWeWaWWBbBd",
    );
    const text = loops.textFormat?.(dealt) ?? "";
    expect(text).toContain(" B ");
    expect(text).toContain(" W ");
    expect(text).not.toMatch(/\d/);
  });

  // The answer check reads an unmarked edge of a drawn board as no line.
  it("counts no pearl left on a loop drawn without a cross", () => {
    const loops = fillGame("pearl", pearl);
    const dealt = loops.newState(
      { w: 8, h: 8, diff: 0 },
      "BaWaBeWcWeBbBWiWWWeWcWeWaWWBbBd",
    );
    const ui = loops.newUi(dealt);
    const solved = walkHint(loops, dealt, { asks: 100, first: true, refuse: "stop" });
    const drawn = {
      ...solved.state,
      values: solved.state.values.map((v) => (v === 1 ? v : 0)),
    };
    expect(loops.statusbarText?.(dealt, ui)).toMatch(/Clues left: \d+/);
    expect(loops.status(drawn)).toBe("solved");
    expect(loops.statusbarText?.(drawn, ui)).not.toContain("Clues left");
  });

  describe("draws what the rules carry on from a step's lines", () => {
    it("in the same step, and says so", () => {
      let carried = 0;
      walkHints(
        game,
        { steps: 200 },
        {
          shown: (step) => {
            if (!step.explanation.includes("and on along")) return;
            carried++;
            const { set = [] } = step.move as Edit;
            // The step's own edges and the carried ones, all in one move.
            expect(set.length).toBeGreaterThanOrEqual(4);
          },
        },
      );
      expect(carried).toBeGreaterThan(0);
    });

    it("followed an edge at a time, the step shrinking to what is left", () => {
      // From the line at square 0, a later step carries a run of edges.
      let at = applyEdit(threading, fresh().board, {
        set: [sp.edgeOf(0, 1), LINE],
      });
      let followed = 0;
      while (followed === 0) {
        const got = game.hint.plan(at);
        if (!got.ok) throw new Error(got.error);
        const [step] = got.steps;
        const { set = [] } = step.move as Edit;
        if (step.explanation.includes("and on along")) {
          let left = step;
          for (let i = 0; i < set.length; i += 2) {
            const one: Edit = { set: [set[i], set[i + 1]] };
            const last = i + 2 === set.length;
            expect(game.hint.keepTrack(one, left, at)).toBe(
              last ? "completed" : "onTrack",
            );
            at = applyEdit(threading, at, one);
            if (!last) left = game.hint.refreshStep?.(left, at) ?? left;
            followed++;
          }
        } else at = applyEdit(threading, at, step.move as Edit);
      }
      expect(followed).toBeGreaterThan(1);
    });

    it("and not from a line already on the board", () => {
      // Square 0 is a corner with a line, so its other side is its one way
      // on, which the player left for the ladder to ask.
      const b = applyEdit(threading, fresh().board, {
        set: [sp.edgeOf(0, 1), LINE],
      });
      const { marks, entries } = marksOf(threading, b);
      const carry = carrier(marks, entries, capsOf(threading, 0), ["onward"], LINE);
      expect(carry()().size).toBe(0);
      // Where the line is what a firing drew, its way on is carried.
      marks.grid[sp.edgeOf(0, 1)] = 0;
      const after = carry();
      marks.grid[sp.edgeOf(0, 1)] = LINE;
      expect(after().get("onward")).toContain(sp.edgeOf(0, 3));
    });
  });

  it("plays out on its hint's gestures", () => {
    let solved = 0;
    const { boards } = walkHints(
      game,
      { steps: 200 },
      {
        board: (b) => {
          b.observed.notes.length = 0;
        },
        played: (_step, _i, b) => {
          if (b.observed.last("game-state-change")?.status === "solved") solved++;
        },
      },
    );
    expect(boards).toBeGreaterThan(0);
    expect(solved).toBe(boards);
  });
});

describe("a stroke on a board of lines through numbers", () => {
  const lined = fillGame("chaining", chaining);
  const paths = traceInput<chaining.Dealt, typeof ds>(chaining, chaining.play, () => 0);
  const space = paramSpaceOf(chaining, { w: 3, h: 3 });
  /** The lines of a 3 by 3 board after `strokes`, each a way through squares,
   * as the pairs of squares they join. */
  const linesAfter = (
    ruleset: number,
    desc: string,
    strokes: readonly (readonly number[])[],
  ) => {
    let board = lined.newState({ w: 3, h: 3, diff: 0, sizes: { ruleset } }, desc);
    const ui = lined.newUi(board);
    for (const squares of strokes)
      for (const [button, p] of stroke(squares)) {
        const got = paths.interpretMove(board, ui, ds, p, button);
        if (got !== null && got !== UI_UPDATE) board = applyEdit(chaining, board, got);
      }
    return space.edges
      .filter((e) => board.values[e] === LINE)
      .map((e) => `${space.edgeEnds[2 * e]}-${space.edgeEnds[2 * e + 1]}`)
      .sort();
  };
  /** Along the top and down the right side. */
  const drawn = [0, 1, 2, 5, 8];

  it("draws again the line ahead, toward the higher numbers", () => {
    // 1 and 2 at the top corners, 3 below the 2: from square 1, between the
    // 1 and the 2, the line back to the 1 stays.
    expect(linesAfter(0, "1a2e3", [drawn, [1, 4]])).toEqual(["0-1", "1-4"]);
  });

  it("draws nothing again from between two like numbers", () => {
    // One pair at opposite corners: neither way along the line is ahead, so
    // square 1 has its two lines and takes no third.
    expect(linesAfter(1, "1g1", [drawn, [1, 4]])).toEqual(["0-1", "1-2", "2-5", "5-8"]);
  });

  it("draws a number's whole line again from the number", () => {
    expect(linesAfter(1, "1g1", [drawn, [0, 3, 4]])).toEqual(["0-3", "3-4"]);
  });

  const boardOf = (ruleset: number, desc: string, set: number[] = []) => {
    const board = lined.newState({ w: 3, h: 3, diff: 0, sizes: { ruleset } }, desc);
    return set.length === 0 ? board : applyEdit(chaining, board, { set });
  };
  const drawn3 = (
    state: ReturnType<typeof boardOf>,
    flash: Flash = NO_FLASH,
  ): RecordingDrawing => {
    const dr = new RecordingDrawing(lined.colors([1, 1, 1]));
    lined.redraw(dr, preferredDrawState(lined, state), {
      prev: null,
      state,
      dir: 1,
      ui: lined.newUi(state),
      animTime: 0,
      flash,
    });
    return dr;
  };
  /** The colors the board is drawn in, and its frame after a line along each
   * of `ways`. */
  const frame = (ruleset: number, desc: string, ...ways: number[][]) => {
    const set = ways.flatMap((way) =>
      way.slice(1).flatMap((c, i) => [space.edgeOf(way[i], c), LINE]),
    );
    // Drawn straight from the board: a few numbers on so small a board seldom
    // have one answer, which a game ID must.
    const colors = lined.colors([1, 1, 1]);
    const recording = drawn3(boardOf(ruleset, desc, set));
    const inks = (color: number) => String(colors[color]);
    const chain = new Set(FREE.slice(0, CHAIN_COLORS).map(String));
    /** The filled rects, a line's halves, by the ink of each. */
    const lines = (match: (ink: string) => boolean) =>
      recording.ops.flatMap((o) =>
        o.op === "rect" && match(inks(o.color)) ? [inks(o.color)] : [],
      );
    return {
      chained: lines((ink) => chain.has(ink)),
      red: lines((ink) => ink === inks(COL_ERROR)),
      /** The inks of the discs' fills. */
      discs: recording.ops.flatMap((o) =>
        o.op === "circle" && chain.has(inks(o.fill)) ? [inks(o.fill)] : [],
      ),
      /** How many discs have the hollow of a number whose lines are open. */
      open: recording.ops.filter(
        (o) => o.op === "circle" && inks(o.fill) === String(givenSurface([1, 1, 1])),
      ).length,
    };
  };

  it("colors each stretch of the line by the number it comes from", () => {
    // 1 and 2 at the top corners, 3 at the bottom right, one line through all.
    const whole = frame(0, "1a2e3", [0, 1, 2, 5, 4, 3, 6, 7, 8]);
    // The stretch from the 1, two edges, and the one from the 2, six.
    expect(new Set(whole.chained).size).toBe(2);
    expect(whole.chained).toHaveLength(16);
    expect(new Set(whole.discs).size).toBe(3);
    expect([whole.red.length, whole.open]).toEqual([0, 0]);
  });

  it("fills a number's disc once its lines are whole", () => {
    expect(frame(1, "1g1").open).toBe(2);
    expect(frame(1, "1g1", [0, 1, 2]).open).toBe(2);
    expect(frame(1, "1g1", [0, 1, 2, 5, 8]).open).toBe(0);
    // Joined, with a branch off the line: a broken piece fills no disc.
    expect(frame(1, "1g1", [0, 1, 2, 5, 8], [1, 4]).open).toBe(2);
  });

  it("draws a piece that breaks a rule red whole", () => {
    // From the 1 down to the 3, past the 2.
    const got = frame(0, "1a2e3", [0, 3, 6, 7, 8]);
    expect(got.red).toHaveLength(8);
    expect(got.chained).toEqual([]);
    // A loop through no number breaks no number's clue, only the rule, at the
    // loop's lines: the tail on to the 3 is red as part of the piece.
    expect(frame(0, "1a2e3", [3, 4, 7, 6, 3], [4, 5, 8]).red).toHaveLength(12);
  });

  it("runs the win flash along the lines from the 1", () => {
    const way = [0, 1, 2, 5, 4, 3, 6, 7, 8];
    const board = boardOf(
      0,
      "1a2e3",
      way.slice(1).flatMap((c, i) => [space.edgeOf(way[i], c), LINE]),
    );
    const size = lined.preferredTileSize;
    const run = winFlashRun(
      (flash) => drawn3(board, flash).ops,
      (ops) =>
        ops.flatMap((o) =>
          o.op === "rect" &&
          (o.color === COL_FLASH || o.color === COL_FLASH_LEAD) &&
          o.w * o.h < (size * size) / 2
            ? [JSON.stringify([o.x, o.y, o.w, o.h])]
            : [],
        ),
    );
    expect(new Set(run.frames.flat()).size).toBe(16);
    // The first half of the line from the 1 lights before the last half into
    // the 3.
    const firstAt = (predicate: (r: number[]) => boolean) =>
      run.frames.findIndex((f) => f.some((s) => predicate(JSON.parse(s))));
    const nearOne = firstAt(([x, y]) => x < size && y < size);
    const nearThree = firstAt(([x, y]) => x > 1.7 * size && y > 1.7 * size);
    expect(nearOne).toBeGreaterThanOrEqual(0);
    expect(nearOne).toBeLessThan(nearThree);
  });
});

describe("what a walk over lines through numbers carries on from", () => {
  const space = paramSpaceOf(chaining, { w: 3, h: 3 });
  const lined = fillGame("chaining", chaining);
  // 1 and 2 at the top corners, 3 below the 2, and a line from the 1 to the
  // middle of the top row.
  const board = applyEdit(
    chaining,
    lined.newState({ w: 3, h: 3, diff: 0, sizes: { ruleset: 0 } }, "1a2e3"),
    { set: [space.edgeOf(0, 1), LINE] },
  );
  const { marks } = marksOf(chaining, board);
  const along = lineContinuity(board, marks, "number", LINE);

  it("is the number each square's piece of line reaches", () => {
    expect(along.numbersOf([1])).toEqual([1]);
    // A square on no numbered line carries nothing.
    expect(along.numbersOf([4])).toEqual([]);
  });

  it("and writes it for the lines a firing draws, and for no cross", () => {
    const at = marks.sp.edgeOf(0, 1);
    const taken = (value: number) => ({ facts: [PLACE, at, value] }) as never;
    expect(along.writes(taken(LINE))).toEqual([1, 1]);
    expect(along.writes(taken(2))).toEqual([]);
  });
});

describe("a text copy of a walled board of lines", () => {
  it("writes a wall apart from a cross", () => {
    const lined = fillGame("chaining", chaining);
    const space = paramSpaceOf(chaining, { w: 3, h: 3 });
    // A wall between the second and third squares of the top row.
    const board = applyEdit(
      chaining,
      lined.newState({ w: 3, h: 3, diff: 0, sizes: { ruleset: 0 } }, "1a2e3,aj"),
      { set: [space.edgeOf(0, 1), 2] },
    );
    const [, top] = (lined.textFormat?.(board) ?? "").split("\n");
    // The cross on the player's edge, then the wall.
    expect(top).toBe("| 1 x   # 2 |");
  });
});
