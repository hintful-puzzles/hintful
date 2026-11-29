/**
 * Ascent (Hidoku / Hidato): the engine `Game` object. Port of upstream's
 * unreleased `ascent.c` (© 2015 Lennard Sprong).
 */

import { gridText } from "../../engine/board/grid-text.ts";
import {
  DIFFICULTY_KW,
  type DifficultyContract,
  difficultyItem,
  noSuchTier,
} from "../../engine/contract/difficulty.ts";
import type {
  Game,
  GamePref,
  ParamConfigItem,
  PresetBoards,
  SolveResult,
} from "../../engine/contract/game.ts";
import { UI_UPDATE } from "../../engine/contract/game.ts";
import { SQUARE } from "../../engine/contract/hint-words.ts";
import type { Point } from "../../engine/contract/types.ts";
import { modifierItem } from "../../engine/game-id/modifier.ts";
import {
  dimensionParamConfig,
  endParams,
  paramsLetter,
  parseDimensions,
  transposeDimensions,
} from "../../engine/game-id/params.ts";
import { type Ruleset, rulesetItem } from "../../engine/game-id/ruleset.ts";
import { drawnAs, rulesCallouts } from "../../engine/hint/callouts.ts";
import type { PointerAction } from "../../engine/input/hint-gesture.ts";
import { clearKey, numberKeys } from "../../engine/input/key-labels.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../../engine/input/pointer.ts";
import { registerGame } from "../../engine/midend/registry.ts";
import { newAscentDesc } from "./generator.ts";
import {
  ASCENT_RUNGS,
  type AscentHighlights,
  type AscentRung,
  ascentHint,
  ascentKeepTrack,
} from "./hint.ts";
import { executeAscentMove } from "./moves.ts";
import {
  type AscentDrawState,
  ascentColors,
  ascentComputeSize,
  cellCenter,
  newAscentDrawState,
  redrawAscent,
} from "./render.ts";
import { ascentSolve, isSolved, rules } from "./solver.ts";
import {
  ASCENT_DIFFCHARS,
  ASCENT_DIFFNAMES,
  ASCENT_MODECHARS,
  ASCENT_SHAPE_NAMES,
  type AscentMistake,
  type AscentMove,
  type AscentParams,
  type AscentState,
  CELL_NONE,
  DIFF_EASY,
  DIFF_HARD,
  DIFF_NORMAL,
  DIFF_TRICKY,
  DIFFCOUNT,
  fromNumberEdge,
  isHexagonal,
  isNear,
  isNumberEdge,
  MODE_EDGES,
  MODE_HEXAGON,
  MODE_HONEYCOMB,
  MODE_ORTHOGONAL,
  MODE_RECT,
  NUMBER_BOUND,
  NUMBER_EMPTY,
  NUMBER_WALL,
  newAscentState,
  SHAPE_HEXAGON,
  SHAPE_HONEYCOMB,
  SHAPE_RECTANGLE,
} from "./state.ts";
import {
  type AscentUi,
  changedState,
  decodeAscentUi,
  encodeAscentUi,
  interpretAscentMove,
  newAscentUi,
} from "./ui.ts";

// --- the hint's gesture ----------------------------------------------

/** What a run of taps and keypad keys makes, played through Ascent's own input
 * on copies of the board and the `Ui`: a tap is a left press and its release at
 * one point, and a key arrives at (0, 0), as the midend delivers them. */
function rehearse(
  state: AscentState,
  ui: AscentUi,
  ds: AscentDrawState,
  actions: readonly Tap[],
): { state: AscentState; ui: AscentUi; moves: AscentMove[] } {
  let s = state;
  const u = structuredClone(ui);
  const moves: AscentMove[] = [];
  const send = (p: Point, button: number) => {
    const made = interpretAscentMove(s, u, ds, p, button);
    if (made === null || made === UI_UPDATE) return;
    const next = executeAscentMove(s, made);
    changedState(u, s, next);
    s = next;
    moves.push(made);
  };
  for (const a of actions) {
    if (a.kind === "key") {
      send({ x: 0, y: 0 }, a.code);
    } else {
      send(a.at, LEFT_BUTTON);
      send(a.at, LEFT_RELEASE);
    }
  }
  return { state: s, ui: u, moves };
}

