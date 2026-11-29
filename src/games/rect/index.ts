/**
 * Rectangles (`rect.c`) — native TS port. Divide a `w × h` grid into
 * rectangles so that every rectangle contains exactly one numbered square and
 * its area equals that number.
 *
 * Left-drag draws a rectangle outline; right-drag erases interior edges; a
 * click near an edge toggles that single edge; a half-grid keyboard cursor
 * supports press-to-drag. `coord_round`'s corner/center/edge click allocation
 * is ported exactly. A drag or click that changes nothing produces no move.
 */

import { assertNever } from "../../engine/contract/assert-never.ts";
import type { Game, SolveResult, UiUpdate } from "../../engine/contract/game.ts";
import { UI_UPDATE } from "../../engine/contract/game.ts";
import type { Point, Rect } from "../../engine/contract/types.ts";
import {
  atof,
  dimensionParamConfig,
  formatG,
  transposeDimensions,
} from "../../engine/game-id/params.ts";
import { rulesCallouts } from "../../engine/hint/callouts.ts";
import { click, drag, type PointerAction } from "../../engine/input/hint-gesture.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  endDrag,
  isCancelKey,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  moveCursor,
  moveDrag,
  newCursor,
  newDrag,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  startDrag,
  stripModifiers,
} from "../../engine/input/pointer.ts";
import { registerGame } from "../../engine/midend/registry.ts";
import { DIFF_EASY, solveFromAnswer } from "../../engine/solve/answer-search.ts";
import { newDesc } from "./generator.ts";
import {
  type RectHint,
  rectHint,
  rectJudgeMove,
  rectKeepTrack,
  rectRefreshStep,
} from "./hint.ts";
import {
  drawnBoxAt,
  executeMove,
  gridDrawRect,
  hrange,
  newState,
  outlinedBoxAt,
  readClaims,
  status,
  textFormat,
  vrange,
} from "./moves.ts";
import {
  BORDER,
  colors,
  computeSize,
  newDrawState,
  PREFERRED_TILE_SIZE,
  redraw,
} from "./render.ts";
import {
  answerOf,
  finished,
  ladderFinishes,
  RECT_RUNGS,
  type RectRung,
} from "./solver.ts";
import {
  BOARDS,
  DIFF_NORMAL,
  decodeParams,
  defaultParams,
  encodeParams,
  MODE_PATCHES,
  type RectDrawState,
  type RectMistake,
  type RectMove,
  type RectParams,
  type RectState,
  type RectUi,
  rulesetField,
  TIERS,
  tierItem,
  validateParams,
} from "./state.ts";

const CORNER_TOLERANCE = 0.15;
const CENTER_TOLERANCE = 0.15;

/** Map a fractional grid coordinate to the half-grid space (0..2w, 0..2h),
 * allocating the click to a corner, a cell center, or an edge exactly as
 * upstream `coord_round`. `(int)` casts are `Math.trunc`; `floor()` is
 * `Math.floor`. */
function coordRound(x: number, y: number): [number, number] {
  const xs = Math.floor(x) + 0.5;
  const ys = Math.floor(y) + 0.5;
  const xv = Math.floor(x + 0.5);
  const yv = Math.floor(y + 0.5);

  let dx = Math.abs(x - xv);
  let dy = Math.abs(y - yv);
  if (Math.max(dx, dy) < CORNER_TOLERANCE) return [2 * xv, 2 * yv];
  dx = Math.abs(x - xs);
  dy = Math.abs(y - ys);
  if (Math.max(dx, dy) < CENTER_TOLERANCE) {
    return [1 + 2 * Math.trunc(xs), 1 + 2 * Math.trunc(ys)];
  }
  // Vertical edge: x-coord of corner, y-coord of square center.
  if (dx > dy) return [2 * xv, 1 + 2 * Math.floor(ys)];
  // Horizontal edge: x-coord of square center, y-coord of corner.
  return [1 + 2 * Math.floor(xs), 2 * yv];
}

