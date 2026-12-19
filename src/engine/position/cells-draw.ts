/**
 * A planning game's drawing where its description draws `cells`: layers of
 * kinds of square, each value a painter, painted bottom layer first on the
 * grid's thin line, and the `mover`, a token on a once layer, on top. A
 * cell's key holds everything it shows, the token and its arrow included, so
 * the board is the ordinary per-tile diff
 * (docs/rendering.md § "The tile cache and the diff key") and a token that
 * moves repaints the two squares it leaves and reaches.
 */

import { mkhighlight } from "../color/color-mkhighlight.ts";
import { BLACK, WHITE } from "../color/colors.ts";
import {
  cellSurface,
  DRAG_ADD,
  GOAL,
  INK,
  MOVED,
  pitFill,
  surfaceGrid,
  wallFill,
} from "../color/palette.ts";
import {
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, JOURNEY, type Journey, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect, Size } from "../contract/types.ts";
import { octantOf } from "../input/octants.ts";
import { liveDrag } from "../input/pointer.ts";
import { drawRectOutline, glyphFont } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { drawMarkSides, MARK_ALL } from "../render/hint-mark.ts";
import { connect, type Outline, spot } from "../render/path-arrow.ts";
import { drawPiece, pieceOutline } from "../render/piece.ts";
import { drawMine } from "../render/pieces/mine.ts";
import { NOTHING_TO_CLEAR, textBox } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, type WinTone, winSlot } from "../render/win-wave.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { border, type PositionDrawState } from "./render.ts";

export const PAINTERS = [
  "floor",
  "wall",
  "gem",
  "mine",
  "stop",
  "pit",
  "deepPit",
  "target",
  "barrel",
] as const;
export type Painter = (typeof PAINTERS)[number];

/** One layer of a board of cells, a painter for each of its values. */
export interface CellsLayer {
  readonly layer: string;
  /** The painter of each value, from 0. */
  readonly painters: readonly Painter[];
  /** A layer whose value, 1 to 26, is written on this layer's piece as the
   * letter A to Z, or null. */
  readonly letters: string | null;
}

/** What a board of cells draws. */
export interface CellsDraw {
  readonly cells: {
    /** The layers, the bottom one first. */
    readonly layers: readonly CellsLayer[];
    /** The once layer of the token on top, if there is one. */
    readonly mover: string | null;
    /** The move the token travels by, a square at a time, or null where it
     * goes along the line between its two squares. */
    readonly travel: string | null;
    /** The sort of a step's mark that is a push, named by two cells, the
     * piece's and the square it goes onto. */
    readonly pushes?: string;
  };
}

const COL_GRID = FIRST_GAME_SLOT;
export const COL_FLOOR = FIRST_GAME_SLOT + 1;
export const COL_WALL = FIRST_GAME_SLOT + 2;
export const COL_GEM = FIRST_GAME_SLOT + 3;
const COL_MINE = FIRST_GAME_SLOT + 4;
const COL_GLINT = FIRST_GAME_SLOT + 5;
const COL_OUTLINE = FIRST_GAME_SLOT + 6;
/** The swipe's aim arrow, "let go and you go this way". */
export const COL_AIM = FIRST_GAME_SLOT + 7;
const COL_PIT = FIRST_GAME_SLOT + 8;
const COL_DEEP_PIT = FIRST_GAME_SLOT + 9;
export const COL_BARREL = FIRST_GAME_SLOT + 10;
const COL_LETTER = FIRST_GAME_SLOT + 11;

export function cellsColors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_GRID] = surfaceGrid(background);
  out[COL_FLOOR] = cellSurface(background);
  out[COL_WALL] = wallFill(background);
  // A gem and a target are both where a piece is to go: a place, so a hue.
  out[COL_GEM] = GOAL;
  out[COL_PIT] = pitFill(mkhighlight(background).lowlight);
  out[COL_DEEP_PIT] = INK;
  out[COL_BARREL] = MOVED;
  // `WHITE`, not `PAPER`: the letter is read against the barrel's fill, which
  // is one color in both schemes.
  out[COL_LETTER] = WHITE;
  // `BLACK` and `WHITE`, not `INK` and `PAPER`: a mine is a black ball with a
  // glint on it in both schemes.
  out[COL_MINE] = BLACK;
  out[COL_GLINT] = WHITE;
  out[COL_OUTLINE] = INK;
  out[COL_AIM] = DRAG_ADD;
  return out;
}

export const newCellsDrawState = (
  { w, h }: { readonly w: number; readonly h: number },
  tileSize: number,
): PositionDrawState => ({ tileSize, tiles: new TileCache(w * h, { words: 6 }) });

/** The eight directions, as the offsets the token's arrow points along,
 * clockwise from north. */
const DIRECTIONS: readonly Point[] = [
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
  { x: -1, y: -1 },
];

