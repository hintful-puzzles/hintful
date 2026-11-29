import { assertNever } from "../../engine/contract/assert-never.ts";
import type {
  Game,
  HintResult,
  HintStep,
  HintTrackVerdict,
  UiUpdate,
} from "../../engine/contract/game.ts";
import { UI_UPDATE } from "../../engine/contract/game.ts";
import { SEARCH_OUT_OF_REACH } from "../../engine/contract/hint-refusal.ts";
import { type Sentence, SQUARE } from "../../engine/contract/hint-words.ts";
import type { Point } from "../../engine/contract/types.ts";
import { transposeDimensions } from "../../engine/game-id/params.ts";
import { drawnAs, positionCallouts } from "../../engine/hint/callouts.ts";
import {
  planSlides,
  type SlideMove,
  type SlidePuzzle,
  slidePieces,
  toroidalDist,
} from "../../engine/hint/slide-planner.ts";
import { click, type PointerAction } from "../../engine/input/hint-gesture.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  gridCursorMove,
  isCursorMove,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_CTRL,
  MOD_MASK,
  MOD_NUM_KEYPAD,
  MOD_SHFT,
  newCursor,
  RIGHT_BUTTON,
  showCursor,
} from "../../engine/input/pointer.ts";
import { registerGame } from "../../engine/midend/registry.ts";
import { describedSpace } from "../../engine/solve/describe-runtime.ts";
import { nothingToDeduce } from "../../engine/solve/hint-finishes.ts";
import * as sixteen from "../../generated/games/sixteen/sixteen.compiled.ts";
import { TILE } from "./kinds.ts";
import {
  ANIM_TIME,
  cellCenter,
  colors,
  computeSize,
  fromCoord,
  newDrawState,
  PREFERRED_TILE_SIZE,
  paletteScheme,
  redraw,
  type SixteenDrawState,
  type SixteenHintHighlights,
} from "./render.ts";
import {
  CursorMode,
  decodeParams,
  defaultParams,
  encodeParams,
  hasNoSolution,
  menu,
  newDesc,
  newState,
  paramConfig,
  positionOf,
  rulesOf,
  type SixteenMove,
  type SixteenParams,
  type SixteenState,
  type SixteenUi,
  status,
  textFormat,
} from "./state.ts";

// --- move logic -------------------------------------------------------

export function executeMove(state: SixteenState, move: SixteenMove): SixteenState {
  if (move.type === "solve") {
    const tiles = new Int32Array(state.n);
    for (let i = 0; i < state.n; i++) tiles[i] = i + 1;
    return { ...state, tiles, moveCount: state.moveCount + 1 };
  }
  if (move.type !== "slide") return assertNever(move, "sixteen: executeMove");

  // The description's slide moves a line on by 1 to one less than its
  // length; a delta that comes round to where it started moves no tile.
  const { axis, index, delta } = move;
  const line = axis === "row" ? index : state.h + index;
  const len = axis === "row" ? state.w : state.h;
  const k = ((delta % len) + len) % len;
  const t = describedSpace(sixteen.units, state.w, state.h).lineCells[line]?.[k] ?? -1;
  const slide = { move: "slide", L: line, t, k } as const;
  const rules = rulesOf(state);
  if (k !== 0 && !rules.legal(positionOf(state), slide)) {
    throw new Error(`Illegal sixteen slide of ${axis} ${index}`);
  }
  const tiles =
    k === 0 ? new Int32Array(state.tiles) : rules.play(positionOf(state), slide).value;

  return {
    ...state,
    tiles,
    moveCount: state.moveCount + 1,
    lastMovementSense: delta,
    lastMove: move,
  };
}

// --- UI ---------------------------------------------------------------

function newUi(_state: SixteenState): SixteenUi {
  return {
    cursor: newCursor(),
    curMode: CursorMode.Unlocked,
  };
}