function newUi(_state: RectState): RectUi {
  return {
    drag: newDrag(),
    dragged: false,
    erasing: false,
    resizing: null,
    x1: -1,
    y1: -1,
    x2: -1,
    y2: -1,
    cursor: newCursor(),
    cursorDragging: false,
  };
}

function resetUi(ui: RectUi): void {
  endDrag(ui.drag);
  ui.x1 = -1;
  ui.y1 = -1;
  ui.x2 = -1;
  ui.y2 = -1;
  ui.dragged = false;
  ui.resizing = null;
}

/**
 * One side of a resize that shrinks: the cells `lo..hi` of the rectangle,
 * pressed at `press` and the pointer now at `at`, inside it. The end nearer
 * the press moves with the pointer and the far one stays, so a press anywhere
 * is the nearest edge grabbed; from the middle, the end the pointer moves
 * toward. A side the pointer has not moved along keeps its extent.
 */
function resizeSide(
  lo: number,
  hi: number,
  press: number,
  at: number,
): [number, number] {
  const d = at - press;
  if (d === 0) return [lo, hi];
  const nearLo = press - lo < hi - press || (press - lo === hi - press && d < 0);
  const fixed = nearLo ? hi : lo;
  const moving = Math.max(lo, Math.min(hi, (nearLo ? lo : hi) + d));
  return [Math.min(fixed, moving), Math.max(fixed, moving)];
}

/**
 * The box a resize drag spans with the pointer on the square `(x, y)`. Out
 * of the rectangle, the pointer's square is taken in, the rectangle growing
 * toward it and no side drawn in: a drag down and to the right from a 1×2's
 * left square, meant to make it a 2×2, had taken in its left column (the
 * owner's playtest, 2026-10-31). Within it, it shrinks by {@link resizeSide}.
 * It stops short of any other rectangle drawn: where the box would take in
 * one of its squares, it keeps the last box's extent on a side, or both.
 */
function updateResizeBox(ui: RectUi, state: RectState, x: number, y: number): void {
  const resizing = ui.resizing;
  if (!resizing) return;
  const { from } = resizing;
  const ax = Math.max(0, Math.min(state.w - 1, x));
  const ay = Math.max(0, Math.min(state.h - 1, y));
  const right = from.x + from.w - 1;
  const bottom = from.y + from.h - 1;
  const outside = ax < from.x || ax > right || ay < from.y || ay > bottom;
  const [nx1, nx2] = outside
    ? [Math.min(from.x, ax), Math.max(right, ax)]
    : resizeSide(from.x, right, resizing.x, ax);
  const [ny1, ny2] = outside
    ? [Math.min(from.y, ay), Math.max(bottom, ay)]
    : resizeSide(from.y, bottom, resizing.y, ay);
  const prev = { x1: ui.x1, x2: ui.x2, y1: ui.y1, y2: ui.y2 };
  const free = (x1: number, x2: number, y1: number, y2: number): boolean => {
    for (let yy = y1; yy < y2; yy++)
      for (let xx = x1; xx < x2; xx++) {
        const inside =
          xx >= from.x && xx < from.x + from.w && yy >= from.y && yy < from.y + from.h;
        if (!inside && drawnBoxAt(state, xx, yy)) return false;
      }
    return true;
  };
  const tries: [number, number, number, number][] = [
    [nx1, nx2 + 1, ny1, ny2 + 1],
    [prev.x1, prev.x2, ny1, ny2 + 1],
    [nx1, nx2 + 1, prev.y1, prev.y2],
  ];
  const box = tries.find(([x1, x2, y1, y2]) => free(x1, x2, y1, y2));
  if (box) [ui.x1, ui.x2, ui.y1, ui.y2] = box;
}

/** Recompute the cell rectangle the current drag spans, or clear it when the
 * pointer is off the board. The half-grid pair halves into cell coordinates:
 * the near edge rounds down, the far edge rounds up. */