type Tap = Extract<PointerAction, { kind: "key" } | { kind: "click" }>;

/**
 * Each number the step places, the way a player writes it: tap its square,
 * type it on the keypad, and tap the square again to commit it.
 *
 * Ascent's taps also carry a selection. A tap next to the selected number
 * places the number it offers, and a second tap on the selected square
 * deselects it, so the taps a number needs depend on the live `Ui`. Each
 * candidate is rehearsed on copies through the game's own input, and the
 * first whose only move is that number is the one the hint asks for.
 */
function hintGesture(
  state: AscentState,
  ui: AscentUi,
  ds: AscentDrawState,
  m: AscentMove,
): readonly PointerAction[] {
  const goals = m.kind === "place" ? [m] : m.kind === "places" ? m.cells : [];
  const out: Tap[] = [];
  let s = state;
  let u = ui;
  const tapAt = (cell: number): Tap => {
    const c = cellCenter(cell, s.w, s.mode, ds.tileSize, ds.offsetX, ds.offsetY);
    return {
      kind: "click",
      button: "primary",
      at: { x: Math.round(c.cx), y: Math.round(c.cy) },
    };
  };
  const keyFor = (code: number): Tap => ({ kind: "key", code });
  for (const goal of goals) {
    // A number half typed elsewhere would be committed by the first tap, so
    // rub it out a digit at a time.
    const digitsTyped = u.typingCell === CELL_NONE ? 0 : String(u.typingNumber).length;
    const erase = Array.from({ length: digitsTyped }, () => keyFor(clearKey.button));
    const tap = tapAt(goal.cell);
    const typed = [...String(goal.n + 1)].map((d) => keyFor(d.charCodeAt(0)));
    const deselect = u.held >= 0 ? [tapAt(u.held)] : [];
    // Selecting a number away from the square moves the selection off it,
    // where a second tap on the selected number would cycle what it placed.
    const away = s.grid.findIndex(
      (n, i) =>
        n >= 0 &&
        i !== u.held &&
        i !== u.tapCycle?.cell &&
        !isNear(i, goal.cell, s.w, s.mode),
    );
    const candidates = [
      [tap],
      [tap, ...typed, tap],
      [...deselect, tap, ...typed, tap],
      [...deselect, ...deselect, tap, ...typed, tap],
      ...(away >= 0 ? [[tapAt(away), tap, ...typed, tap]] : []),
    ];
    let found = false;
    for (const candidate of candidates) {
      const actions = [...erase, ...candidate];
      const r = rehearse(s, u, ds, actions);
      const [made, ...more] = r.moves;
      if (
        more.length > 0 ||
        made?.kind !== "place" ||
        made.cell !== goal.cell ||
        made.n !== goal.n
      ) {
        continue;
      }
      out.push(...actions);
      s = r.state;
      u = r.ui;
      found = true;
      break;
    }
    // Nothing here writes the number: the midend reports the step unplayable.
    if (!found) return [];
  }
  return out;
}

// --- presets -------------------------------------------------------

function mk(
  w: number,
  h: number,
  diff: number,
  mode: number,
  removeends: boolean,
  symmetrical: boolean,
): AscentParams {
  return { w, h, diff, mode, removeends, symmetrical };
}

// The menu's boards: one of each ruleset, and of each shape of Hex, which is
// what the menu's length leaves room for. Other sizes are a Custom away. A
// honeycomb is not the square board transposed, as it cannot be turned on its
// side: 6x8 is the size nearest upstream's 7x6 that draws taller than wide.
const BOARDS: AscentParams[] = [
  mk(6, 7, 0, MODE_ORTHOGONAL, false, false),
  mk(6, 8, 0, MODE_HONEYCOMB, false, false),
  mk(7, 7, DIFF_NORMAL, MODE_HEXAGON, false, false),
  mk(6, 7, 0, MODE_RECT, false, false),
];

const RULESET_ORTHOGONAL = 0;
const RULESET_HEX = 1;
const RULESET_CLASSIC = 2;
const CLASSIC = "Classic";
const EDGES = "Edges";
const SHAPE_KW = "board-shape";
const EDGES_KW = "edges";
const ON_THE_RECTANGLE = { [SHAPE_KW]: [SHAPE_RECTANGLE] };

