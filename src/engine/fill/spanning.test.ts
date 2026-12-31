/**
 * A board of spans (`play.spans`) on the `spanning` fixture: the lines between
 * its islands, a count drawn read as a floor and a limit as a ceiling, an
 * island marked done locking its lines, the answer check, Solve and the
 * mistake check over them, the grown islands the deal samples
 * (`sample: { spans }`), and the ID's one character an island; then the
 * drags, keys, drawing and text a player has.
 */

import { describe, expect, it } from "vitest";
import * as spanning from "../../generated/engine/testing/fixtures/spanning/spanning.compiled.ts";
import { loadVerdict } from "../contract/desc-error.ts";
import { type HintStep, UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cancelDrags,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_CTRL,
  MOD_SHFT,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { Midend } from "../midend/midend.ts";
import { randomNew } from "../random/index.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { clearMistakes, findMistakes, rulesOf, solve, status } from "./answer.ts";
import { type FillBoard, newBoard, ruledValues, spaceOf } from "./board.ts";
import { applyDone } from "./clues-done.ts";
import { encodeDesc } from "./desc.ts";
import { applyEdit } from "./edit.ts";
import { fillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import type { FillHint } from "./hint.ts";
import type { FillMove } from "./notes.ts";
import { marksOf, solveBoard } from "./solving.ts";
import { revealSpan } from "./spans/answer.ts";
import type { SpansHighlights } from "./spans/hint.ts";
import { limitSlot, spanReading, spansOf } from "./spans/spans.ts";

/** A 3x3 board with islands at `cells` numbered `numbers`. */
const boardOf = (cells: readonly number[], numbers: readonly number[]) =>
  newBoard(spanning, 3, 3, {
    number: clueList([...cells], [...numbers], 9),
    maxb: 2,
  });
type Board = ReturnType<typeof boardOf>;

/** Islands at the corners, one answer: two lines along the top and the left,
 * one along the right and the bottom. */
const corners = () => boardOf([0, 2, 6, 8], [4, 3, 3, 2]);
const TOP = [0, 2] as const;
const LEFT = [0, 6] as const;
const RIGHT = [2, 8] as const;
const BOTTOM = [6, 8] as const;

/** The edges of the line from square `a` to square `b`. */
const lineOf = (board: Board, [a, b]: readonly [number, number]): number[] => {
  const span = spansOf(spanning, board).list.find((s) => s.a === a && s.b === b);
  if (span === undefined) throw new Error(`no line ${a}-${b}`);
  return [...span.edges];
};
const onLine = (board: Board, line: readonly [number, number], v: number): number[] =>
  lineOf(board, line).flatMap((e) => [e, v]);
/** `board` with `n` lines drawn along each of `lines`. */
const draw = (
  board: Board,
  ...lines: (readonly [readonly [number, number], number])[]
): Board =>
  applyEdit(spanning, board, {
    set: lines.flatMap(([line, n]) => onLine(board, line, n + 1)),
  });
/** `board` with line `line` limited to `n`. */
const limit = (board: Board, line: readonly [number, number], n: number): Board =>
  applyEdit(spanning, board, { limit: onLine(board, line, n + 1) });
const markDone = (board: Board, k: number): Board =>
  applyDone(board, { type: "done", kind: "number", k });
const answered = (board: Board): Board =>
  draw(board, [TOP, 2], [LEFT, 2], [RIGHT, 1], [BOTTOM, 1]);
const reading = { blank: 1 } as Parameters<typeof status>[1];
const lines = (values: ArrayLike<number>, board: Board) =>
  [TOP, LEFT, RIGHT, BOTTOM].map((l) => values[lineOf(board, l)[0]]);

describe("a fill board of spans", () => {
  it("joins two islands a square apart, and none side by side", () => {
    expect(spansOf(spanning, corners()).list.map((s) => [s.a, s.b])).toEqual([
      [0, 2],
      [0, 6],
      [2, 8],
      [6, 8],
    ]);
    expect(spansOf(spanning, boardOf([0, 1, 7], [1, 2, 1])).list).toMatchObject([
      { a: 1, b: 7 },
    ]);
  });

  it("reads a count drawn as a floor, which the ladder goes on from", () => {
    const board = draw(corners(), [TOP, 1]);
    const [top] = lineOf(board, TOP);
    const { marks } = marksOf(spanning, board);
    expect(marks.grid[top]).toBe(0);
    expect(marks.cands[top]).toBe((1 << 2) | (1 << 3));
    const solved = solveBoard(spanning, board, 1);
    expect(solved.verdict).toBe("solved");
    expect(lines(solved.values, board)).toEqual([3, 3, 2, 2]);
  });

  it("reads a limit as a ceiling", () => {
    const board = limit(corners(), TOP, 1);
    expect(marksOf(spanning, board).marks.cands[lineOf(board, TOP)[0]]).toBe(
      (1 << 1) | (1 << 2),
    );
    expect(solveBoard(spanning, board, 1).verdict).toBe("impossible");
  });

  it("is solved by its drawn counts, a line not drawn read as none", () => {
    expect(status(spanning, reading, draw(corners(), [TOP, 2]))).toBe("ongoing");
    expect(status(spanning, reading, answered(corners()))).toBe("solved");
  });

  it("flags a line over the answer or a limit under it, never one short", () => {
    const short = draw(corners(), [TOP, 1], [RIGHT, 1]);
    expect(findMistakes(spanning, short)).toEqual([]);
    const over = draw(corners(), [RIGHT, 2]);
    // One mistake a line, however many edges it runs along.
    expect(findMistakes(spanning, over)).toEqual([
      { cell: lineOf(over, RIGHT)[0], kind: "value" },
    ]);
    const under = limit(corners(), LEFT, 1);
    expect(findMistakes(spanning, under).map((m) => m.cell)).toEqual([
      lineOf(under, LEFT)[0],
    ]);
  });

  it("flags an island marked done short of its number, and unmarks it", () => {
    const board = markDone(draw(corners(), [TOP, 2], [RIGHT, 2]), 0);
    expect(findMistakes(spanning, board)).toContainEqual({
      cell: 0,
      kind: "done",
    });
    const cleared = clearMistakes(spanning, board, findMistakes(spanning, board));
    // Emptying the right line leaves the island at the top right as it is, and
    // the one marked done still short.
    expect(cleared).toEqual([
      { set: lineOf(board, RIGHT).flatMap((e) => [e, 0]) },
      { type: "done", kind: "number", k: 0 },
    ]);
  });

  it("unmarks an island a cleared line leaves short", () => {
    // The bottom right island is full with two lines up, one over the answer.
    const board = markDone(draw(corners(), [RIGHT, 2]), 3);
    const cleared = clearMistakes(spanning, board, findMistakes(spanning, board));
    expect(cleared).toContainEqual({ type: "done", kind: "number", k: 3 });
  });

  it("solves over the player's lines and limits", () => {
    const board = limit(draw(corners(), [RIGHT, 2]), TOP, 1);
    const got = solve(spanning, corners(), board);
    if (!got.ok) throw new Error(got.error);
    const after = applyEdit(spanning, board, got.move);
    expect(status(spanning, reading, after)).toBe("solved");
    expect([...limitSlot.of(after)].every((v) => v === 0)).toBe(true);
  });

  it("reveals a whole line", () => {
    const board = draw(corners(), [TOP, 2]);
    const move = revealSpan(spanning, board, answered(corners()));
    expect(move).toEqual({ set: onLine(board, LEFT, 3) });
  });

  it("shuts a line across a line drawn, and at an island marked done", () => {
    const rules = rulesOf(spanning);
    const cross = boardOf([1, 3, 5, 7], [2, 2, 2, 2]);
    const down = lineOf(cross, [1, 7]);
    const along = lineOf(cross, [3, 5]);
    const read = (b: FillBoard) => ruledValues(spanning, b);
    expect(read(cross)[along[0]]).toBe(0);
    const drawn = draw(cross, [[1, 7], 1]);
    expect(read(drawn)[along[0]]).toBe(1);
    expect(read(drawn)[down[0]]).toBe(0);
    // Neither island across can reach its number, so no group joins them.
    expect(rules.violations(drawn, read(drawn)).map((v) => [v.rule, v.clue])).toEqual([
      ["joined", -1],
      ["clue.number", 1],
      ["clue.number", 2],
    ]);
    const done = markDone(draw(corners(), [TOP, 1]), 0);
    expect(lines(read(done), done)).toEqual([2, 1, 0, 0]);
  });

  it("narrows a line to what its two islands still need", () => {
    // The bottom left island needs one more line once the left has two.
    const board = draw(corners(), [LEFT, 2]);
    const { cands } = spanReading(spanning, board);
    expect(cands[lineOf(board, BOTTOM)[0]]).toBe((1 << 1) | (1 << 2));
    expect(cands[lineOf(board, TOP)[0]]).toBe((1 << 1) | (1 << 2) | (1 << 3));
  });
});

const game = fillGame("spanning", spanning);
const paramsOf = (
  w: number,
  h: number,
  diff = 0,
  sizes: Readonly<Record<string, number>> = {},
  variations: readonly string[] = [],
) => {
  const p = game.decodeParams(`${w}x${h}`);
  return { ...p, diff, variations, sizes: { ...p.sizes, ...sizes } };
};

describe("a fill board of spans, dealt", () => {
  it.each([
    [3, 3, 0],
    [7, 7, 0],
    [7, 7, 1],
    [9, 5, 1],
  ])("deals a %ix%i board of tier %i that the answer solves", (w, h, diff) => {
    for (let seed = 0; seed < 5; seed++) {
      const p = paramsOf(w, h, diff);
      const { desc, aux } = game.newDesc(p, randomNew(`spans-${seed}`));
      expect(loadVerdict(game, p, desc)).toBeNull();
      const board = game.newState(p, desc);
      const list = spansOf(spanning, board);
      // An island on every edge of the grid.
      const islands = (board.dealt as spanning.Dealt).number.at;
      expect(Array.from(islands).some((c) => c < w)).toBe(true);
      expect(Array.from(islands).some((c) => c >= (h - 1) * w)).toBe(true);
      expect(Array.from(islands).some((c) => c % w === 0)).toBe(true);
      expect(Array.from(islands).some((c) => c % w === w - 1)).toBe(true);
      expect(list.list.length).toBeGreaterThan(0);
      const got = game.solve(board, board, aux);
      if (got === undefined || !got.ok) throw new Error("spanning: no solve");
      expect(game.status(game.executeMove(board, got.move))).toBe("solved");
    }
  });

  it("refuses the boards its description says are never dealt at a tier", () => {
    const refusal = (p: Partial<FillParams> & { settings?: Record<string, number> }) =>
      game.validateParams({ ...game.defaultParams(), w: 5, h: 5, ...p }, true);
    const at = (islands: number, expansion = 10) => ({ islands, expansion });
    const unlooped = { variations: ["no loops"] };
    // Three islands, up to a share of 15% of 25 squares.
    expect(refusal({ diff: 1, settings: at(15) })).toBe(
      "No puzzle of 3 islands is Normal.",
    );
    expect(refusal({ diff: 0, settings: at(15) })).toBeNull();
    expect(refusal({ diff: 1, settings: at(19) })).toBeNull();
    expect(refusal({ diff: 1, settings: at(19), ...unlooped })).toBe(
      "No puzzle of 4 islands and no loops is Normal.",
    );
    expect(
      refusal({ diff: 1, settings: at(19), ...unlooped, sizes: { maxb: 3 } }),
    ).toBeNull();
    expect(refusal({ diff: 1, settings: at(19, 100) })).toBe(
      "No puzzle of 4 islands with loops and 100% expansion is Normal.",
    );
    expect(refusal({ diff: 1, settings: at(19, 100), ...unlooped })).toBe(
      "No puzzle of 4 islands and no loops is Normal.",
    );
    // A desc's board is judged by what it holds, not by what a deal reaches.
    expect(
      game.validateParams(
        { ...game.defaultParams(), w: 5, h: 5, diff: 1, settings: at(15) },
        false,
      ),
    ).toBeNull();
  });

  it("closes no loop under the variation", () => {
    const loops = (variations: readonly string[]) => {
      let closed = 0;
      for (let seed = 0; seed < 20; seed++) {
        const p = paramsOf(7, 7, 0, { expansion: 50 }, variations);
        const { desc, aux } = game.newDesc(p, randomNew(`loops-${seed}`));
        const board = game.newState(p, desc);
        const got = game.solve(board, board, aux);
        if (got === undefined || !got.ok) throw new Error("spanning: no solve");
        const answered = game.executeMove(board, got.move);
        const lines = spansOf(spanning, board).list.filter(
          (s) => answered.values[s.edges[0]] > 1,
        ).length;
        // A connected board with as many lines as islands has a loop.
        if (lines >= (board.dealt as spanning.Dealt).number.at.length) closed++;
      }
      return closed;
    };
    expect(loops([])).toBeGreaterThan(0);
    expect(loops(["no loops"])).toBe(0);
  });

  it("writes an island's number past nine as a letter", () => {
    const p = paramsOf(5, 3, 0, { maxb: 4 });
    // The top middle island takes ten lines: four each side, two down.
    const desc = "4aAa4g2b";
    expect(loadVerdict(game, p, desc)).toBeNull();
    const board = game.newState(p, desc);
    expect((board.dealt as spanning.Dealt).number.v[1]).toBe(10);
    expect(
      encodeDesc(
        spanning,
        spanning.deal,
        spaceOf(spanning, board),
        board.dealt as spanning.Dealt,
      ),
    ).toBe(desc);
  });
});

const TS = 24;
const BORDER = 4;
/** Islands at the corners, as `corners()`, by ID. */
const CORNERS = "4a3c3a2";
const P3 = paramsOf(3, 3);
const at = (c: number, w = 3): Point => ({
  x: BORDER + (c % w) * TS + TS / 2,
  y: BORDER + Math.floor(c / w) * TS + TS / 2,
});
const fresh = () => game.newState(P3, CORNERS);
const ds = () => game.newDrawState(fresh(), TS);

/** The move a drag from square `a` to square `b` makes on `board`. */
const dragged = (a: number, b: number, board = fresh(), right = false) => {
  const ui = game.newUi(board);
  const d = ds();
  game.interpretMove(board, ui, d, at(a), right ? RIGHT_BUTTON : LEFT_BUTTON);
  game.interpretMove(board, ui, d, at(b), right ? RIGHT_DRAG : LEFT_DRAG);
  return game.interpretMove(board, ui, d, at(b), right ? RIGHT_RELEASE : LEFT_RELEASE);
};
/** `board` with each drag played. */
const played = (...drags: (readonly [number, number, boolean?])[]) =>
  drags.reduce((board, [a, b, right]) => {
    const move = dragged(a, b, board, right);
    if (move === null || move === UI_UPDATE) throw new Error(`no move ${a}-${b}`);
    return game.executeMove(board, move as never);
  }, fresh());

describe("a fill board of spans, played", () => {
  it("draws one more line a drag, then takes the line off", () => {
    const top = lineOf(fresh(), TOP);
    expect(dragged(0, 2)).toEqual({ set: top.flatMap((e) => [e, 2]) });
    expect(dragged(2, 0, played([0, 2]))).toEqual({
      set: top.flatMap((e) => [e, 3]),
    });
    expect(dragged(0, 2, played([0, 2], [0, 2]))).toEqual({
      set: top.flatMap((e) => [e, 0]),
    });
    // Toward no island.
    expect(dragged(0, 1, fresh())).toEqual({ set: top.flatMap((e) => [e, 2]) });
  });

  it("lowers a line's limit with the right button: one, none, lifted", () => {
    const top = lineOf(fresh(), TOP);
    const stored = (n: number) => ({ limit: top.flatMap((e) => [e, n]) });
    expect(dragged(0, 2, fresh(), true)).toEqual(stored(2));
    expect(dragged(0, 2, played([0, 2, true]), true)).toEqual(stored(1));
    expect(dragged(0, 2, played([0, 2, true], [0, 2, true]), true)).toEqual(stored(0));
    // A crossed line takes none.
    expect(dragged(0, 2, played([0, 2, true], [0, 2, true]))).toBe(UI_UPDATE);
    // No limit goes under the lines drawn.
    expect(dragged(0, 2, played([0, 2], [0, 2]), true)).toBe(UI_UPDATE);
    // Under a line drawn, the limit stops at it and wraps to none.
    expect(dragged(0, 2, played([0, 2], [0, 2, true]), true)).toEqual(stored(0));
  });

  it("marks an island done on a click, which locks its lines", () => {
    const board = fresh();
    const ui = game.newUi(board);
    game.interpretMove(board, ui, ds(), at(0), LEFT_BUTTON);
    expect(game.interpretMove(board, ui, ds(), at(0), LEFT_RELEASE)).toEqual({
      type: "done",
      kind: "number",
      k: 0,
    });
    const locked = game.executeMove(board, { type: "done", kind: "number", k: 0 });
    expect(dragged(0, 2, locked)).toBe(UI_UPDATE);
  });

  it("draws nothing for a drag the board changed under", () => {
    const board = fresh();
    const ui = game.newUi(board);
    game.interpretMove(board, ui, ds(), at(0), LEFT_BUTTON);
    game.interpretMove(board, ui, ds(), at(2), LEFT_DRAG);
    expect(cancelDrags(ui)).toBe(1);
    expect(game.interpretMove(board, ui, ds(), at(2), LEFT_RELEASE)).toBe(UI_UPDATE);
  });

  const press = (board: Board, ui: ReturnType<typeof game.newUi>, button: number) =>
    game.interpretMove(board, ui, ds(), { x: 0, y: 0 }, button);

  it("walks the islands with the arrows and draws from the keyboard", () => {
    const board = fresh();
    const ui = game.newUi(board);
    expect([ui.cursor.x, ui.cursor.y]).toEqual([0, 0]);
    press(board, ui, CURSOR_RIGHT);
    expect([ui.cursor.x, ui.cursor.y]).toEqual([2, 0]);
    press(board, ui, CURSOR_SELECT);
    expect(press(board, ui, CURSOR_DOWN)).toEqual({
      set: lineOf(board, RIGHT).flatMap((e) => [e, 2]),
    });
    expect(press(board, ui, CURSOR_DOWN | MOD_CTRL)).toEqual({
      set: lineOf(board, RIGHT).flatMap((e) => [e, 2]),
    });
    expect(press(board, ui, CURSOR_DOWN | MOD_SHFT)).toEqual({
      limit: lineOf(board, RIGHT).flatMap((e) => [e, 2]),
    });
    expect(press(board, ui, CURSOR_SELECT2)).toEqual({
      type: "done",
      kind: "number",
      k: 1,
    });
    // Its number jumps to the nearest island showing it.
    press(board, ui, "4".charCodeAt(0));
    expect([ui.cursor.x, ui.cursor.y]).toEqual([0, 0]);
  });

  // Four lines, each a bar on the square between and half of one at each end.
  it("shows where a line could go when G is pressed", () => {
    const frame = (presses: readonly number[]) =>
      renderScenario({ game, id: `3x3:${CORNERS}`, presses }).recording.ops.length;
    expect(frame(["g".charCodeAt(0)])).toBe(frame([]) + 12);
  });

  const ops = (moves: readonly object[] = [], prefs = {}) =>
    renderScenario({
      game,
      id: `3x3:${CORNERS}`,
      moves: moves as never,
      preferences: prefs,
      settle: true,
    }).recording.ops;
  /** The fill of the face of the island on square `c`. */
  const face = (list: ReturnType<typeof ops>, c: number) =>
    list
      .flatMap((o) => (o.op === "circle" ? [o] : []))
      .filter((o) => o.cx === at(c).x && o.cy === at(c).y)
      .at(-1)?.fillRgb;
  const texts = (list: ReturnType<typeof ops>) =>
    list.flatMap((o) => (o.op === "text" ? [o.text] : []));

  it("lifts an island with all its lines, unless told not to", () => {
    const top = lineOf(fresh(), TOP);
    const left = lineOf(fresh(), LEFT);
    const move = [{ set: [...top, ...left].flatMap((e) => [e, 3]) }];
    expect(face(ops(move), 0)).not.toBe(face(ops(move), 8));
    const off = ops(move, { "auto-mark-complete": false });
    expect(face(off, 0)).toBe(face(off, 8));
  });

  it("writes a limit under the most on its line", () => {
    const top = lineOf(fresh(), TOP);
    expect(texts(ops())).not.toContain("≤1");
    expect(texts(ops([{ limit: top.flatMap((e) => [e, 2]) }]))).toContain("≤1");
  });

  it("counts the islands still short of their lines", () => {
    const board = played([0, 2], [0, 2], [0, 6], [0, 6]);
    expect(statusAt(game, board, game.newUi(board))).toBe("Clues left: 3");
  });

  it("writes the board as text with its lines", () => {
    const board = played([0, 2], [0, 2], [2, 8], [6, 8, true], [6, 8, true]);
    expect(game.textFormat?.(board)).toBe("4=3\n..|\n3~2\n");
  });
});

describe("a fill board of spans, hinted", () => {
  const id = `3x3:${CORNERS}`;
  const hinted = (moves: readonly object[] = []) =>
    renderScenario({ game, id, moves: moves as never, showHint: true });

  it("draws the lines its firings force, to the end", () => {
    const midend = new Midend(game);
    expect(midend.newGameFromId(id)).toBeNull();
    const said: string[] = [];
    for (let i = 0; i < 12 && midend.hint() === null; i++) {
      said.push(midend.activeHintStep()?.explanation ?? "");
      expect(midend.executeHint()).toBeNull();
      midend.timer(10);
    }
    expect(midend.formatAsText()).toBe('4=3\n".|\n3-2\n');
    expect(said[0]).toContain("This 4");
  });

  /** The first step of the plan from the empty board, and one of its lines. */
  const first = () => {
    const { hint } = hinted();
    if (hint?.move === undefined) throw new Error("no hint");
    const step = { ...hint, move: hint.move } as HintStep<FillMove, FillHint, string>;
    const [want] = (step.highlights as SpansHighlights).targets;
    return { step, want, span: spansOf(spanning, fresh()).list[want.span] };
  };
  const set = (edges: readonly number[], n: number) => ({
    set: edges.flatMap((e) => [e, n + 1]),
  });

  it("keeps a step the player makes a drag at a time", () => {
    const { step, want, span } = first();
    expect(want.lines).toBe(2);
    const board = fresh();
    expect(game.hint.keepTrack(set(span.edges, 1), step, board)).toBe("onTrack");
    const one = game.executeMove(board, set(span.edges, 1));
    expect(game.hint.keepTrack(set(span.edges, 2), step, one)).not.toBe("off");
  });

  it("ends a plan the player marks a short island done under", () => {
    const { step } = first();
    const board = fresh();
    const done = { type: "done", kind: "number", k: 0 } as const;
    // Its lines are locked, whichever step of the plan would draw them.
    const elsewhere = { ...step, highlights: { targets: [], joins: [] } };
    expect(game.hint.keepTrack(done, elsewhere, board)).toBe("off");
    // Taking the mark off again locks nothing.
    const marked = game.executeMove(board, done);
    expect(game.hint.keepTrack(done, elsewhere, marked)).toBe("onTrack");
  });

  it("leaves a step the player goes against", () => {
    const { step, span } = first();
    const limit = { limit: span.edges.flatMap((e) => [e, 1]) };
    expect(game.hint.keepTrack(limit, step, fresh())).toBe("off");
  });

  it("reaches what a step asks by dragging", () => {
    const { step, span } = first();
    const ui = game.newUi(fresh());
    const drags = game.hint.play.gesture?.(fresh(), ui, ds(), step.move, step);
    expect(drags?.length).toBeGreaterThanOrEqual(2);
    expect(span.edges.length).toBeGreaterThan(0);
  });

  it("rings the line a step asks about", () => {
    const { recording } = hinted();
    expect(recording.ops.filter((o) => o.op === "ring").length).toBeGreaterThan(0);
  });
});