function updateDragBox(ui: RectUi, w: number, h: number, xc: number, yc: number): void {
  if (xc < 0 || xc > 2 * w || yc < 0 || yc > 2 * h) {
    ui.x1 = ui.y1 = ui.x2 = ui.y2 = -1;
    return;
  }
  const { sx, sy, ex, ey } = ui.drag;
  const [x1, x2] = sx <= ex ? [sx, ex] : [ex, sx];
  const [y1, y2] = sy <= ey ? [sy, ey] : [ey, sy];
  ui.x1 = Math.floor(x1 / 2);
  ui.x2 = Math.floor((x2 + 1) / 2);
  ui.y1 = Math.floor(y1 / 2);
  ui.y2 = Math.floor((y2 + 1) / 2);
}

function interpretMove(
  state: RectState,
  ui: RectUi,
  ds: RectDrawState,
  p: Point,
  rawButton: number,
): RectMove | null | UiUpdate {
  const button = stripModifiers(rawButton);
  const { w, h } = state;
  const tile = ds.tileSize;
  // A position in tiles, fraction kept: `coordRound` needs how far into the
  // tile the pointer is to tell a corner from an edge from a center, which the
  // engine's `fromCoord` floors away.
  const inTiles = (px: number) => (px - BORDER) / tile;

  let [xc, yc] = coordRound(inTiles(p.x), inTiles(p.y));
  // The square under the pointer, or the cursor's, which a resize follows.
  let sx = Math.floor(inTiles(p.x));
  let sy = Math.floor(inTiles(p.y));

  let startdrag = false;
  let enddrag = false;
  let active = false;
  let erasing = false;

  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    if (ui.drag.live && ui.cursorDragging) resetUi(ui);
    startdrag = true;
    ui.cursor.visible = false;
    ui.cursorDragging = false;
    active = true;
    erasing = button === RIGHT_BUTTON;
  } else if (button === LEFT_RELEASE || button === RIGHT_RELEASE) {
    if (ui.cursor.visible) {
      ui.cursor.visible = false;
      active = true;
    }
    enddrag = true;
    erasing = button === RIGHT_RELEASE;
  } else if (isCursorMove(button)) {
    const changed = moveCursor(ui.cursor, button, w, h);
    active = true;
    if (!ui.cursorDragging || !changed) return changed ? UI_UPDATE : null;
    [xc, yc] = coordRound(ui.cursor.x + 0.5, ui.cursor.y + 0.5);
    [sx, sy] = [ui.cursor.x, ui.cursor.y];
  } else if (button === CURSOR_SELECT || button === CURSOR_SELECT2) {
    // Ignore a keyboard drag start while a mouse drag is in progress.
    if (ui.drag.live && !ui.cursorDragging) return null;
    if (!ui.cursor.visible) {
      ui.cursor.visible = true;
      return UI_UPDATE;
    }
    [xc, yc] = coordRound(ui.cursor.x + 0.5, ui.cursor.y + 0.5);
    [sx, sy] = [ui.cursor.x, ui.cursor.y];
    erasing = button === CURSOR_SELECT2;
    if (ui.cursorDragging) {
      ui.cursorDragging = false;
      enddrag = true;
      active = true;
    } else {
      ui.cursorDragging = true;
      startdrag = true;
      active = true;
    }
  } else if (isCancelKey(button)) {
    if (!ui.cursorDragging) {
      ui.cursor.visible = false;
    } else {
      resetUi(ui);
      ui.cursorDragging = false;
    }
    return UI_UPDATE;
  } else if (button !== LEFT_DRAG && button !== RIGHT_DRAG) {
    return null;
  }

  // The press anchors both ends and leaves `dragged` false, which is what keeps
  // a bare click an edge toggle rather than a 1×1 rectangle. An event that
  // actually moves the near end promotes it — `moveDrag` reports exactly that,
  // which is why no "has the far end been set yet" sentinel is needed.
  //
  // The box is computed only on a move: every reader of it is gated on
  // `dragged`, so computing it at the press would be writing a value nothing
  // can read. (The version this replaced did compute it there, as a side effect
  // of sharing one block with the move path.)
  if (startdrag && xc >= 0 && xc <= 2 * w && yc >= 0 && yc <= 2 * h) {
    startDrag(ui.drag, xc, yc);
    ui.dragged = false;
    ui.erasing = erasing;
    // A drag from a square of a rectangle the player drew round its clue
    // resizes it, from anywhere in the square: a finger near a corner of it
    // is on the square, not asking for a rectangle of its own.
    const from =
      !erasing && sx >= 0 && sy >= 0 && sx < w && sy < h
        ? drawnBoxAt(state, sx, sy)
        : null;
    ui.resizing = from && { from, x: sx, y: sy };
    if (from)
      [ui.x1, ui.x2, ui.y1, ui.y2] = [from.x, from.x + from.w, from.y, from.y + from.h];
    active = true;
  } else if (moveDrag(ui.drag, xc, yc)) {
    ui.dragged = true;
    if (!ui.resizing) updateDragBox(ui, w, h, xc, yc);
    active = true;
  }
  // A resize follows the square under the pointer, the release's included.
  // The half-grid point above cannot: the near half of the square past an
  // edge rounds to that same edge, so a drag into it moved nothing.
  const resizing = ui.resizing;
  if (
    resizing &&
    ui.drag.live &&
    !startdrag &&
    (ui.dragged || sx !== resizing.x || sy !== resizing.y)
  ) {
    ui.dragged = true;
    updateResizeBox(ui, state, sx, sy);
    active = true;
  }

  let ret: RectMove | null = null;

  if (enddrag && ui.drag.live) {
    if (xc >= 0 && xc <= 2 * w && yc >= 0 && yc <= 2 * h && erasing === ui.erasing) {
      if (ui.dragged && resizing) {
        const to = { x: ui.x1, y: ui.y1, w: ui.x2 - ui.x1, h: ui.y2 - ui.y1 };
        const { from } = resizing;
        if (to.x !== from.x || to.y !== from.y || to.w !== from.w || to.h !== from.h)
          ret = { type: "resize", from, to };
      } else if (ui.dragged) {
        // Only emit if the rectangle would actually change something.
        if (
          gridDrawRect(
            w,
            h,
            state.hedge,
            state.vedge,
            1,
            false,
            !ui.erasing,
            ui.x1,
            ui.y1,
            ui.x2,
            ui.y2,
          )
        ) {
          ret = {
            type: "rect",
            erasing: ui.erasing,
            x: ui.x1,
            y: ui.y1,
            w: ui.x2 - ui.x1,
            h: ui.y2 - ui.y1,
          };
        }
      } else {
        const cx = Math.floor(xc / 2);
        const cy = Math.floor(yc / 2);
        if (xc & 1 && !(yc & 1) && hrange(w, h, cx, cy)) {
          ret = { type: "edge", edge: "h", x: cx, y: cy };
        }
        if (yc & 1 && !(xc & 1) && vrange(w, h, cx, cy)) {
          ret = { type: "edge", edge: "v", x: cx, y: cy };
        }
      }
    }
    resetUi(ui);
    active = true;
  }

  if (ret) return ret;
  if (active) return UI_UPDATE;
  return null;
}