// What a cell shows besides its values.
const TOKEN = 1 << 0;
const LOST = 1 << 1;
const OUTLINED = 1 << 2;
/** The walls beside a wall that its block joins: left, up, and the corner. */
const JOIN_LEFT = 1 << 3;
const JOIN_UP = 1 << 4;
const JOIN_CORNER = 1 << 5;
/** One more than the arrow's direction, from bit 6. */
const AIM_SHIFT = 6;
/** The arrow is the hint's, not the player's. */
const HINTED = 1 << 10;
/** The win flash's tone, from bit 11. */
const TONE_SHIFT = 11;
/** A push the hint rings, or stripes, crosses this square. */
const RINGED = 1 << 13;
const STRIPED = 1 << 14;
/** The arrows of outlined pushes: from bit 15 one for each direction one
 * leaves this square along, from bit 23 one for each it arrives along. */
const LEAVES_SHIFT = 15;
const ARRIVES_SHIFT = 23;

/** What one layer paints on a square: its value's painter, and the letter
 * written on it, 0 for none. */
interface Paint {
  readonly painter: Painter;
  readonly letter: number;
}

/** A piece on its way across squares: what it paints, and where its middle is
 * from the square's being drawn, in pixels. */
interface Sprite {
  readonly paints: readonly Paint[];
  readonly at: Point;
}

/** The square `dx`, `dy` from the one being drawn: its middle, and the
 * outline of what stands on it, in pixels. */
type Beside = (
  dx: number,
  dy: number,
) => { readonly middle: Point; readonly standing: Outline };

/** The outlined pushes `flags` has leaving and arriving at the square being
 * drawn: each an arrow from the piece to the middle of the square it goes
 * onto, drawn by both squares. */
function drawPushes(dr: GameDrawing, ts: number, flags: number, beside: Beside): void {
  const here = beside(0, 0);
  for (let d = 0; d < DIRECTIONS.length; d++) {
    const { x: dx, y: dy } = DIRECTIONS[d];
    if (flags & (1 << (LEAVES_SHIFT + d)))
      connect(dr, ts, here.standing, spot(beside(dx, dy).middle), COL_HINT_OUTLINE);
    if (flags & (1 << (ARRIVES_SHIFT + d)))
      connect(dr, ts, beside(-dx, -dy).standing, spot(here.middle), COL_HINT_OUTLINE);
  }
}

/** What a square shows at rest: what stands on it, over its ground. */
interface Resting {
  readonly paints: readonly Paint[];
  readonly flags: number;
  readonly ground: number;
  readonly beside: Beside;
}

/** What is on its way across a square. */
interface Passing {
  /** A pushed piece on its way across this square, if one is. */
  readonly piece: Sprite | null;
  /** Where the traveling token's middle is from this square's, in pixels. */
  readonly travel: Point | null;
  /** The run a drag aims across this square, if it does: the arrow from
   * the piece it drags to the middle of the square it ends on, and whether
   * this is that square, which shows an outline where the piece will be. */
  readonly run: {
    readonly from: Outline;
    readonly to: Point;
    readonly ends: boolean;
  } | null;
}

function drawCell(
  dr: GameDrawing,
  at: Point,
  ts: number,
  { paints, flags, ground, beside }: Resting,
  { piece, travel, run }: Passing,
): void {
  const { x, y } = at;
  const face = { x: x + 1, y: y + 1, w: ts - 1, h: ts - 1 };
  const half = Math.floor(ts / 2);
  const middle = { x: x + half, y: y + half };
  const lost = (flags & LOST) !== 0;
  // The square owns the grid lines on its left and top, so a piece crossing
  // one is drawn over it. A wall's block runs over the line it shares with
  // another wall, so walls that touch are one mass.
  dr.clip({ x, y, w: ts, h: ts });
  dr.drawRect(
    { x, y: y + 1, w: 1, h: ts - 1 },
    flags & JOIN_LEFT ? COL_WALL : COL_GRID,
  );
  dr.drawRect({ x: x + 1, y, w: ts - 1, h: 1 }, flags & JOIN_UP ? COL_WALL : COL_GRID);
  dr.drawRect({ x, y, w: 1, h: 1 }, flags & JOIN_CORNER ? COL_WALL : COL_GRID);
  dr.drawRect(face, ground);
  if (flags & STRIPED) dr.drawHatch(face, hatchPeriod(ts));
  for (const paint of paints) drawPaint(dr, at, ts, paint, ground, lost);
  if (piece !== null)
    for (const paint of piece.paints)
      drawPaint(dr, { x: x + piece.at.x, y: y + piece.at.y }, ts, paint, ground, false);

  // A ring in the margin a piece leaves round itself, clear of its letter;
  // an outline on the square's edge, clear of a stop square's own circle and
  // of a ring on the same square.
  const outer = half - 1;
  if (flags & RINGED) {
    const letter = paints.findLast((p) => p.letter > 0)?.letter ?? 0;
    dr.drawRing(
      { x: middle.x - outer, y: middle.y - outer, w: 2 * outer, h: 2 * outer },
      letter > 0
        ? {
            enclose: [
              textBox(middle, glyphFont(half), String.fromCharCode(64 + letter)),
            ],
            avoid: [],
          }
        : NOTHING_TO_CLEAR,
      2,
    );
  }
  if (flags & OUTLINED)
    drawMarkSides(dr, { box: face, outer: 0, inner: 2 }, MARK_ALL, COL_HINT_OUTLINE);
  drawPushes(dr, ts, flags, beside);
  if (flags & TOKEN)
    drawToken(
      dr,
      ts,
      at,
      lost,
      ((flags >> AIM_SHIFT) & 15) - 1,
      (flags & HINTED) !== 0,
    );
  else if (travel !== null)
    drawToken(dr, ts, { x: x + travel.x, y: y + travel.y }, false, -1);
  if (run !== null) {
    // Three nested squares, a line that reads, where the piece will stand:
    // a run of one square has an arrow too short to see under a finger.
    const landing = (k: number) =>
      squareRound(run.to.x, run.to.y, Math.floor((ts * 2) / 7) + k);
    connect(dr, ts, run.from, { rect: landing(2) }, COL_AIM);
    if (run.ends) for (let k = 0; k < 3; k++) drawRectOutline(dr, landing(k), COL_AIM);
  }
  dr.unclip();
  dr.drawUpdate({ x, y, w: ts, h: ts });
}

