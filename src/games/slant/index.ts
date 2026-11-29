/**
 * Slant — native TS port of `slant.c` (Gokigen Naname). Fill every square
 * with a `/` or `\` diagonal so each vertex clue counts its incident
 * diagonals and no closed loop forms.
 *
 * Left-click cycles a square blank → `\` → `/` → blank; right-click the
 * reverse (swappable via the mouse-button-order preference); `\`, `/` and
 * backspace place directly at the keyboard cursor.
 *
 * **Notes mode** (`ui.pencilMode`, toggled by the collection's Marks key and
 * the app's bare `P`) marks two squares that share a side as slanting alike:
 * a tap toggles the mark on the side nearest it, and Enter pins a square and
 * then toggles the mark between it and a neighbor.
 */

import { fromCoord } from "../../engine/board/geometry.ts";
import {
  DOWN,
  type EdgeLayout,
  edgeAt,
  edgeBetween,
  edgeMiddle,
  isHorizontal,
  pointAtSide,
  RIGHT,
  squareEdges,
} from "../../engine/board/square-edges.ts";
import type { DifficultyContract } from "../../engine/contract/difficulty.ts";
import type { Game, SolveResult, UiUpdate } from "../../engine/contract/game.ts";
import { UI_UPDATE } from "../../engine/contract/game.ts";
import { PUZZLE_NOT_REASONABLE } from "../../engine/contract/hint-refusal.ts";
import { NO_SOLUTION } from "../../engine/contract/solve-failure.ts";
import type { Point } from "../../engine/contract/types.ts";
import { transposeDimensions } from "../../engine/game-id/params.ts";
import { drawnAs, rulesCallouts, squareAt } from "../../engine/hint/callouts.ts";
import { click, key, type PointerAction } from "../../engine/input/hint-gesture.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  hideCursor,
  isCancelKey,
  isEraseKey,
  isMouseDrag,
  LEFT_BUTTON,
  newCursor,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  showCursor,
  stripModifiers,
} from "../../engine/input/pointer.ts";
import {
  beginSweep,
  dragMarkVerbs,
  ERASE_KEYS,
  interpretTargetVerbs,
  squareGrid,
  sweepTo,
  type TargetVerbs,
  verbGesture,
} from "../../engine/input/target-verb.ts";
import { registerGame } from "../../engine/midend/registry.ts";
import { newDesc } from "./generator.ts";
import {
  SLANT_RUNGS,
  type SlantHint,
  type SlantRung,
  slantHint,
  slantHintKeepTrack,
  slantJudgeMove,
} from "./hint.ts";
import { CLUE } from "./hint-marks.ts";
import {
  border,
  colors,
  computeSize,
  newDrawState,
  PREFERRED_TILE_SIZE,
  redraw,
  type SlantDrawState,
} from "./render.ts";
import {
  rules,
  SOLVE_IMPOSSIBLE,
  SOLVE_UNIQUE,
  slantSolve,
  solveFromClues,
  status,
} from "./solver.ts";
import {
  ALIKE_DOWN,
  ALIKE_RIGHT,
  type AlikeDir,
  alikeBit,
  decodeParams,
  defaultParams,
  encodeParams,
  executeMove,
  menu,
  newState,
  paramConfig,
  type SlantMistake,
  type SlantMove,
  type SlantParams,
  type SlantState,
  type SlantUi,
  type Slash,
  textFormat,
} from "./state.ts";

function newUi(_state: SlantState): SlantUi {
  return {
    cursor: newCursor(),
    pencilMode: false,
    pin: null,
    swapButtons: false,
    fadeGrounded: false,
  };
}

const KEY_BACKSLASH = 92;
const KEY_SLASH = 47;

/** Cycle a square's value: left-click runs blank→`\`→`/`→blank
 * ("clockwise"), right-click the reverse. */
function cycle(current: number, clockwise: boolean): Slash {
  const v = clockwise ? current - 1 : current + 1;
  if (v < -1) return 1;
  if (v > 1) return -1;
  return v as Slash;
}