function interpretMove(
  state: SixteenState,
  ui: SixteenUi,
  ds: SixteenDrawState,
  p: Point,
  button: number,
): SixteenMove | null | UiUpdate {
  const shift = !!(button & MOD_SHFT);
  const control = !!(button & MOD_CTRL);
  const pad = button & MOD_NUM_KEYPAD;
  const rawButton = button & ~MOD_MASK;

  // Cursor movement.
  if (isCursorMove(rawButton) || pad) {
    if (control || shift || ui.curMode !== CursorMode.Unlocked) {
      // In these modes the arrow *is* a slide, so a hidden cursor still only
      // reveals: a first press must not move the board out from under a player
      // who cannot yet see where it would act. The unlocked mode below is the
      // plain cursor walk, and reveals and moves in one press like every other
      // game's (`engine-input`, "One arrow press reveals the cursor and moves it").
      if (showCursor(ui.cursor)) return UI_UPDATE;
      if (
        ui.cursor.x < 0 ||
        ui.cursor.x >= state.w ||
        ui.cursor.y < 0 ||
        ui.cursor.y >= state.h
      )
        return null;

      // The key says which way the line slides. Where the cursor would go
      // cannot: in the last column it has nowhere to go right, and round the
      // edge is to its left.
      const step = cursorDelta(rawButton);
      if (!step) return null;
      const at = { x: ui.cursor.x, y: ui.cursor.y };
      const move: SixteenMove =
        step.dx !== 0
          ? { type: "slide", axis: "row", index: at.y, delta: step.dx }
          : { type: "slide", axis: "column", index: at.x, delta: step.dy };

      if (control || (!shift && ui.curMode === CursorMode.LockTile)) {
        const wrapped = gridCursorMove(rawButton, at.x, at.y, state.w, state.h, true);
        ui.cursor.x = wrapped?.x ?? at.x;
        ui.cursor.y = wrapped?.y ?? at.y;
      }

      return move;
    } else {
      // The cursor walks the gutter ring around the board, in coordinates
      // shifted by one so the ring starts at 0; stepping into a corner turns
      // the cursor onto the adjacent side.
      const { x: nx, y: ny } = gridCursorMove(
        rawButton | pad,
        ui.cursor.x + 1,
        ui.cursor.y + 1,
        state.w + 2,
        state.h + 2,
      ) ?? { x: ui.cursor.x + 1, y: ui.cursor.y + 1 };

      if (nx === 0 && ny === 0) {
        const t = ui.cursor.x;
        ui.cursor.x = ui.cursor.y;
        ui.cursor.y = t;
      } else if (nx === 0 && ny === state.h + 1) {
        const t = ui.cursor.x;
        ui.cursor.x = state.h - 1 - ui.cursor.y;
        ui.cursor.y = state.h - 1 - t;
      } else if (nx === state.w + 1 && ny === 0) {
        const t = ui.cursor.x;
        ui.cursor.x = state.w - 1 - ui.cursor.y;
        ui.cursor.y = state.w - 1 - t;
      } else if (nx === state.w + 1 && ny === state.h + 1) {
        const t = ui.cursor.x;
        ui.cursor.x = state.w - state.h + ui.cursor.y;
        ui.cursor.y = state.h - state.w + t;
      } else {
        ui.cursor.x = nx - 1;
        ui.cursor.y = ny - 1;
      }

      ui.cursor.visible = true;
      return UI_UPDATE;
    }
  }

  if (ui.dragging) {
    if (rawButton === LEFT_DRAG) {
      ui.dragX = p.x;
      ui.dragY = p.y;

      if (!ui.dragAxis) {
        const dx = p.x - (ui.dragStartX ?? p.x);
        const dy = p.y - (ui.dragStartY ?? p.y);
        const threshold = 5; // pixels
        if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
          if (Math.abs(dx) > Math.abs(dy)) {
            ui.dragAxis = "row";
            ui.dragIndex = ui.dragStartCellY;
          } else {
            ui.dragAxis = "column";
            ui.dragIndex = ui.dragStartCellX;
          }
        }
      }
      return UI_UPDATE;
    }

    if (rawButton === LEFT_RELEASE) {
      const ts = ds.tileSize;
      const axis = ui.dragAxis;
      const index = ui.dragIndex;
      const startX = ui.dragStartX ?? p.x;
      const startY = ui.dragStartY ?? p.y;

      // Reset drag state
      ui.dragging = false;
      ui.dragStartX = undefined;
      ui.dragStartY = undefined;
      ui.dragX = undefined;
      ui.dragY = undefined;
      ui.dragAxis = undefined;
      ui.dragIndex = undefined;
      ui.dragStartCellX = undefined;
      ui.dragStartCellY = undefined;

      if (axis && index !== undefined && index >= 0) {
        const dist = axis === "row" ? p.x - startX : p.y - startY;
        const delta = Math.round(dist / ts);

        if (delta !== 0) {
          const lim = axis === "row" ? state.w : state.h;
          let normalizedDelta = ((delta % lim) + lim) % lim;
          if (normalizedDelta > lim / 2) {
            normalizedDelta -= lim;
          }
          if (normalizedDelta !== 0) {
            ui.justDragged = true;
            return {
              type: "slide",
              axis,
              index,
              delta: normalizedDelta,
            };
          }
        }
      }
      return UI_UPDATE;
    }
  }

  // Mouse click / cursor select.
  let cx = -1,
    cy = -1;
  if (rawButton === LEFT_BUTTON || rawButton === RIGHT_BUTTON) {
    const ts = ds.tileSize;
    cx = fromCoord(p.x, ts);
    cy = fromCoord(p.y, ts);
    ui.cursor.visible = false;

    if (
      rawButton === LEFT_BUTTON &&
      cx >= 0 &&
      cx < state.w &&
      cy >= 0 &&
      cy < state.h
    ) {
      ui.dragging = true;
      ui.dragStartX = p.x;
      ui.dragStartY = p.y;
      ui.dragX = p.x;
      ui.dragY = p.y;
      ui.dragAxis = null;
      ui.dragIndex = -1;
      ui.dragStartCellX = cx;
      ui.dragStartCellY = cy;
      return UI_UPDATE;
    }
  } else if (rawButton === CURSOR_SELECT || rawButton === CURSOR_SELECT2) {
    if (ui.cursor.visible) {
      if (
        ui.cursor.x === -1 ||
        ui.cursor.x === state.w ||
        ui.cursor.y === -1 ||
        ui.cursor.y === state.h
      ) {
        cx = ui.cursor.x;
        cy = ui.cursor.y;
      } else {
        const m =
          rawButton === CURSOR_SELECT2 ? CursorMode.LockPosition : CursorMode.LockTile;
        ui.curMode = ui.curMode === m ? CursorMode.Unlocked : m;
        return UI_UPDATE;
      }
    } else {
      ui.cursor.visible = true;
      return UI_UPDATE;
    }
  } else {
    return null;
  }

  // Determine slide direction from click position.
  let dx = 0,
    dy = 0;
  if (cx === -1 && cy >= 0 && cy < state.h) {
    dx = -1;
    dy = 0;
  } else if (cx === state.w && cy >= 0 && cy < state.h) {
    dx = 1;
    dy = 0;
  } else if (cy === -1 && cx >= 0 && cx < state.w) {
    dy = -1;
    dx = 0;
  } else if (cy === state.h && cx >= 0 && cx < state.w) {
    dy = 1;
    dx = 0;
  } else return UI_UPDATE;

  // Reverse direction for right button / CURSOR_SELECT2.
  if (rawButton === RIGHT_BUTTON || rawButton === CURSOR_SELECT2) {
    dx = -dx;
    dy = -dy;
  }

  if (dx) return { type: "slide", axis: "row", index: cy, delta: dx };
  return { type: "slide", axis: "column", index: cx, delta: dy };
}