/** The pixels `r` out from `(cx, cy)` on every side, as a box. */
function squareRound(cx: number, cy: number, r: number): Rect {
  return { x: cx - r, y: cy - r, w: 2 * r + 1, h: 2 * r + 1 };
}

/** The box a barrel is drawn in round `middle`: a square where the token is
 * a disc, so the two are told apart by shape, its corners inside a target's
 * ring. */
function barrelBox(middle: Point, ts: number): Rect {
  const side = Math.floor((ts * 3) / 4);
  return { x: middle.x - side / 2, y: middle.y - side / 2, w: side, h: side };
}

/** The outline of what `paints` stand on the square whose middle is
 * `middle`: a barrel's, or the middle where nothing does. */
const standingOutline = (
  paints: readonly Paint[],
  middle: Point,
  ts: number,
): Outline =>
  paints.some((p) => p.painter === "barrel")
    ? pieceOutline(barrelBox(middle, ts), "square")
    : spot(middle);

/** One layer's painter on the square at `at`, whose floor is `ground`. */
function drawPaint(
  dr: GameDrawing,
  at: Point,
  ts: number,
  { painter, letter }: Paint,
  ground: number,
  lost: boolean,
): void {
  const { x, y } = at;
  const face = { x: x + 1, y: y + 1, w: ts - 1, h: ts - 1 };
  const half = Math.floor(ts / 2);
  const cx = x + half;
  const cy = y + half;
  // A pit, a target's ring: the width a piece leaves round itself.
  const sunk = Math.floor((ts * 3) / 7);
  const disc = (r: number, fill: number) =>
    dr.drawCircle({ x: cx, y: cy }, r, fill, COL_OUTLINE);

  // The mine a lost token sits on is hidden by the splat.
  if (painter === "wall") dr.drawRect(face, COL_WALL);
  else if (painter === "pit") disc(sunk, COL_PIT);
  else if (painter === "deepPit") disc(sunk, COL_DEEP_PIT);
  else if (painter === "target") {
    // A ring as wide as a barrel leaves round itself, so an empty target and
    // a filled one are the same ring with and without the barrel in it.
    disc(sunk, COL_GEM);
    disc(Math.floor(ts / 3), ground);
  } else if (painter === "barrel") {
    drawPiece(dr, barrelBox({ x: cx, y: cy }, ts), "square", COL_BARREL);
    if (letter > 0)
      dr.drawText(
        { x: cx, y: cy },
        glyphFont(half),
        COL_LETTER,
        String.fromCharCode(64 + letter),
      );
  } else if (painter === "mine" && !lost) {
    drawMine(dr, { x: cx, y: cy }, ts, {
      body: COL_MINE,
      glint: COL_GLINT,
      outline: COL_OUTLINE,
    });
  } else if (painter === "stop") {
    // A ring: an outlined circle with its horizontal and vertical bands erased.
    const band = Math.floor((ts * 3) / 7);
    dr.drawCircle({ x: cx, y: cy }, band, -1, COL_OUTLINE);
    dr.drawRect({ x: x + band, y: y + 1, w: ts - 2 * band + 1, h: ts - 1 }, ground);
    dr.drawRect({ x: x + 1, y: y + band, w: ts - 1, h: ts - 2 * band + 1 }, ground);
  } else if (painter === "gem") {
    const r = Math.floor((ts * 5) / 14);
    dr.drawPolygon(
      [
        { x: cx, y: cy - r },
        { x: cx - r, y: cy },
        { x: cx, y: cy + r },
        { x: cx + r, y: cy },
      ],
      COL_GEM,
      COL_OUTLINE,
    );
  }
}

