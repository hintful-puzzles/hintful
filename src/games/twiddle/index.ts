/**
 * Twiddle: a grid of numbered tiles, where one click rotates an `n×n`
 * subsquare 90°. Solved when the numbers read in non-decreasing row-major
 * order (and, when orientable, every tile is upright). Port of upstream
 * `twiddle.c`, holding numbers and orientations in separate arrays rather
 * than its packed `value*4 + orient`.
 */

import { fromCoord } from "../../engine/board/geometry.ts";
import { mkhighlight } from "../../engine/color/color-mkhighlight.ts";
import { assertNever } from "../../engine/contract/assert-never.ts";
import { type Game, UI_UPDATE, type UiUpdate } from "../../engine/contract/game.ts";
import type { Color, Point } from "../../engine/contract/types.ts";
import { modifierItem } from "../../engine/game-id/modifier.ts";
import {
  dimensionParamConfig,
  numberItem,
  transposeDimensions,
} from "../../engine/game-id/params.ts";
import { rulesetItem } from "../../engine/game-id/ruleset.ts";
import { byIndex, positionCallouts } from "../../engine/hint/callouts.ts";
import { MOD_MASK, MOD_NUM_KEYPAD, newCursor } from "../../engine/input/pointer.ts";
import {
  interpretTargetVerbs,
  squareGrid,
  type TargetVerbs,
} from "../../engine/input/target-verb.ts";
import { registerGame } from "../../engine/midend/registry.ts";
import { nothingToDeduce } from "../../engine/solve/hint-finishes.ts";
import { hint, hintKeepTrack, TWIDDLE_RUNGS, type TwiddleRung } from "./hint.ts";
import { TILE } from "./kinds.ts";
import {
  animLength,
  border,
  buildColors,
  COL_HIGHLIGHT,
  COL_HIGHLIGHT_GENTLE,
  COL_LOWLIGHT,
  COL_LOWLIGHT_GENTLE,
  computeSize,
  newDrawState,
  PREFERRED_TILE_SIZE,
  redraw,
  type TwiddleDrawState,
} from "./render.ts";
import {
  decodeParams,
  defaultParams,
  encodeParams,
  hasNoSolution,
  menu,
  newDesc,
  newState,
  positionOf,
  rulesOf,
  status,
  type TwiddleMove,
  type TwiddleParams,
  type TwiddleState,
  type TwiddleUi,
  textFormat,
  turnOf,
  validateParams,
} from "./state.ts";

// Char codes for the corner-rotation keys.
const KEY_a = 0x61;
const KEY_A = 0x41;
const KEY_b = 0x62;
const KEY_B = 0x42;
const KEY_c = 0x63;
const KEY_C = 0x43;
const KEY_d = 0x64;
const KEY_D = 0x44;

// --- ui ---------------------------------------------------------------

function newUi(_state: TwiddleState): TwiddleUi {
  return { cursor: newCursor(), hoverBlock: null };
}

// --- input ------------------------------------------------------------

function rotateMove(x: number, y: number, dir: 1 | -1): TwiddleMove {
  return { type: "rotate", x, y, dir };
}

/** A target is a block, named by its top-left square: the cursor moves over the
 * `(w-n+1) × (h-n+1)` block origins, and a click lands on the block whose
 * *center* it is nearest, which is why the inset grows by (n-1) half-tiles. */
const blockGrid = squareGrid<TwiddleState, TwiddleDrawState>({
  size: (s) => ({ w: s.w - s.n + 1, h: s.h - s.n + 1 }),
  border: (ts, s) => border(ts) + ((s.n - 1) * ts) / 2,
});

/** The block a point on the board turns: the one whose center is nearest,
 * among those holding the square under it. Every square answers; a point off
 * the squares is no target. Upstream answered only within a tile of a block's
 * center, which left most of a board of 3×3 blocks dead to a click. */
function blockAt(s: TwiddleState, ds: TwiddleDrawState, p: Point): Point | null {
  const ts = ds.tileSize;
  const b = border(ts);
  if (p.x < b || p.y < b || p.x >= b + s.w * ts || p.y >= b + s.h * ts) return null;
  const inset = b + ((s.n - 1) * ts) / 2;
  const along = (v: number, size: number) =>
    Math.min(Math.max(fromCoord(v, ts, inset), 0), size - s.n);
  return { x: along(p.x, s.w), y: along(p.y, s.h) };
}

const targetVerbs: TargetVerbs<
  TwiddleState,
  TwiddleUi,
  TwiddleDrawState,
  Point,
  TwiddleMove