/** Cycle square `{ x, y }` one way round; the **Mouse button order**
 * preference swaps which way each button goes, and Enter and Space with them,
 * since each does what its button does. */
const cycleAt =
  (clockwise: boolean) =>
  (s: SlantState, { x, y }: Point, ui: SlantUi): SlantMove => ({
    type: "set",
    x,
    y,
    v: cycle(s.soln[y * s.w + x], clockwise !== ui.swapButtons),
  });

/** Draw `v` in square `{ x, y }` outright, or nothing if it is there already. */
const setTo =
  (v: Slash) =>
  (s: SlantState, { x, y }: Point): SlantMove | null =>
    s.soln[y * s.w + x] === v ? null : { type: "set", x, y, v };

const targetVerbs: TargetVerbs<SlantState, SlantUi, SlantDrawState, Point, SlantMove> =
  {
    geometry: squareGrid({ size: (s) => s, border }),
    primary: {
      does: "cycle it through `\\`, `/` and empty",
      apply: cycleAt(true),
    },
    secondary: {
      does: "cycle it the other way, through `/`, `\\` and empty",
      apply: cycleAt(false),
    },
    keyOnly: [
      {
        does: "draw a `\\` in the square under the cursor",
        keys: [{ codes: [KEY_BACKSLASH], name: "`\\`" }],
        apply: setTo(-1),
        pointer: { kind: "cycle", button: "primary" },
      },
      {
        does: "draw a `/` in it",
        keys: [{ codes: [KEY_SLASH], name: "`/`" }],
        apply: setTo(1),
        pointer: { kind: "cycle", button: "primary" },
      },
      {
        does: "empty it",
        keys: ERASE_KEYS,
        apply: setTo(0),
        pointer: { kind: "cycle", button: "primary" },
      },
    ],
    sweep: { holds: (s, { x, y }) => s.soln[y * s.w + x] },
  };

function interpretMove(
  state: SlantState,
  ui: SlantUi,
  ds: SlantDrawState,
  p: Point,
  rawButton: number,
): SlantMove | null | UiUpdate {
  const button = stripModifiers(rawButton);
  const { w, h } = state;

  if (button === PENCIL_MODE_BUTTON) {
    ui.pencilMode = !ui.pencilMode;
    ui.pin = null;
    return UI_UPDATE;
  }

  // Notes mode: a tap marks the side of the square it lands nearest, and the
  // keyboard pins one square and marks toward a neighbor. The model's verbs
  // are the lines, so notes are an arm of their own.
  if (ui.pencilMode && (button === LEFT_BUTTON || button === RIGHT_BUTTON)) {
    const ts = ds.tileSize;
    const x = fromCoord(p.x, ts, border(ts));
    const y = fromCoord(p.y, ts, border(ts));
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    hideCursor(ui.cursor);
    const e = aimedEdge(state, ds, p);
    if (e === null) return null;
    // Either button marks, so the drag is opened as the one it declares.
    beginSweep(markDrag, state, ui, e, LEFT_BUTTON, p, true);
    return markDrag.primary.apply(state, e, ui);
  }
  if (ui.pencilMode && isMouseDrag(button)) return sweepTo(markDrag, state, ui, ds, p);
  if (ui.pencilMode && (button === CURSOR_SELECT || button === CURSOR_SELECT2)) {
    if (showCursor(ui.cursor)) return UI_UPDATE;
    const { x, y } = ui.cursor;
    const pin = ui.pin;
    if (pin !== null && Math.abs(pin.x - x) + Math.abs(pin.y - y) === 1) {
      ui.pin = null;
      const g = squareEdges(w, h);
      return toggleMark(state, edgeBetween(g, pin.y * w + pin.x, y * w + x));
    }
    ui.pin = pin !== null && pin.x === x && pin.y === y ? null : { x, y };
    return UI_UPDATE;
  }

  // Escape; the erase keys empty the square through the model.
  if (isCancelKey(button) && !isEraseKey(button) && ui.pin !== null) {
    ui.pin = null;
    return UI_UPDATE;
  }

  return interpretTargetVerbs(targetVerbs, state, ui, ds, p, rawButton);
}