/** The ball, or the splat it is where it is lost, on the square at `x`, `y`,
 * and the arrow of the way it is aimed, if it is. */
function drawToken(
  dr: GameDrawing,
  ts: number,
  { x, y }: Point,
  lost: boolean,
  aim: number,
  hinted = false,
): void {
  const half = Math.floor(ts / 2);
  if (lost) {
    // A jagged splat: eight spikes out to the tile edge, with the gaps between
    // them pulled in to a quarter of the radius.
    const coords: Point[] = [];
    const reach = Math.floor((ts * 3) / 7);
    const unit = (d: number): Point => {
      const { x: dx, y: dy } = DIRECTIONS[d % DIRECTIONS.length];
      const len = Math.sqrt(dx * dx + dy * dy);
      return { x: dx / len, y: dy / len };
    };
    for (let d = 0; d < DIRECTIONS.length; d++) {
      const a = unit(d);
      const c = unit(d + 1);
      coords.push({
        x: x + half + Math.trunc(reach * a.x),
        y: y + half + Math.trunc(reach * a.y),
      });
      coords.push({
        x: x + half + Math.trunc((reach * (a.x + c.x)) / 4),
        y: y + half + Math.trunc((reach * (a.y + c.y)) / 4),
      });
    }
    dr.drawPolygon(coords, COL_ERROR, COL_OUTLINE);
    return;
  }
  dr.drawCircle(
    { x: x + half, y: y + half },
    Math.floor(ts / 3),
    COL_CURSOR,
    COL_OUTLINE,
  );
  if (aim >= 0) drawArrow(dr, ts, x, y, aim, hinted ? "hint" : COL_AIM);
}

/** An arrow out from the middle of the square at `x`, `y` along direction
 * `dir`. Diagonals are shortened so they stick out no further than the
 * orthogonals. */
function drawArrow(
  dr: GameDrawing,
  ts: number,
  x: number,
  y: number,
  dir: number,
  color: number | "hint",
): void {
  const half = Math.floor(ts / 2);
  const { x: dx, y: dy } = DIRECTIONS[dir];
  const scale = dx !== 0 && dy !== 0 ? 0.8 : 1;
  const reach = Math.floor((ts * 2) / 5);
  const ax = Math.trunc(reach * scale * dx);
  const ay = Math.trunc(reach * scale * dy);
  const px = -ay;
  const py = ax;
  const ox = x + half;
  const oy = y + half;
  const t = (n: number, d: number): number => Math.trunc(n / d);
  const shape = [
    { x: ox + t(px, 9), y: oy + t(py, 9) },
    { x: ox + t(px, 9) + t(ax * 2, 3), y: oy + t(py, 9) + t(ay * 2, 3) },
    { x: ox + t(px, 3) + t(ax * 2, 3), y: oy + t(py, 3) + t(ay * 2, 3) },
    { x: ox + ax, y: oy + ay },
    { x: ox - t(px, 3) + t(ax * 2, 3), y: oy - t(py, 3) + t(ay * 2, 3) },
    { x: ox - t(px, 9) + t(ax * 2, 3), y: oy - t(py, 9) + t(ay * 2, 3) },
    { x: ox - t(px, 9), y: oy - t(py, 9) },
  ];
  // The hint's arrow is the step's ring, so it is drawn in the ring's ink.
  if (color === "hint") dr.drawRingInkPolygon(shape, COL_OUTLINE);
  else dr.drawPolygon(shape, color, COL_OUTLINE);
}

/** Seconds a token takes to cross one square, before the root of the
 * distance: a long slide is faster per square than a short one. */
const SQUARE_TIME = 0.1;

/** The square of a once layer's token, or -1. */
function tokenAt(token: ArrayLike<number>): number {
  for (let c = 0; c < token.length; c++) if (token[c] !== 0) return c;
  return -1;
}

/** The squares a token is on from one square to another, in order, both
 * ends included. */
type Path = readonly number[];

/** A token's way from one position shown to the next: its squares, and the
 * piece it pushes, which goes `steps` squares from square `from` to `onto`
 * while the token goes from `path[at]` to `path[at + steps]`. */
export interface Travel {
  readonly path: Path;
  readonly push: {
    readonly from: number;
    readonly onto: number;
    readonly at: number;
    readonly steps: number;
  } | null;
}

/** How a token travels between two positions shown in turn: `dir` negative
 * where the second is the earlier, an undo's. */
export type TravelOf = (
  board: PositionBoard<unknown>,
  shown: Layers,
  next: Layers,
  dir: number,
) => Travel | null;