> = {
  geometry: {
    ...blockGrid,
    pointerTarget: (s, ds, p) => blockAt(s, ds, p),
    noun: "block",
  },
  primary: {
    does: "rotate it anticlockwise",
    apply: (_s, { x, y }) => rotateMove(x, y, 1),
  },
  secondary: {
    does: "rotate it clockwise",
    apply: (_s, { x, y }) => rotateMove(x, y, -1),
  },
};

/** Outline the block a click would turn while the mouse is over the board.
 * Null when it has not changed, so a sweep within one block repaints nothing. */
function hover(
  state: TwiddleState,
  ui: TwiddleUi,
  ds: TwiddleDrawState,
  p: Point | null,
): UiUpdate | null {
  const next = p === null ? null : blockAt(state, ds, p);
  const was = ui.hoverBlock;
  if (next?.x === was?.x && next?.y === was?.y) return null;
  ui.hoverBlock = next;
  return UI_UPDATE;
}

function interpretMove(
  state: TwiddleState,
  ui: TwiddleUi,
  ds: TwiddleDrawState,
  p: Point,
  rawButton: number,
): TwiddleMove | null | UiUpdate {
  return (
    fixedBlockKey(state, rawButton) ??
    interpretTargetVerbs(targetVerbs, state, ui, ds, p, rawButton)
  );
}

/**
 * The keys that turn a block wherever the cursor is: letters a–d and numpad
 * 7/9/1/3 turn a corner block (a capital turns it back); numpad 8/2/4/6/5 turn
 * the block exactly midway along an edge, or at the center, when there is one.
 */
function fixedBlockKey(state: TwiddleState, rawButton: number): TwiddleMove | null {
  const { w, h, n } = state;
  // Every modifier but the numpad bit (so not `stripModifiers`): the keypad
  // rotations need it.
  const button = rawButton & (~MOD_MASK | MOD_NUM_KEYPAD);
  if (button === KEY_a || button === KEY_A || button === (MOD_NUM_KEYPAD | 0x37)) {
    return rotateMove(0, 0, button === KEY_A ? -1 : 1);
  }
  if (button === KEY_b || button === KEY_B || button === (MOD_NUM_KEYPAD | 0x39)) {
    return rotateMove(w - n, 0, button === KEY_B ? -1 : 1);
  }
  if (button === KEY_c || button === KEY_C || button === (MOD_NUM_KEYPAD | 0x31)) {
    return rotateMove(0, h - n, button === KEY_C ? -1 : 1);
  }
  if (button === KEY_d || button === KEY_D || button === (MOD_NUM_KEYPAD | 0x33)) {
    return rotateMove(w - n, h - n, button === KEY_D ? -1 : 1);
  }
  if (button === (MOD_NUM_KEYPAD | 0x38) && (w - n) % 2 === 0) {
    return rotateMove((w - n) / 2, 0, 1);
  }
  if (button === (MOD_NUM_KEYPAD | 0x32) && (w - n) % 2 === 0) {
    return rotateMove((w - n) / 2, h - n, 1);
  }
  if (button === (MOD_NUM_KEYPAD | 0x34) && (h - n) % 2 === 0) {
    return rotateMove(0, (h - n) / 2, 1);
  }
  if (button === (MOD_NUM_KEYPAD | 0x36) && (h - n) % 2 === 0) {
    return rotateMove(w - n, (h - n) / 2, 1);
  }
  if (button === (MOD_NUM_KEYPAD | 0x35) && (w - n) % 2 === 0 && (h - n) % 2 === 0) {
    return rotateMove((w - n) / 2, (h - n) / 2, 1);
  }

  return null;
}

// --- move execution ---------------------------------------------------

export function executeMove(from: TwiddleState, move: TwiddleMove): TwiddleState {
  if (move.type === "solve") {
    // Sort the numbers and clear the orientations. Solve counts as one move;
    // that the solver was used is the engine's to say.
    return {
      ...from,
      numbers: Int32Array.from(from.numbers).sort(),
      orient: new Int32Array(from.numbers.length),
      moveCount: from.moveCount + 1,
    };
  }
  if (move.type !== "rotate") return assertNever(move, "twiddle: executeMove");

  // The move names its block by a square, which must be on the board for the
  // description's turn to name the same block.
  const { w, h } = from;
  const rules = rulesOf(from);
  const turn = turnOf(w, move.x, move.y, move.dir);
  const onBoard = move.x >= 0 && move.x < w && move.y >= 0 && move.y < h;
  if (!onBoard || !rules.legal(positionOf(from), turn)) {
    throw new Error(`Illegal twiddle rotation at (${move.x}, ${move.y})`);
  }
  const after = rules.play(positionOf(from), turn);

  return {
    ...from,
    numbers: after.value,
    orient: after.turn,
    moveCount: from.moveCount + 1,
    lastX: move.x,
    lastY: move.y,
    lastR: move.dir,
  };
}