// --- status bar -------------------------------------------------------

function statusbarText(state: SixteenState, _ui: SixteenUi): string {
  let s = `Moves: ${state.moveCount}`;
  if (state.moveTarget) s += ` (target ${state.moveTarget})`;
  return s;
}

// --- hint heuristic ----------------------------------------------------

/** What a tile's journey is for: it ends in the tile's solved cell, or it
 * stages the tile for a later one. Both legs of a journey are the one rung. */
export const SIXTEEN_RUNGS = ["home", "settingUp"] as const;
export type SixteenRung = (typeof SIXTEEN_RUNGS)[number];

type Step = HintStep<SixteenMove, SixteenHintHighlights, SixteenRung>;

/**
 * What one **tangle too many** is worth to the hint's measure of a board, over
 * and above the distance its tiles have to travel. See {@link TANGLES_IN_REACH}
 * for what "too many" means, and the measure itself for what a tangle is.
 *
 * Four, because a slide that breaks a tangle open costs about that much travel:
 * anything at or above it makes untangling read as progress rather than as
 * damage, which is the whole job. The exact value matters much less than the
 * sign — measured on the four-tangle board this exists for, weights from 2 to 8
 * all escape it, and 4 is the one that escapes it with a plan that reaches the
 * finished board rather than merely a better one.
 */