/** The board's pixel layout, as `engine/board/square-edges.ts` aims at an edge in
 * it. */
const layout = (ds: SlantDrawState): EdgeLayout => ({
  tile: ds.tileSize,
  border: border(ds.tileSize),
});

/** The mark on edge `e`, as `alike` stores it: on its first square, toward
 * the right or below. */
function markOn(state: SlantState, e: number): { x: number; y: number; dir: AlikeDir } {
  const g = squareEdges(state.w, state.h);
  const i = g.a[e];
  return {
    x: i % state.w,
    y: Math.floor(i / state.w),
    dir: isHorizontal(g, e) ? "right" : "down",
  };
}

/** The edge a notes-mode press at `p` marks: the side of its square it lies
 * nearest, with no still middle, since the diagonals cut a square into four
 * triangles, one per side. */
const aimedEdge = (state: SlantState, ds: SlantDrawState, p: Point): number | null =>
  edgeAt(squareEdges(state.w, state.h), layout(ds), p, 0);

/** Toggle the mark on edge `e`. */
function toggleMark(state: SlantState, e: number): SlantMove {
  const mark = markOn(state, e);
  const on = (state.alike[mark.y * state.w + mark.x] & alikeBit(mark.dir)) === 0;
  return { type: "alike", ...mark, on };
}

/** Notes mode's mark between two squares, which a drag across more sides
 * repeats, each taken near its middle. */
export const markDrag = dragMarkVerbs<
  SlantState,
  SlantUi,
  SlantDrawState,
  number,
  SlantMove
>({
  noun: "side",
  target: aimedEdge,
  apply: toggleMark,
  pointAt: (state, ds, e) => edgeMiddle(squareEdges(state.w, state.h), layout(ds), e),
  sweep: {
    holds(state, e) {
      const { x, y, dir } = markOn(state, e);
      return state.alike[y * state.w + x] & alikeBit(dir) ? 1 : 0;
    },
    within: (ds) => ds.tileSize * 0.3,
  },
});

function solve(
  orig: SlantState,
  _curr: SlantState,
  aux?: string,
): SolveResult<SlantMove> {
  if (aux && aux.length === orig.w * orig.h) {
    return { ok: true, move: { type: "solve", grid: aux } };
  }
  const result = solveFromClues(orig.w, orig.h, orig.clues);
  if ("error" in result) {
    return {
      ok: false,
      error: result.error === "impossible" ? NO_SOLUTION : PUZZLE_NOT_REASONABLE,
    };
  }
  const grid = Array.from(result.soln, (s) => (s < 0 ? "\\" : "/")).join("");
  return { ok: true, move: { type: "solve", grid } };
}

/** Generated boards are uniquely solvable by the full solver: re-solve the
 * clues and flag every placed diagonal, and every same-slant mark, that
 * contradicts the unique solution. Blank squares are never mistakes; a
 * non-uniquely-solvable (hand-typed) board degrades to "no detectable
 * mistakes". */
function findMistakes(state: SlantState): readonly SlantMistake[] {
  const { w, h } = state;
  const result = solveFromClues(w, h, state.clues);
  if ("error" in result) return [];
  const sol = result.soln;
  const out: SlantMistake[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const s = state.soln[i];
      if (s !== 0 && s !== sol[i]) out.push({ x, y });
      const marks = state.alike[i];
      if (marks & ALIKE_RIGHT && sol[i] !== sol[i + 1])
        out.push({ x, y, dir: "right" });
      if (marks & ALIKE_DOWN && sol[i] !== sol[i + w]) out.push({ x, y, dir: "down" });
    }
  }
  return out;
}