// --- status bar -------------------------------------------------------

function statusbarText(state: TwiddleState, _ui: TwiddleUi): string {
  let s = `Moves: ${state.moveCount}`;
  if (state.movetarget) s += ` (target ${state.movetarget})`;
  return s;
}

// --- colors ----------------------------------------------------------

function colors(defaultBackground: Color): Color[] {
  const { background, highlight, lowlight } = mkhighlight(defaultBackground);
  return buildColors(background, highlight, lowlight);
}

// --- Game object ------------------------------------------------------

export const twiddleGame: Game<
  TwiddleParams,
  TwiddleState,
  TwiddleMove,
  TwiddleUi,
  TwiddleDrawState,
  unknown,
  unknown,
  TwiddleRung
> = {
  id: "twiddle",

  defaultParams,
  menu,
  encodeParams,
  decodeParams,
  validateParams,
  transposeParams: transposeDimensions(),
  paramConfig: [
    ...dimensionParamConfig<TwiddleParams>({
      doc: "Size of the grid in squares. Neither may be smaller than the rotating block.",
    }),
    numberItem<TwiddleParams>("rotating-block-size", "Rotating block size", "n", {
      doc: "How many squares wide the block you turn is. A block of even size turns about the corner point at its center, and an odd one about its center square; that is where you click.",
      bounds: { min: 2 },
      label: {
        slot: "tail",
        words: (p) => (p.n === 2 ? null : `rotating ${p.n}x${p.n} blocks`),
      },
    }),
    // Each keeps the other's techniques, so rows only is a ruleset and not a
    // rule added.
    rulesetItem<TwiddleParams>(
      [
        { name: "Standard", rule: "Every square carries a number of its own." },
        {
          name: "Rows only",
          rule: "The squares of a row all carry the row's number, so it doesn't matter which of them goes where in it.",
        },
      ],
      {
        get: (p) => (p.rowsonly ? 1 : 0),
        set: (p, i) => {
          p.rowsonly = i === 1;
        },
      },
    ),
    modifierItem<TwiddleParams>({
      kw: "orientation-matters",
      name: "Orientation matters",
      type: "boolean",
      when: true,
      words: "orientable",
      slot: "kind",
      rule: "each square turns with its block, and must also end up the right way round.",
      get: (p) => p.orientable,
      set: (p, v) => {
        p.orientable = v;
      },
    }),
    numberItem<TwiddleParams>(
      "number-of-shuffling-moves",
      "Number of shuffling moves",
      "movetarget",
      {
        doc: "How many random turns shuffle the grid. At 0 the game chooses a long shuffle; any other number shuffles exactly that many turns, and the status bar shows that number as your target beside the count of your moves.",
        bounds: { min: 0 },
        label: {
          slot: "tail",
          words: (p) => (p.movetarget === 0 ? null : `${p.movetarget} shuffles`),
        },
      },
    ),
  ],

  newDesc,
  newState,
  newUi,

  targetVerbs,
  interpretMove,
  hover,
  executeMove,
  finishesByDeduction: nothingToDeduce,
  status,
  notApplicable: {
    findMistakes:
      "Every arrangement of the tiles is a step on the way to the answer, so no move can be wrong, only longer.",
  },

  solve: () => ({ ok: true, move: { type: "solve" } }),
  hasNoSolution,
  callouts: positionCallouts(rulesOf, positionOf, { cell: byIndex(TILE) }),
  hint: {
    plan: hint,
    rungs: TWIDDLE_RUNGS,
    marks: {
      roles: {
        ring: "what the step decides: the block to turn, ringed at its pivot, with an arrow the way it turns.",
        outline: "the tile the step is working on.",
        stripes:
          "finished tiles that a turn of a run lifts out of place, or that come back on it.",
      },
    },
    keepTrack: hintKeepTrack,
    targets: (_s, m) => (m.type === "rotate" ? [{ x: m.x, y: m.y }] : []),
  },

  textFormat,
  statusbarText,

  colors,
  // The two cursor slots hold one flat color, so they are not a bevel.
  paletteScheme: {
    darkSwaps: [
      [COL_HIGHLIGHT, COL_LOWLIGHT],
      [COL_HIGHLIGHT_GENTLE, COL_LOWLIGHT_GENTLE],
    ],
  },
  preferredTileSize: PREFERRED_TILE_SIZE,
  computeSize,
  newDrawState,
  redraw,

  animLength: (_a, b) => animLength(b.n),
};

registerGame(twiddleGame);