/** The rules a token's route is found by, on a board. */
export type RulesOn = (
  board: PositionBoard<unknown>,
) => PositionRules<Layers, { readonly move: string }>;

/** The squares along the line from `from` to `to` where it is a ray, else
 * the two ends. */
function lineOf(w: number, from: number, to: number): Path {
  const dx = (to % w) - (from % w);
  const dy = Math.floor(to / w) - Math.floor(from / w);
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return [from, to];
  return Array.from(
    { length: n + 1 },
    (_, k) => from + k * (Math.sign(dy) * w + Math.sign(dx)),
  );
}

/** The fewest moves `move` that take the token of layer `token` from `from`
 * to `to` in `p`, each played with the token alone moved, so what else
 * stands on the board stands in the way: null where none do. */
function routeOf(
  rules: PositionRules<Layers, { readonly move: string }>,
  p: Layers,
  token: string,
  move: string,
  from: number,
  to: number,
): Path | null {
  const size = p[token].length;
  const at = new Int32Array(size);
  const moved: Layers = { ...p, [token]: at };
  const prev = new Int32Array(size).fill(-1);
  prev[from] = from;
  const queue = [from];
  for (let q = 0; q < queue.length && prev[to] < 0; q++) {
    const c = queue[q];
    at[c] = 1;
    for (const m of rules.moves(moved, move)) {
      if (m.move !== move) continue;
      const n = tokenAt(rules.play(moved, m)[token]);
      if (n < 0 || prev[n] >= 0) continue;
      prev[n] = c;
      queue.push(n);
    }
    at[c] = 0;
  }
  if (prev[to] < 0) return null;
  const path = [to];
  for (let c = to; c !== from; c = prev[c]) path.push(prev[c]);
  return path.reverse();
}

/** Where the token, landing on `to`, pushed what stood on its line a run of
 * squares on, ahead of it: the square it pushed from, the one the piece
 * stood on and the one it lands on. A push is read as a square of another
 * layer that changed beside `to`, and the nearest square behind it, `to`
 * itself or one further back the opposite way, that changed too: a piece
 * pushed once stood on `to`, one pushed a run of squares further back. Null
 * where there is none. */
function pushedFrom(
  w: number,
  h: number,
  earlier: Layers,
  later: Layers,
  token: string,
  to: number,
): { behind: number; from: number; onto: number } | null {
  const changed = (c: number): boolean =>
    Object.keys(earlier).some((l) => l !== token && earlier[l][c] !== later[l][c]);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const x = to % w;
  const y = Math.floor(to / w);
  for (const { x: dx, y: dy } of DIRECTIONS) {
    if (!on(x + dx, y + dy) || !changed((y + dy) * w + x + dx)) continue;
    let [fx, fy] = [x, y];
    while (on(fx, fy) && !changed(fy * w + fx)) [fx, fy] = [fx - dx, fy - dy];
    if (!on(fx, fy) || !on(fx - dx, fy - dy)) continue;
    return {
      behind: (fy - dy) * w + fx - dx,
      from: fy * w + fx,
      onto: (y + dy) * w + x + dx,
    };
  }
  return null;
}

/** How the token of `draw` travels, its route found by `rulesOn`'s rules.
 * The route is found in the earlier position and an undo plays it backward,
 * so a move and its undo go the same way; it is kept for the pair of
 * positions last asked of, which each frame of one travel asks again. */
export function traveling(draw: CellsDraw, rulesOn: RulesOn | null): TravelOf {
  const { mover, travel } = draw.cells;
  let last: { shown: Layers; next: Layers; travel: Travel | null } | null = null;
  const find = (
    board: PositionBoard<unknown>,
    earlier: Layers,
    later: Layers,
  ): Travel | null => {
    if (mover === null) return null;
    const from = tokenAt(earlier[mover]);
    const to = tokenAt(later[mover]);
    if (from < 0 || to < 0 || from === to) return null;
    const line = { path: lineOf(board.w, from, to), push: null };
    if (travel === null || rulesOn === null) return line;
    const rules = rulesOn(board);
    // A push first: a run of them may end where a walk round the piece
    // could have gone too.
    const pushed = pushedFrom(board.w, board.h, earlier, later, mover, to);
    if (pushed === null) {
      const route = routeOf(rules, earlier, mover, travel, from, to);
      return route === null ? null : { path: route, push: null };
    }
    const walk = routeOf(rules, earlier, mover, travel, from, pushed.behind);
    // A move the route cannot explain (a barrel a deep pit took, which
    // changes nothing beyond it) changes at once, never through a wall.
    if (walk === null) return null;
    const run = lineOf(board.w, pushed.from, to);
    return {
      path: [...walk, ...run],
      push: {
        from: pushed.from,
        onto: pushed.onto,
        at: walk.length - 1,
        steps: run.length,
      },
    };
  };
  /** A travel played from its end: the push goes back over the same step. */
  const backward = ({ path, push }: Travel): Travel => ({
    path: path.toReversed(),
    push:
      push === null
        ? null
        : {
            from: push.onto,
            onto: push.from,
            at: path.length - 1 - push.at - push.steps,
            steps: push.steps,
          },
  });
  return (board, shown, next, dir) => {
    if (last?.shown !== shown || last.next !== next) {
      const found = dir < 0 ? find(board, next, shown) : find(board, shown, next);
      last = {
        shown,
        next,
        travel: found === null ? null : dir < 0 ? backward(found) : found,
      };
    }
    return last.travel;
  };
}