const difficulty: DifficultyContract<SlantParams> = {
  solveAtCap: (p, desc, cap) => {
    const s = newState(p, desc);
    const soln = new Int8Array(s.w * s.h);
    const ret = slantSolve(s.w, s.h, s.clues, soln, cap);
    if (ret === SOLVE_UNIQUE) return "solved";
    return ret === SOLVE_IMPOSSIBLE ? "impossible" : "unsolved";
  },
};

export const slantGame: Game<
  SlantParams,
  SlantState,
  SlantMove,
  SlantUi,
  SlantDrawState,
  SlantMistake,
  SlantHint,
  SlantRung
> = {
  id: "slant",

  defaultParams,
  menu,
  encodeParams,
  decodeParams,
  transposeParams: transposeDimensions(),
  paramConfig,

  newDesc,
  newState,
  newUi,

  targetVerbs,
  interpretMove,
  executeMove,
  status,
  rules,
  callouts: rulesCallouts(rules, {
    point: drawnAs(CLUE, (k, s) => squareAt(k, { w: s.w + 1 })),
  }),

  solve,
  difficulty,
  findMistakes,
  clearMistakes: (_state, mistakes) =>
    mistakes.map(
      ({ x, y, dir }): SlantMove =>
        dir === undefined
          ? { type: "set", x, y, v: 0 }
          : { type: "alike", x, y, dir, on: false },
    ),
  hint: {
    plan: slantHint,
    judgeMove: slantJudgeMove,
    marks: {
      roles: {
        ring: "what the step decides: the squares a clue forces, all ringed together because they share its reason, or the same-slant mark to put down, drawn in the hint color. The sentence says which way a square must slant.",
        outline:
          "what the step reasons from: the clues it reads, drawn in the hint color; the diagonals already around them, the chain a loop would close or the pairs along a line of 2s; the marks it relies on; and a square already drawn that a mark ties the ringed one to.",
      },
    },
    rungs: SLANT_RUNGS,
    keepTrack: slantHintKeepTrack,
    gesture: (s, ui, ds, m): PointerAction[] => {
      if (m.type === "set") {
        // Each button cycles the three states its own way round, so one of them
        // reaches the step's line in one press, whichever way the buttons are
        // swapped.
        const at = { x: m.x, y: m.y };
        const left = targetVerbs.primary.apply(s, at, ui);
        const reaches =
          typeof left === "object" && left?.type === "set" && left.v === m.v;
        const press = verbGesture(
          targetVerbs,
          s,
          ds,
          ui,
          [at],
          reaches ? "primary" : "secondary",
        );
        // In notes mode the same press marks a side instead.
        if (!ui.pencilMode) return press;
        return [key(PENCIL_MODE_BUTTON), ...press, key(PENCIL_MODE_BUTTON)];
      }
      if (m.type !== "alike") throw new Error("slant: a hint never solves");
      // A notes-mode tap marks the side of its square it lands nearest: here,
      // the one facing the square below or to the right.
      const g = squareEdges(s.w, s.h);
      const i = m.y * s.w + m.x;
      const tap = click(
        pointAtSide(g, layout(ds), { cell: i, dir: m.dir === "right" ? RIGHT : DOWN }),
      );
      if (ui.pencilMode) return [tap];
      return [key(PENCIL_MODE_BUTTON), tap, key(PENCIL_MODE_BUTTON)];
    },
  },

  textFormat,

  prefs: [
    {
      kw: "left-button",
      name: "Mouse button order",
      type: "choices",
      choices: ["Left \\, right /", "Left /, right \\"],
      get: (ui) => (ui.swapButtons ? 1 : 0),
      set: (ui, v) => {
        ui.swapButtons = v === 1;
      },
    },
    {
      kw: "fade-grounded",
      name: "Fade grounded components",
      type: "boolean",
      get: (ui) => ui.fadeGrounded,
      set: (ui, v) => {
        ui.fadeGrounded = v;
      },
    },
  ],

  colors,
  preferredTileSize: PREFERRED_TILE_SIZE,
  computeSize,
  newDrawState,
  redraw,
};

registerGame(slantGame);