/** The three puzzles, told apart by which squares are neighbors, fewest
 * first: four (Numbrix), six, and eight (Hidato). Edges (1to25) adds a clue
 * to Classic, so it is a modifier of it. */
const RULESETS: Ruleset[] = [
  {
    name: "Orthogonal",
    rule: "Squares side by side, never diagonally.",
    only: { ...ON_THE_RECTANGLE, [EDGES_KW]: false },
  },
  {
    name: "Hex",
    rule: "Hexagons that share a side.",
    only: { [SHAPE_KW]: [SHAPE_HONEYCOMB, SHAPE_HEXAGON], [EDGES_KW]: false },
  },
  {
    name: CLASSIC,
    rule: "Squares side by side or diagonal; corners are cut off to show the path may cross them.",
    only: ON_THE_RECTANGLE,
  },
];

/** Which of {@link RULESETS} a mode plays. */
function rulesetOf(mode: number): number {
  if (mode === MODE_ORTHOGONAL) return RULESET_ORTHOGONAL;
  return isHexagonal(mode) ? RULESET_HEX : RULESET_CLASSIC;
}

const menu: PresetBoards<AscentParams> = {
  boards: BOARDS,
  // The Honeycomb's Easy is the Hex section's.
  tiers: (p) => (p.mode === MODE_HEXAGON ? [DIFF_NORMAL, DIFF_HARD] : null),
  // Edges has no Easy.
  variants: [mk(5, 5, DIFF_NORMAL, MODE_EDGES, true, false)],
};

// --- params codec --------------------------------------------------

function defaultParams(): AscentParams {
  return { ...BOARDS[0] };
}

/** What a params string that names no mode or tier decodes over: upstream's
 * default, so such a string names the board it always did. */
const UNSAID = mk(6, 7, DIFF_EASY, MODE_RECT, false, false);

function encodeParams(p: AscentParams, full: boolean): string {
  let out = `${p.w}x${p.h}m${ASCENT_MODECHARS[p.mode]}`;
  if (full && p.removeends) out += "E";
  if (full) {
    out += `d${ASCENT_DIFFCHARS[p.diff]}`;
    if (p.symmetrical && p.mode !== MODE_EDGES) out += "S";
  }
  return out;
}

/** What a save holds for its mode where its board was entered, before this
 * decoder refused one, from an ID with a mode letter the game does not have.
 * That board was played as Classic, so its save opens as Classic. */
const UNKNOWN_MODE = "mundefined";

function decodeParams(s: string): AscentParams {
  const p = { ...UNSAID };
  const dims = parseDimensions(s);
  p.w = dims.w;
  p.h = dims.h;
  let i = dims.next;

  if (s.startsWith(UNKNOWN_MODE, i)) {
    p.mode = MODE_RECT;
    i += UNKNOWN_MODE.length;
  } else if (s[i] === "m") {
    p.mode = paramsLetter(s, i + 1, ASCENT_MODECHARS);
    i += 2;
  }
  if (s[i] === "E") {
    p.removeends = true;
    i++;
  }
  if (s[i] === "d") {
    p.diff = paramsLetter(s, i + 1, ASCENT_DIFFCHARS);
    i += 2;
  } else if (p.mode === MODE_EDGES) {
    p.diff = Math.max(p.diff, DIFF_NORMAL);
  }

  p.symmetrical = s[i] === "S";
  endParams(s, p.symmetrical ? i + 1 : i);
  return p;
}

/**
 * Does no board of this size, on this grid, need the tier asked for?
 *
 * Measured 2026-10-06 over every size of 18 squares or fewer and the boards
 * two wide up to 12 long: none in 40,000 to 800,000 tries a cell, and none in
 * 10,000 at the longest. The tiers are rungs a board needs and not a ladder of
 * size, so a tier is missing under one that is there: a 3x3 Classic has
 * Tricky and Hard boards and no Normal one. With diagonal moves a board two
 * wide has no Hard at any length counted, which past 12 is 3,500 tries at 16
 * long, 1,900 at 20 and 600 at 30. The honeycomb is not the same grid
 * turned round, so its 2x3 and 3x2 differ. {@link EDGES} had none missing.
 */