const TANGLE_COST = 4;

/**
 * How many tangles the searches above the heuristic can unwind on their own.
 *
 * **This is the number that keeps the two measures the same board-for-board
 * wherever it matters.** A tangle is about four and a half moves — a pair of
 * tiles in each other's cells is nine moves from home, measured — so the deep
 * search's nine-move reach is exactly two of them. On any board at or under
 * that, the exact searches give a genuinely shortest plan and the heuristic is
 * not consulted at all; pricing tangles there would only change which board the
 * *fallback* prefers, and it would do one thing worse: the deep search's gate
 * is "the fallback found nothing better than standing still", so a measure that
 * escapes a two-tangle endgame stops that gate from ever opening and turns a
 * complete nine-move plan into a five-move partial one. Measured on the 5×4
 * one-pair board, with this term priced from the first tangle.
 *
 * So the measure differs from plain travel **only past the point where nothing
 * else can help**.
 */
const TANGLES_IN_REACH = 2;

/** Sixteen's own move for a planned slide. The planner's `delta` already means
 * "how far a tile travels", which is Sixteen's sense too, so only the axis
 * spelling differs. */
function toSixteenMove(m: SlideMove): SixteenMove {
  return {
    type: "slide",
    axis: m.axis === "row" ? "row" : "column",
    index: m.index,
    delta: m.delta,
  };
}