/** How long a move takes to show: the token's travel. */
export function cellsMoveTime(
  travelOf: TravelOf,
  board: PositionBoard<unknown>,
  was: Layers,
  now: Layers,
  dir: number,
): number {
  return timeOf(travelOf(board, was, now, dir));
}

/** How long the token takes along `travel`. */
const timeOf = (travel: Travel | null): number =>
  travel === null ? 0 : Math.sqrt(travel.path.length - 1) * SQUARE_TIME;

/** A mixed-radix code of what a square's layers paint, for its tile's key:
 * each layer's value, and a letter of 27 (none, then A to Z). */
function codeOf(
  layers: readonly CellsLayer[],
  value: (layer: string) => number,
): number {
  let code = 0;
  for (const { layer, painters, letters } of layers) {
    code = code * painters.length + value(layer);
    if (letters !== null) code = code * 27 + value(letters);
  }
  return code;
}

/** What a square's layers paint, bottom first, read by `value`. */
const paintsOf = (
  layers: readonly CellsLayer[],
  value: (layer: string) => number,
): Paint[] =>
  layers.map(({ layer, painters, letters }) => ({
    painter: painters[value(layer)],
    letter: letters === null ? 0 : value(letters),
  }));

/** Each square's flags for the marks a step names: outlined, and for a
 * push ringed or striped on the piece's square and the one it goes onto,
 * with an arrow leaving the one and arriving at the other. */
function markFlags(
  draw: CellsDraw,
  named: ReturnType<typeof stepMarks>,
  w: number,
  h: number,
): Int32Array {
  const index = (p: Point) => p.y * w + p.x;
  const flags = new Int32Array(w * h);
  for (const c of named.of("outline", CELL)) flags[index(c)] |= OUTLINED;
  const pushMarks = (role: "ring" | "stripes" | "outline") =>
    draw.cells.pushes === undefined ? [] : named.of(role, JOURNEY);
  const across = (j: Journey) => [index(j.from), index(j.to)];
  for (const c of pushMarks("ring").flatMap(across)) flags[c] |= RINGED;
  for (const c of pushMarks("stripes").flatMap(across)) flags[c] |= STRIPED;
  for (const j of pushMarks("outline")) {
    const d = octantOf(j.to.x - j.from.x, j.to.y - j.from.y);
    if (Math.max(Math.abs(j.to.x - j.from.x), Math.abs(j.to.y - j.from.y)) !== 1)
      throw new Error("cells: a push's mark is of two squares side by side");
    flags[index(j.from)] |= 1 << (LEAVES_SHIFT + d);
    flags[index(j.to)] |= 1 << (ARRIVES_SHIFT + d);
  }
  return flags;
}

/** The grid's lines, inside border `b`. */
function ruleGrid(dr: GameDrawing, b: number, ts: number, w: number, h: number): void {
  for (let y = 0; y <= h; y++)
    dr.drawLine({ x: b, y: b + y * ts }, { x: b + w * ts, y: b + y * ts }, COL_GRID, 1);
  for (let x = 0; x <= w; x++)
    dr.drawLine({ x: b + x * ts, y: b }, { x: b + x * ts, y: b + h * ts }, COL_GRID, 1);
}

/** How the wall at `(x, y)` joins the walls left of it, above it, and in
 * the corner between. */
function joinFlags(
  walls: (x: number, y: number) => boolean,
  x: number,
  y: number,
): number {
  const left = walls(x - 1, y);
  const up = walls(x, y - 1);
  return (
    (left ? JOIN_LEFT : 0) |
    (up ? JOIN_UP : 0) |
    (left && up && walls(x - 1, y - 1) ? JOIN_CORNER : 0)
  );
}

/** What the board shows mid-travel: each square's layers, the token between
 * two squares of its path, and the piece it pushes. */
interface TravelView {
  readonly travel: Travel | null;
  /** What square `c` of `layer` shows. */
  readonly shown: (layer: string, c: number) => number;
  /** Where the traveling token is, in squares, or `null` at rest. */
  readonly token: Point | null;
  /** The pushed piece, while it is on its way. */
  readonly piece: {
    readonly at: Point;
    readonly paints: ReturnType<typeof paintsOf>;
    readonly code: number;
  } | null;
}