function lacksTier({ w, h, mode, diff }: AscentParams): boolean {
  const is = (a: number, b: number): boolean => w === a && h === b;
  const either = (a: number, b: number): boolean => is(a, b) || is(b, a);
  switch (mode) {
    case MODE_ORTHOGONAL:
      if (either(2, 2) || either(2, 3)) return true;
      return diff === DIFF_HARD && (either(2, 4) || either(2, 5));
    case MODE_RECT:
      if (either(2, 2)) return true;
      if (diff === DIFF_HARD) return Math.min(w, h) === 2;
      return diff === DIFF_NORMAL && (either(2, 3) || is(3, 3));
    case MODE_HONEYCOMB:
      if (is(2, 2)) return true;
      if (is(2, 3)) return diff !== DIFF_TRICKY;
      if (is(3, 2)) return diff !== DIFF_NORMAL;
      return diff === DIFF_HARD && is(4, 2);
    case MODE_HEXAGON:
      return is(2, 3) || (diff === DIFF_NORMAL && is(3, 3));
    default:
      return false;
  }
}

function validateParams(p: AscentParams, full: boolean): string | null {
  const { w, h } = p;
  if (p.mode === MODE_HEXAGON && (h & 1) === 0) return "Height must be an odd number.";
  if (p.mode === MODE_HEXAGON && w <= Math.trunc(h / 2))
    return "Width must be more than half the height for a hexagon grid.";
  if (p.mode === MODE_EDGES && w === 2 && h === 2)
    return `${EDGES} mode needs a grid bigger than 2x2.`;
  if (full && p.diff > DIFF_EASY && lacksTier(p))
    return noSuchTier(
      `${w}x${h} ${boardWords(p.mode)} puzzle`,
      ASCENT_DIFFNAMES[p.diff],
    );
  return null;
}

const transposeSquareGrid = transposeDimensions<AscentParams>();

function shapeOf(mode: number): number {
  if (mode === MODE_HONEYCOMB) return SHAPE_HONEYCOMB;
  return mode === MODE_HEXAGON ? SHAPE_HEXAGON : SHAPE_RECTANGLE;
}

/** The shape's words in a label: the Rectangle is its ruleset's only board
 * and goes unsaid. */
function shapeWords(p: AscentParams): string | null {
  return isHexagonal(p.mode) ? ASCENT_SHAPE_NAMES[shapeOf(p.mode)] : null;
}

/** A mode's board in a refusal: its shape where the ruleset has two, and the
 * ruleset's own name otherwise. */
function boardWords(mode: number): string {
  return isHexagonal(mode)
    ? ASCENT_SHAPE_NAMES[shapeOf(mode)]
    : RULESETS[rulesetOf(mode)].name;
}