function hint(
  state: SixteenState,
): HintResult<SixteenMove, SixteenHintHighlights, SixteenRung> {
  const { w, h, n, tiles } = state;

  // Every legal move, the description's: a slide of any line by any
  // distance. A slide by any distance is a *single* move — the same
  // granularity as a player's drag and as the move counter — so the plan's
  // first move is directly executable; planning in smaller steps than a hint
  // executes leaves the plan on every executed hint, and auto-hint cycles.
  const moves: SlideMove[] = rulesOf(state)
    .moves(positionOf(state))
    .map((m) =>
      m.L < h
        ? { axis: "row", index: m.L, delta: m.k }
        : { axis: "col", index: m.L - h, delta: m.k },
    );

  // Every tile is distinct and belongs in the cell one below its own number, so
  // "how far from finished" is just the total distance the tiles must travel.
  // Precomputed per (cell, tile) so the heuristic is a sum of table lookups.
  const goal = new Int32Array(n);
  for (let i = 0; i < n; i++) goal[i] = i + 1;

  const stride = n + 1;
  const distTable = new Int32Array(n * stride);
  for (let cell = 0; cell < n; cell++) {
    for (let tile = 1; tile <= n; tile++) {
      distTable[cell * stride + tile] =
        toroidalDist(Math.floor(cell / w), Math.floor((tile - 1) / w), h) +
        toroidalDist(cell % w, (tile - 1) % w, w);
    }
  }
  /**
   * How far this board is from finished: how far the tiles have to travel, plus
   * what travel alone cannot see — the **tangles** the board is tied in.
   *
   * A tangle is a non-trivial cycle of the tile permutation: two tiles in each
   * other's cells, three rotating among themselves. Travel prices one at the
   * couple of cells it looks like and it is really nine moves, because nothing
   * short of taking other tiles out and putting them back unwinds it. That is
   * why a tangled board is a *strict local minimum* of travel alone — every
   * slide makes the picture worse — and why a hint steered by travel alone
   * cannot leave one. Four tangles is thirteen-odd moves from home, twice what
   * the exact search stores and four plies past what the deep one walks.
   *
   * Counting them is the escape. The measure is not a distance and is not
   * trying to be: the searches that need a true distance do not consult a
   * heuristic at all, and this one only has to make untangling read as progress.
   * Past {@link TANGLES_IN_REACH} it does, and at or under it this is plain
   * travel — see that constant for why the difference has to stop there.
   */
  const cycleSeen = new Uint8Array(n);
  const heuristic = (board: Int32Array): number => {
    let total = 0;
    for (let cell = 0; cell < n; cell++)
      total += distTable[cell * stride + board[cell]];
    cycleSeen.fill(0);
    let tangles = 0;
    for (let cell = 0; cell < n; cell++) {
      if (cycleSeen[cell] || board[cell] - 1 === cell) continue;
      let at = cell;
      let length = 0;
      while (!cycleSeen[at]) {
        cycleSeen[at] = 1;
        at = board[at] - 1;
        length++;
      }
      if (length > 1) tangles++;
    }
    return total + TANGLE_COST * Math.max(0, tangles - TANGLES_IN_REACH);
  };

  const last = state.lastMove;
  const puzzle: Omit<SlidePuzzle, "heuristic"> = {
    w,
    h,
    start: tiles,
    goal,
    moves,
    // The heuristic search only ever runs on boards the exact search below
    // could not reach. One budget however close the board looks: a gate on a
    // board measure is the shape this game's hint cycle came from, and the
    // exact search is the whole cost anyway.
    maxStates: 6000,
    // Don't open by undoing (or partly undoing) the slide the player just made.
    rejectFirstMove:
      last?.type === "slide"
        ? (m) => {
            const axis = m.axis === "row" ? "row" : "column";
            if (axis !== last.axis || m.index !== last.index) return false;
            const lim = m.axis === "row" ? w : h;
            const normalize = (d: number) => {
              let nd = ((d % lim) + lim) % lim;
              if (nd > lim / 2) nd -= lim;
              return nd;
            };
            return (
              Math.abs(normalize(last.delta + m.delta)) <
              Math.abs(normalize(last.delta))
            );
          }
        : undefined,
    // Shortest first, on every board, unconditionally — which is what makes a
    // hint the player keeps re-asking for actually arrive. A local minimum
    // (two swapped pairs) sits ~8 plies uphill of every slide, beyond any
    // forward budget, and meeting in the middle crosses it at ~4 plies a side.
    //
    // **The unconditional part is the whole fix, and it is not obvious.**
    // Arming this only near the finish reads like an easy saving and is a
    // ping-pong: the exact plan walks *uphill* in both of the cheap measures of
    // "near" (measured on a 5×5 board — a plan starting at 9 tiles out of place
    // and a travel distance of 9 peaks at 17 and 30 on the way home), so any
    // gate switches off partway down its own descent and hands the board back
    // to the heuristic, which walks it straight back to where it started. Three
    // gates were tried and all three cycled.
    exactSearch: { maxDepth: 10, maxStates: 2_500_000 },
    // The endgame the search above cannot reach. Sixteen's two-swapped-pairs
    // boards — four tiles out of place, every slide from them looking worse —
    // are **exactly nine moves** from finished, and that search tops out at
    // eight: crossing nine by storing states costs 18–24 million of them, some
    // ten seconds and most of a gigabyte, which is not a thing a browser tab
    // may spend. Walking five plies forward into a four-ply database of the
    // finished board costs the same nine moves of reach for a few tens of MB,
    // and the database is built once and answers every later hint.
    //
    // Without this the hint gives up on about one 5×5 game in five, four tiles
    // from home, on a board that is perfectly solvable.
    deepSearch: { forwardDepth: 5, databaseDepth: 4 },
  };

  const plan = planSlides({ ...puzzle, heuristic });

  const path = plan.moves;
  if (path.length === 0) {
    // **Every search has run out of reach**, which is all this says. It makes
    // no claim about the board — plenty of moves may get the player closer.
    // A hint that plans by searching has a *reach*, and no arrangement of this
    // machinery extends it much: each further ply costs about 40×. So past it
    // the truthful answer is that we did not find a way, and the player is told
    // what does still work. `hint-resume.test.ts` accepts this as an honest end
    // to its walk, for the games it derives as planning by search.
    return { ok: false, error: SEARCH_OUT_OF_REACH };
  }

  // Narrate each step against the simulated board it applies to: the plan is
  // computed once, so every step's story must already be told from the state
  // its predecessors produce. A step that the previous step previewed as the
  // continuation of a tile's journey ("then to column 2") is narrated around
  // that same tile, so the player following the journey sees its second leg.
  const steps: Step[] = [];
  let board = tiles;
  for (let k = 0; k < path.length; k++) {
    const prev = steps[k - 1]?.highlights;
    const journey =
      prev && prev.ultimatePos !== null
        ? { tile: prev.tile, ultimatePos: prev.ultimatePos, rung: steps[k - 1].rung }
        : null;
    steps.push(narrateStep(board, w, h, path[k], path[k + 1] ?? null, journey));
    const next = new Int32Array(n);
    slidePieces(board, next, w, h, path[k]);
    board = next;
  }

  return { ok: true, steps };
}