function travelViewOf<P extends Layers, B, M>(
  layers: CellsDraw["cells"]["layers"],
  travelOf: TravelOf,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): TravelView {
  const { state, prev, animTime, dir } = frame;
  const { w } = state.board;
  // Mid-travel, the token is between two squares of its path and each square
  // that changed keeps what it was until the token reaches it, one off the
  // path until it arrives. A pushed piece leaves its square as the token
  // starts the step onto it and lands as the token ends that step.
  const travel =
    prev === null ? null : travelOf(state.board, prev.position, state.position, dir);
  const path = travel?.path ?? [];
  const push = travel?.push ?? null;
  const steps = Math.max(0, path.length - 1);
  const total = timeOf(travel);
  const along = travel === null ? 0 : total > 0 ? Math.min(1, animTime / total) : 1;
  const f = along * steps;
  const shown = (layer: string, c: number): number => {
    const now = state.position[layer][c];
    if (travel === null || prev === null) return now;
    const before = prev.position[layer][c];
    if (before === now) return now;
    if (push !== null && c === push.from) return f < push.at ? before : now;
    if (push !== null && c === push.onto)
      return f < push.at + push.steps ? before : now;
    const reach = path.indexOf(c);
    return f < (reach < 0 ? steps : reach) ? before : now;
  };
  /** Where `path` is `f` steps along, in squares. */
  const pointAt = (a: number, z: number, k: number): Point => ({
    x: (a % w) * (1 - k) + (z % w) * k,
    y: Math.floor(a / w) * (1 - k) + Math.floor(z / w) * k,
  });
  const i = Math.min(Math.floor(f), steps - 1);
  const token = travel === null ? null : pointAt(path[i], path[i + 1], f - i);
  // The pushed piece, while it is on its way: what its square's layers that
  // the push changes painted there before.
  const piece = (() => {
    if (push === null || prev === null || f < push.at || f >= push.at + push.steps)
      return null;
    const changed = layers.filter(
      (l) => prev.position[l.layer][push.from] !== state.position[l.layer][push.from],
    );
    const before = (l: string) => prev.position[l][push.from];
    return {
      at: pointAt(push.from, push.onto, (f - push.at) / push.steps),
      paints: paintsOf(changed, before).filter((p) => p.painter !== "floor"),
      code: codeOf(changed, before) + 1,
    };
  })();
  return { travel, shown, token, piece };
}

/** The way the token is aimed on a settled board, and the way the hint sends
 * it, -1 for none. */
function aimOf<P extends Layers, B, M>(
  frame: Frame<PositionState<P, B>, PositionUi, M>,
  token: Layers[string] | null,
): { aim: number; hinted: number } {
  const { ui, hint } = frame;
  const { w } = frame.state.board;
  // On a settled board, the swipe the player is aiming, else the way the hint
  // sends the token: toward the square it rings.
  const settled = frame.prev === null;
  const at = token === null ? -1 : tokenAt(token);
  const [ring] = settled && at >= 0 ? stepMarks(hint).of("ring", CELL) : [];
  const aiming = liveDrag(ui.aim);
  const hinted =
    ring === undefined || aiming !== null
      ? -1
      : octantOf(ring.x - (at % w), ring.y - Math.floor(at / w));
  return { aim: settled ? (aiming?.of.octant ?? hinted) : -1, hinted };
}

/** The token's flags on its square: whether the board is lost, the way it is
 * aimed, and whether that is the way the hint sends it. */
function tokenFlags(lost: boolean, aim: number, hinted: number): number {
  return (
    TOKEN |
    (lost ? LOST : 0) |
    ((aim + 1) << AIM_SHIFT) |
    (hinted >= 0 && aim === hinted ? HINTED : 0)
  );
}

/** Where `p`, a traveling token or the piece it pushes, is from square
 * (`x`, `y`) in pixels, while it overlaps that square; `null` when it does
 * not. */
function overlapOn(p: Point | null, x: number, y: number, ts: number): Point | null {
  if (p === null) return null;
  return Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1
    ? { x: Math.round((p.x - x) * ts), y: Math.round((p.y - y) * ts) }
    : null;
}

/** An overlap's part of a tile's key, 0 for none. */
function overlapKey(p: Point | null, ts: number): number {
  return p === null ? 0 : ((p.x + ts) << 12) | (p.y + ts) | (1 << 24);
}

/** The run a drag aims, from the square it drags to the one it ends on. */
function aimedRun(ui: PositionUi, settled: boolean) {
  const run = liveDrag(ui.run)?.of ?? null;
  return settled && run !== null && run.from >= 0 ? run : null;
}

/** The squares round the one at `x`, `y` on a board of `size` whose squares
 * show `paints`, inside border `b`: each one's middle, and what stands on
 * it, which is nothing off the board. */