/** How far into its corner squares a hint's drag runs from the corners:
 * within the reach `coordRound` gives a corner, and on the rectangle's own
 * squares, not their neighbors. */
const CORNER_NUDGE = 0.05;

/**
 * A line is a click on the middle of its edge. A rectangle is a drag from its
 * top-left corner to its bottom-right one: corner to corner addresses a single
 * square too, where a drag between two centers would be a click on one. Both
 * ends are just inside the rectangle's corner squares. Where the first is in
 * a rectangle the player drew round the clue, the press resizes that one,
 * which the hint's holds, and growing it to take in the last square makes the
 * hint's; from a corner exactly, it took in the square past it.
 */
function hintGesture(
  _state: RectState,
  _ui: RectUi,
  ds: RectDrawState,
  m: RectMove,
): readonly PointerAction[] {
  const tile = ds.tileSize;
  const at = (x: number, y: number): Point => ({
    x: BORDER + x * tile,
    y: BORDER + y * tile,
  });
  switch (m.type) {
    case "edge":
      return [click(m.edge === "h" ? at(m.x + 0.5, m.y) : at(m.x, m.y + 0.5))];
    case "rect":
      return [
        drag(
          at(m.x + CORNER_NUDGE, m.y + CORNER_NUDGE),
          at(m.x + m.w - CORNER_NUDGE, m.y + m.h - CORNER_NUDGE),
          { button: m.erasing ? "secondary" : "primary" },
        ),
      ];
    // A step never solves or resizes.
    case "solve":
    case "resize":
      return [];
    default:
      return assertNever(m, "rect hint gesture");
  }
}