const speak = sixteen.voice<number>({
  kind: TILE,
  kinds: { tile: TILE, target: SQUARE, onward: SQUARE },
  value: String,
});

/** One slide of `tile`'s journey to `target`, with the next landing,
 * `onward`, where the next slide carries it on across; `home` is whether the
 * journey ends in the tile's solved cell. */
export const slideWords = (p: {
  tile: number;
  target: number;
  onward: number | null;
  continues: boolean;
  home: boolean;
}): Sentence =>
  speak.sentence("step", {
    ring: {
      tile: [p.tile],
      target: [p.target],
      onward: p.onward === null ? [] : [p.onward],
    },
    terms: { tile: p.tile, home: p.home, continues: p.continues },
  });

/** Narrate one plan step against the board it applies to. The highlighted tile
 * is the lowest-numbered out-of-place tile on the moved line, unless the
 * previous step previewed this move as the continuation of a tile's journey, in
 * which case that tile carries the narration through its second leg.
 *
 * The target is where this move lands the narrated tile, never the tile's solved
 * line: hints execute the narrated slide, so narrating past what it achieves
 * pushes the game off the plan. A second-leg preview is added when the next
 * planned move continues the same tile's journey perpendicular to this one, and
 * the returned move's delta is normalized to the in-grid direction of travel. */