// One `mode` holds the ruleset, Edges and the shape. The ruleset is set first
// and picks a mode of its own; Edges then turns a Classic mode into its own
// or back; the shape chooses between the two hexagonal modes and is nothing's
// to set on a Rectangle.
const paramConfig: ParamConfigItem<AscentParams>[] = [
  rulesetItem<AscentParams>(RULESETS, {
    get: (p) => rulesetOf(p.mode),
    set: (p, v) => {
      if (v === rulesetOf(p.mode)) return;
      p.mode = [MODE_ORTHOGONAL, MODE_HONEYCOMB, MODE_RECT][v];
    },
  }),
  modifierItem<AscentParams>({
    kw: EDGES_KW,
    name: "Edge clues",
    type: "boolean",
    when: true,
    words: EDGES,
    slot: "kind",
    rule: "a number in an arrow round the grid points along the row, column or diagonal it lies on.",
    only: {
      "symmetrical-clues": false,
      [DIFFICULTY_KW]: [DIFF_NORMAL, DIFF_TRICKY, DIFF_HARD],
    },
    get: (p) => p.mode === MODE_EDGES,
    set: (p, v) => {
      if (v && p.mode === MODE_RECT) p.mode = MODE_EDGES;
      else if (!v && p.mode === MODE_EDGES) p.mode = MODE_RECT;
    },
  }),
  ...dimensionParamConfig<AscentParams>({
    doc: `Size of the grid in squares. The smallest boards lack some difficulties: a 2x2 has only Easy puzzles, a 3x3 ${CLASSIC} or ${ASCENT_SHAPE_NAMES[SHAPE_HEXAGON]} board has none at Normal, and a ${CLASSIC} board two squares wide has none at Hard.`,
    bounds: { min: 2, max: 50 },
    // The path's numbers run to the area, and a typed number stops at three
    // digits.
    maxArea: 999,
    size: (p) => (p.mode === MODE_HEXAGON ? `Size ${p.w}` : `${p.w}x${p.h}`),
  }),
  {
    kw: "always-show-start-and-end-points",
    name: "Always show start and end points",
    type: "boolean",
    doc: "When enabled, the first and last number are always given. Disable this option for an added challenge.",
    label: {
      slot: "tail",
      // Every Edges preset hides its ends and every other one shows them, so
      // only a departure from that is worth saying.
      words: (p) =>
        p.removeends === (p.mode === MODE_EDGES)
          ? null
          : p.removeends
            ? "hidden ends"
            : "shown ends",
    },
    get: (p) => !p.removeends,
    set: (p, v) => {
      p.removeends = !v;
    },
  },
  {
    kw: "symmetrical-clues",
    name: "Symmetrical clues",
    type: "boolean",
    doc: "When enabled, all given numbers form a symmetric pattern. This usually leads to easier puzzles.",
    label: { slot: "tail", words: (p) => (p.symmetrical ? "symmetric" : null) },
    get: (p) => p.symmetrical,
    set: (p, v) => {
      p.symmetrical = v;
    },
  },
  {
    kw: SHAPE_KW,
    name: "Board shape",
    type: "choices",
    choices: ASCENT_SHAPE_NAMES,
    doc: `The outline of the board: ${ASCENT_SHAPE_NAMES.map((n) => `'${n}'`).join(", ")}. A ${ASCENT_SHAPE_NAMES[SHAPE_HONEYCOMB]} is a rectangle of hexagons, and a ${ASCENT_SHAPE_NAMES[SHAPE_HEXAGON]} is one large hexagon, whose size is the length of its middle row.`,
    label: { slot: "kind", words: shapeWords },
    get: (p) => shapeOf(p.mode),
    set: (p, v) => {
      if (!isHexagonal(p.mode) || v === SHAPE_RECTANGLE) return;
      p.mode = v === SHAPE_HEXAGON ? MODE_HEXAGON : MODE_HONEYCOMB;
    },
  },
  difficultyItem(ASCENT_DIFFNAMES, "diff"),
];

/** Ascent's difficulty contract (`engine/contract/difficulty.ts`). The generator's
 * tier gate asks the same of the ladder: whether it fills the board. */
const difficulty: DifficultyContract<AscentParams> = {
  solveAtCap: (p, desc, cap) => {
    const s = newAscentState(p, desc);
    return ascentSolve(s.grid, s.w, s.h, s.mode, cap).solved ? "solved" : "unsolved";
  },
};

const prefs: GamePref<AscentUi>[] = [
  {
    kw: "numpad",
    name: "Numpad inputs",
    type: "choices",
    choices: ["Enter numbers", "Move cursor"],
    get: (ui) => (ui.moveWithNumpad ? 1 : 0),
    set: (ui, v) => {
      ui.moveWithNumpad = v === 1;
    },
  },
  {
    kw: "auto-advance-runs",
    name: "Skip past already-placed numbers when advancing",
    type: "boolean",
    get: (ui) => ui.autoAdvanceRuns,
    set: (ui, v) => {
      ui.autoAdvanceRuns = v;
    },
  },
];

// --- solve & mistakes ----------------------------------------------

function solve(orig: AscentState): SolveResult<AscentMove> {
  const { grid: solved } = ascentSolve(orig.grid, orig.w, orig.h, orig.mode, DIFFCOUNT);
  const grid: number[] = new Array(orig.w * orig.h);
  for (let i = 0; i < grid.length; i++)
    grid[i] = solved[i] >= 0 ? solved[i] : NUMBER_EMPTY;
  return { ok: true, move: { kind: "solve", grid } };
}