/** Parse a generator `aux` (`"S" + vbits + hbits`) into a solve move. */
function auxToMove(w: number, h: number, aux: string): RectMove {
  const vlen = (w - 1) * h;
  return {
    type: "solve",
    vedge: aux.slice(1, 1 + vlen),
    hedge: aux.slice(1 + vlen),
  };
}

function solve(orig: RectState, _curr: RectState, aux?: string): SolveResult<RectMove> {
  const { w, h } = orig;
  // A board dealt here comes with the division it was drawn as, which is its
  // one answer at either tier. A pasted board's is searched for.
  if (aux) return { ok: true, move: auxToMove(w, h, aux) };

  return solveFromAnswer(answerOf(orig), ({ hedge, vedge }) => {
    let vbits = "";
    for (let y = 0; y < h; y++)
      for (let x = 1; x < w; x++) vbits += vedge[y * w + x] ? "1" : "0";
    let hbits = "";
    for (let y = 1; y < h; y++)
      for (let x = 0; x < w; x++) hbits += hedge[y * w + x] ? "1" : "0";
    return { type: "solve", vedge: vbits, hedge: hbits };
  });
}

/** Flag every edge the player has drawn that the board's one answer, found by
 * the search at either tier, does not contain. */
function findMistakes(state: RectState): readonly RectMistake[] {
  const { w, h } = state;
  const answer = answerOf(state);
  if (answer.kind !== "one") return [];
  const { hedge, vedge } = answer.solution;

  // A line the answer lacks is wrong. So is a side of a rectangle still
  // short of its clue's number, but only where the rectangle takes a square
  // its clue's own does not: one smaller than the answer is not a mistake.
  const claims = readClaims(state);
  const answerBox = (c: number): Rect | null =>
    outlinedBoxAt({ w, h, hedge, vedge }, c % w, Math.floor(c / w));
  const overreaching = new Set<number>();
  for (const [c, { box, final }] of claims.boxes) {
    const right = answerBox(c);
    const inside =
      right !== null &&
      box.x >= right.x &&
      box.y >= right.y &&
      box.x + box.w <= right.x + right.w &&
      box.y + box.h <= right.y + right.h;
    if (!final && !inside) overreaching.add(c);
  }
  /** Whether a drawn edge between squares `a` and `b` counts: a line, or a
   * side of an overreaching rectangle. */
  const counts = (line: number, a: number, b: number): boolean =>
    line !== 0 ||
    overreaching.has(claims.owner[a]) ||
    overreaching.has(claims.owner[b]);

  const out: RectMistake[] = [];
  for (let y = 1; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (state.hedge[i] && !hedge[i] && counts(claims.hedge[i], i, i - w))
        out.push({ edge: "h", x, y });
    }
  for (let y = 0; y < h; y++)
    for (let x = 1; x < w; x++) {
      const i = y * w + x;
      if (state.vedge[i] && !vedge[i] && counts(claims.vedge[i], i, i - 1))
        out.push({ edge: "v", x, y });
    }
  return out;
}

/** The first line of the answer not yet drawn. */
function revealOne(state: RectState, solved: RectState): RectMove | null {
  for (const edge of ["v", "h"] as const) {
    const lines = edge === "v" ? state.vedge : state.hedge;
    const answer = edge === "v" ? solved.vedge : solved.hedge;
    for (let i = 0; i < lines.length; i++)
      if (answer[i] && !lines[i])
        return { type: "edge", edge, x: i % state.w, y: Math.floor(i / state.w) };
  }
  return null;
}