function narrateStep(
  tiles: Int32Array,
  w: number,
  h: number,
  move: SlideMove,
  nextMove: SlideMove | null,
  journey: { tile: number; ultimatePos: number; rung: SixteenRung } | null = null,
): Step {
  // A previewed journey continuation keeps narrating the same tile,
  // provided this move really does carry it to the previewed cell.
  let bestTile = 0;
  let continuesPrevious = false;
  if (journey) {
    const idx = tiles.indexOf(journey.tile);
    const r = Math.floor(idx / w);
    const c = idx % w;
    const onLine = move.axis === "row" ? r === move.index : c === move.index;
    if (onLine) {
      const jLandR = move.axis === "row" ? r : (r + move.delta + h) % h;
      const jLandC = move.axis === "row" ? (c + move.delta + w) % w : c;
      if (jLandR * w + jLandC === journey.ultimatePos) {
        bestTile = journey.tile;
        continuesPrevious = true;
      }
    }
  }

  // Otherwise the lowest-numbered out-of-place tile on the moved line; if the
  // whole line is home (the move only serves another line's journey), the
  // lowest-numbered tile on it.
  if (bestTile === 0) {
    const cells =
      move.axis === "row"
        ? Array.from({ length: w }, (_, c) => move.index * w + c)
        : Array.from({ length: h }, (_, r) => r * w + move.index);
    const outOfPlace = cells.filter((i) => tiles[i] !== i + 1);
    const candidates = outOfPlace.length > 0 ? outOfPlace : cells;
    bestTile = Math.min(...candidates.map((i) => tiles[i]));
  }

  // bestTile is selected from the moved line, so it is always found.
  const currentIdx = tiles.indexOf(bestTile);
  const curR = Math.floor(currentIdx / w);
  const curC = currentIdx % w;

  const landR = move.axis === "row" ? curR : (curR + move.delta + h) % h;
  const landC = move.axis === "row" ? (curC + move.delta + w) % w : curC;
  const targetPos = landR * w + landC;

  // Goal:tactic narration: the tile being worked toward home, the square this
  // move lands it on, and the square the next move takes it on to, if any.
  let ultimatePos: number | null = null;

  if (nextMove && nextMove.axis !== move.axis) {
    const onSecondLine =
      nextMove.axis === "col" ? nextMove.index === landC : nextMove.index === landR;
    if (onSecondLine) {
      const ultR = nextMove.axis === "col" ? (landR + nextMove.delta + h) % h : landR;
      const ultC = nextMove.axis === "row" ? (landC + nextMove.delta + w) % w : landC;
      const ult = ultR * w + ultC;
      if (ult !== targetPos && ult !== currentIdx) ultimatePos = ult;
    }
  }

  // Why the move matters (per the hint quality bar): a move that lands the
  // narrated tile in its solved cell (index tile-1) is a **home** move; one
  // that leaves it out of place is a **staging** move. The why attaches to the
  // journey's *end* — for a previewed two-leg journey use the ultimate landing
  // cell, so a first leg that merely stages but whose second leg homes the
  // tile reads as a home move.
  const home = (ultimatePos ?? targetPos) === bestTile - 1;
  const words = slideWords({
    tile: bestTile,
    target: targetPos,
    onward: ultimatePos,
    continues: continuesPrevious,
    home,
  });
  // A continuation leg is its journey's rung, which its first leg said.
  const rung: SixteenRung =
    continuesPrevious && journey ? journey.rung : home ? "home" : "settingUp";

  // Normalize the returned delta to the in-grid direction of travel
  // (same permutation mod w/h) so the slide animation glides the tile
  // straight to its target box rather than wrapping across the edge.
  const inGridDelta = move.axis === "row" ? landC - curC : landR - curR;
  const outMove = toSixteenMove(
    inGridDelta === move.delta ? move : { ...move, delta: inGridDelta },
  );

  return {
    move: outMove,
    rung,
    explanation: words.text,
    words,
    highlights: { tile: bestTile, targetPos, ultimatePos },
    ...(continuesPrevious ? { continuesPrevious } : {}),
  };
}