function squaresOf(
  paints: readonly (readonly Paint[])[],
  { w, h }: Size,
  b: number,
  ts: number,
): (x: number, y: number) => Beside {
  return (x, y) => (dx, dy) => {
    const [sx, sy] = [x + dx, y + dy];
    const half = Math.floor(ts / 2);
    const middle = { x: b + sx * ts + half, y: b + sy * ts + half };
    const on = sx >= 0 && sx < w && sy >= 0 && sy < h;
    return {
      middle,
      standing: on ? standingOutline(paints[sy * w + sx], middle, ts) : spot(middle),
    };
  };
}

/** Paint the board `draw` describes. */
export function redrawCells<P extends Layers, B, M>(
  draw: CellsDraw,
  travelOf: TravelOf,
  isLost: (state: PositionState<P, B>) => boolean,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui, flash, hint } = frame;
  const { w, h } = state.board;
  const { layers, mover } = draw.cells;
  const ts = ds.tileSize;
  const b = border(ts);
  const token = mover === null ? null : state.position[mover];
  const { travel, shown, token: moving, piece } = travelViewOf(layers, travelOf, frame);
  const lost = isLost(state) && frame.prev === null;
  const named = stepMarks(hint ?? frame.deadEnd);
  const marked = markFlags(draw, named, w, h);
  const paints = Array.from({ length: w * h }, (_, c) =>
    paintsOf(layers, (l) => shown(l, c)),
  );
  const walls = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && paints[y * w + x].some((p) => p.painter === "wall");
  const settled = frame.prev === null;
  const { aim, hinted } = aimOf(frame, token);
  const run = aimedRun(ui, settled);
  const besideOf = squaresOf(paints, { w, h }, b, ts);
  const square = (c: number) => besideOf(c % w, Math.floor(c / w))(0, 0);
  const runs = new Set(run === null ? [] : lineOf(w, run.from, run.onto));
  if (ds.tiles.firstFrame()) ruleGrid(dr, b, ts, w, h);

  for (let c = 0; c < w * h; c++) {
    const x = c % w;
    const y = (c - x) / w;
    const wall = walls(x, y);
    const here = travel === null && token !== null && token[c] !== 0;
    let flags = marked[c] | (wall ? joinFlags(walls, x, y) : 0);
    if (here) flags |= tokenFlags(lost, aim, hinted);
    // The win lights the squares the token can be on: a wall's block covers
    // its tile.
    const tone: WinTone = wall ? 0 : flash.win(sweepStep(x, y));
    // Where the traveling token, and the piece it pushes, are from here, on
    // a square they overlap.
    const ball = overlapOn(moving, x, y, ts);
    const pushed = piece === null ? null : overlapOn(piece.at, x, y, ts);
    const aimed = run !== null && runs.has(c) ? run : null;
    if (
      !ds.tiles.changed(
        c,
        codeOf(layers, (l) => shown(l, c)),
        flags | (tone << TONE_SHIFT),
        overlapKey(ball, ts),
        overlapKey(pushed, ts),
        pushed === null || piece === null ? 0 : piece.code,
        aimed === null ? 0 : aimed.from * w * h + aimed.onto + 1,
      )
    )
      continue;
    const resting = {
      paints: paints[c],
      flags,
      ground: tone ? winSlot(tone) : COL_FLOOR,
      beside: besideOf(x, y),
    };
    drawCell(dr, { x: b + x * ts, y: b + y * ts }, ts, resting, {
      piece: pushed && piece && { paints: piece.paints, at: pushed },
      travel: ball,
      run: aimed && {
        from: square(aimed.from).standing,
        to: square(aimed.onto).middle,
        ends: c === aimed.onto,
      },
    });
  }
}

/** A board of cells as text: a character to a square, and the token's. */
export function cellsText(
  draw: CellsDraw,
  w: number,
  h: number,
  position: Layers,
  lost: boolean,
): string {
  const { layers, mover } = draw.cells;
  const glyphs: Readonly<Record<Painter, string>> = {
    floor: ".",
    wall: "#",
    gem: "*",
    mine: "x",
    stop: "o",
    pit: "_",
    deepPit: "=",
    target: "+",
    barrel: "$",
  };
  /** The glyph of the top layer that paints anything, a piece's letter for
   * it where it has one. */
  const glyphAt = (c: number): string => {
    const top = paintsOf(layers, (l) => position[l][c]).findLast(
      (p) => p.painter !== "floor",
    );
    if (top === undefined) return glyphs.floor;
    return top.letter > 0 ? String.fromCharCode(64 + top.letter) : glyphs[top.painter];
  };
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    for (let x = 0; x < w; x++) {
      const c = y * w + x;
      row +=
        mover !== null && position[mover][c] !== 0 ? (lost ? "!" : "@") : glyphAt(c);
    }
    rows.push(row);
  }
  return rows.join("\n");
}

/** A tile smaller than other position boards', which are a few squares to a
 * side where a field of cells is dozens. */
export const PREFERRED_CELLS_TILE = 32;