/** The size of the rectangle being dragged, while one is. */
function statusbarText(_s: RectState, ui: RectUi): string {
  if (ui.dragged && ui.x1 >= 0 && ui.y1 >= 0 && ui.x2 >= 0 && ui.y2 >= 0) {
    return `${ui.x2 - ui.x1}x${ui.y2 - ui.y1}`;
  }
  return "";
}

export const rectGame: Game<
  RectParams,
  RectState,
  RectMove,
  RectUi,
  RectDrawState,
  RectMistake,
  RectHint,
  RectRung
> = {
  id: "rect",

  defaultParams,
  menu: {
    boards: BOARDS,
    // Seven sizes at two tiers is two lines more than a section of the menu
    // holds, so the two largest are offered at Easy alone. Patches has the six
    // lines left of the menu: its square board at every tier, the upright one
    // at Easy and Normal, and the largest at Normal, where most of its boards
    // are. Custom deals every tier at every size.
    tiers: (board) => {
      if (board.mode === MODE_PATCHES) {
        if (board.w === board.h) return null;
        return board.w * board.h > 7 * 7
          ? [DIFF_NORMAL, DIFF_NORMAL]
          : [DIFF_EASY, DIFF_NORMAL];
      }
      return board.w * board.h > 15 * 15 ? [DIFF_EASY, DIFF_EASY] : null;
    },
    // About one Rectangles board in thirty needs a Normal rung, and those need
    // it for one step or two, so its menu has no Normal.
    skips: (board) => (board.mode === MODE_PATCHES ? [] : [DIFF_NORMAL]),
  },
  encodeParams,
  decodeParams,
  validateParams,
  transposeParams: transposeDimensions(),
  paramConfig: [
    ...dimensionParamConfig<RectParams>({
      doc: "Size of the grid in squares.",
      bounds: { min: 1 },
    }),
    {
      kw: "expansion-factor",
      name: "Expansion factor",
      type: "string",
      doc: "How much the board is stretched after it is built. The generator first divides a smaller grid into rectangles and then widens it to full size by stretching rows and columns at random, so a larger factor gives fewer, larger rectangles. 0 means no stretching.",
      bounds: { min: 0 },
      label: {
        slot: "tail",
        words: (p) =>
          p.expandfactor ? `${Math.round(p.expandfactor * 100)}% expansion` : null,
      },
      get: (p) => formatG(p.expandfactor),
      set: (p, v) => {
        p.expandfactor = Math.fround(atof(v));
      },
    },
    tierItem,
    rulesetField,
  ],

  newDesc,
  newState,
  newUi,

  interpretMove,
  executeMove,
  status,
  callouts: rulesCallouts(finished),

  solve,
  findMistakes,
  clearMistakes: (_state, mistakes) =>
    mistakes.map(({ edge, x, y }): RectMove => ({ type: "edge", edge, x, y })),
  revealOne,
  // Easy and Normal are boards the ladder's techniques of the tier finish.
  // Each technique is checked sound, so a board they finish has one answer.
  difficulty: TIERS.contract<RectParams, RectState>({
    newState,
    deductionFinishes: (s, cap) => ladderFinishes(s.w, s.h, s, cap),
    answerOf,
  }),
  hint: {
    plan: rectHint,
    judgeMove: rectJudgeMove,
    marks: {
      roles: {
        ring: "what the step draws: the rectangle it decides, or the one edge it makes a line.",
        outline:
          "what the step reasons from: a clue that blocks another rectangle, a clue that could cross the ringed edge, or a square only one clue can reach.",
        stripes:
          "the squares another clue covers wherever its rectangle goes, which no other rectangle can use.",
      },
    },
    rungs: RECT_RUNGS,
    keepTrack: rectKeepTrack,
    gesture: hintGesture,
    refreshStep: rectRefreshStep,
  },

  textFormat,
  statusbarText,

  colors,
  preferredTileSize: PREFERRED_TILE_SIZE,
  computeSize,
  newDrawState,
  redraw,
};

registerGame(rectGame);