// --- Game object ------------------------------------------------------

export const sixteenGame: Game<
  SixteenParams,
  SixteenState,
  SixteenMove,
  SixteenUi,
  SixteenDrawState,
  unknown,
  SixteenHintHighlights,
  SixteenRung
> = {
  id: "sixteen",

  defaultParams,
  menu,
  encodeParams,
  decodeParams,
  transposeParams: transposeDimensions(),
  paramConfig,

  newDesc,
  newState,
  newUi,

  interpretMove,
  executeMove,
  finishesByDeduction: nothingToDeduce,
  hasNoSolution,
  callouts: positionCallouts(rulesOf, positionOf, {
    cell: drawnAs(TILE, (i, s: SixteenState) => s.tiles[i]),
  }),
  status,
  notApplicable: {
    findMistakes:
      "Every arrangement of the tiles is a step on the way to the answer, so no move can be wrong, only longer.",
  },

  solve: () => ({ ok: true, move: { type: "solve" } }),
  hint: {
    plan: hint,
    rungs: SIXTEEN_RUNGS,
    marks: {
      roles: {
        ring: "what the step decides: the tile it is moving, with the arrow to click ringed beside its line, and the square the move takes it to. When the tile is on a journey of two moves, one along a row and one along a column, both squares are ringed: the nearer one, where this move lands it, and the other.",
      },
    },
    // One click per square on the gutter arrow the hint marks: a click slides
    // the line by one, and the step's delta is the in-grid run toward its target.
    gesture(state, _ui, ds, m): readonly PointerAction[] {
      if (m.type !== "slide") return [];
      const ts = ds.tileSize;
      const ahead = m.delta > 0;
      const at =
        m.axis === "row"
          ? { x: cellCenter(ahead ? state.w : -1, ts), y: cellCenter(m.index, ts) }
          : { x: cellCenter(m.index, ts), y: cellCenter(ahead ? state.h : -1, ts) };
      return Array.from({ length: Math.abs(m.delta) }, () => click(at));
    },
    keepTrack(
      m: SixteenMove,
      step: HintStep<SixteenMove, SixteenHintHighlights>,
      state: SixteenState,
    ): HintTrackVerdict {
      if (m.type !== "slide" || step.move.type !== "slide") return "off";

      // Only slides of the hinted row/column relate to the step at all.
      if (m.axis !== step.move.axis || m.index !== step.move.index) {
        return "off";
      }

      const hl = step.highlights;
      if (!hl) return "off";

      // A slide of the hinted line that lands the tile on the step's
      // target completes the step. This is safe exactly because a line
      // slide is determined by its displacement: any slide landing the
      // tile there produces the same permutation as the planned move,
      // so the post-move state matches the plan and the remaining
      // steps stay valid.
      const nextState = executeMove(state, m);
      const tilePos = nextState.tiles.indexOf(hl.tile);
      if (tilePos === hl.targetPos) return "completed";

      // Any other slide of the line is partial progress (or a detour):
      // shrink the step's move to the remaining in-grid distance so a
      // later executeHint doesn't overshoot.
      const curR = Math.floor(tilePos / state.w);
      const curC = tilePos % state.w;
      const tgtR = Math.floor(hl.targetPos / state.w);
      const tgtC = hl.targetPos % state.w;
      const remaining = step.move.axis === "row" ? tgtC - curC : tgtR - curR;
      step.move = { ...step.move, delta: remaining };
      return "onTrack";
    },
  },

  textFormat,
  statusbarText,

  colors,
  paletteScheme,
  preferredTileSize: PREFERRED_TILE_SIZE,
  computeSize,
  newDrawState,
  redraw,

  animLength: (_oldState, _newState, _dir, ui) => {
    if (ui.justDragged) {
      ui.justDragged = false;
      return 0;
    }
    return ANIM_TIME;
  },
};

registerGame(sixteenGame);