function findMistakes(state: AscentState): readonly AscentMistake[] {
  const w = state.w;
  const h = state.h;
  const s = w * h;
  const clues = new Int16Array(s);
  for (let i = 0; i < s; i++)
    clues[i] = state.immutable[i] ? state.grid[i] : NUMBER_EMPTY;

  const answer = ascentSolve(clues, w, h, state.mode, DIFFCOUNT);
  if (!answer.solved) return [];

  const out: AscentMistake[] = [];
  for (let i = 0; i < s; i++) {
    if (!state.immutable[i] && state.grid[i] >= 0 && answer.grid[i] !== state.grid[i])
      out.push({ cell: i });
  }
  return out;
}

// --- text format ---------------------------------------------------

function textFormat(state: AscentState): string | null {
  if (isHexagonal(state.mode)) return null; // game_can_format_as_text_now
  const w = state.w;
  const h = state.h;
  const space = w * h >= 100 ? 3 : 2;
  const cell = (n: number): string => {
    if (n >= 0) return String(n + 1);
    if (n === NUMBER_WALL) return "#";
    if (n === NUMBER_BOUND) return " ";
    return ".";
  };
  return gridText(
    w,
    h,
    (x, y) => {
      const n = state.grid[y * w + x];
      return cell(isNumberEdge(n) ? fromNumberEdge(n) : n).padStart(space, " ");
    },
    { across: " " },
  );
}

// --- Game object ---------------------------------------------------

export const ascentGame: Game<
  AscentParams,
  AscentState,
  AscentMove,
  AscentUi,
  AscentDrawState,
  AscentMistake,
  AscentHighlights,
  AscentRung
> = {
  id: "ascent",
  preferredTileSize: 48,

  defaultParams,
  menu,
  encodeParams,
  decodeParams,
  validateParams,
  // A hexagonal grid turned on its side is a different tiling.
  transposeParams: (p) => (isHexagonal(p.mode) ? null : transposeSquareGrid(p)),
  paramConfig,
  prefs,

  newDesc: newAscentDesc,
  newState: newAscentState,
  newUi: newAscentUi,
  changedState,
  uiCodec: { encode: encodeAscentUi, decode: decodeAscentUi },
  interpretMove: interpretAscentMove,
  // The cursor also changes what is drawn of the squares around it.
  keysActAt: (s, { cursor }, ds) => {
    if (!cursor.visible) return null;
    const i = cursor.y * s.w + cursor.x;
    const c = cellCenter(i, s.w, s.mode, ds.tileSize, ds.offsetX, ds.offsetY);
    return { x: c.cx, y: c.cy };
  },
  executeMove: executeAscentMove,
  // A number can be written into any empty square only by typing it, and the
  // hint places numbers no chain of taps reaches; on touch this is the way.
  requestKeys: numberKeys,

  solve,
  rules,
  callouts: rulesCallouts(rules, { cell: drawnAs(SQUARE, (i) => i) }),
  findMistakes,
  clearMistakes: (_state, mistakes) =>
    mistakes.map(({ cell }) => ({ kind: "clear", cell })),
  hint: {
    // `findMistakes` compares every entered number with the unique solution, so
    // a board it passes, the only kind the midend asks about, is one the hint may
    // deduce from.
    plan: ascentHint,
    rungs: ASCENT_RUNGS,
    marks: {
      roles: {
        ring: "the square the step fills. When the step fills a whole run at once, each square it fills is ringed, with the line of its only route, from one end to the other, inside the rings: *the drawn route*, in its words.",
        outline: `what the step reasons from: the numbers the new one sits between, a dead end's one way in, the squares a missing run has to step through, and in ${EDGES} mode an arrow the step reads.`,
        stripes:
          "the row, column or diagonal an arrow points along, or every square a run of missing numbers can reach.",
      },
    },
    keepTrack: ascentKeepTrack,
    gesture: hintGesture,
  },
  difficulty,
  textFormat,

  status: (s) => (isSolved(s) ? "solved" : "ongoing"),

  colors: ascentColors,
  computeSize: (p, tileSize) => ascentComputeSize(p.w, p.h, p.mode, tileSize),
  newDrawState: newAscentDrawState,
  redraw: redrawAscent,
};

registerGame(ascentGame);
