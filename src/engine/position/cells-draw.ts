/**
 * A planning game's drawing where its description draws `cells`: a layer of
 * kinds of square, each value a painter (`floor`, `wall`, `gem`, `mine`,
 * `stop`), on the grid's thin line, and the `mover`, a token on a once layer,
 * on top. A cell's key holds everything it shows, the token and its arrow
 * included, so the board is the ordinary per-tile diff
 * (docs/rendering.md § "The tile cache and the diff key") and a token that
 * moves repaints the two squares it leaves and reaches.
 */

import { BLACK, WHITE } from "../color/colors.ts";
import {
  cellSurface,
  DRAG_ADD,
  GOAL,
  INK,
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
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point } from "../contract/types.ts";
import { drawMarkSides, MARK_ALL } from "../render/hint-mark.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, type WinTone, winSlot } from "../render/win-wave.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import { octantOf } from "./aim-input.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { border, type PositionDrawState } from "./render.ts";

export const PAINTERS = ["floor", "wall", "gem", "mine", "stop"] as const;
export type Painter = (typeof PAINTERS)[number];

/** What a board of cells draws. */
export interface CellsDraw {
  readonly cells: {
    /** The layer each square's kind is. */
    readonly layer: string;
    /** The painter of each value, from 0. */
    readonly painters: readonly Painter[];
    /** The once layer of the token on top, if there is one. */
    readonly mover: string | null;
    /** The move the token travels by, a square at a time, or null where it
     * goes along the line between its two squares. */
    readonly travel: string | null;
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

export function cellsColors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_GRID] = surfaceGrid(background);
  out[COL_FLOOR] = cellSurface(background);
  out[COL_WALL] = wallFill(background);
  out[COL_GEM] = GOAL;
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
): PositionDrawState => ({ tileSize, tiles: new TileCache(w * h, { words: 3 }) });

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

// What a cell shows besides its value (4 bits), packed above it.
const TOKEN = 1 << 4;
const LOST = 1 << 5;
const OUTLINED = 1 << 6;
/** The walls beside a wall that its block joins: left, up, and the corner. */
const JOIN_LEFT = 1 << 7;
const JOIN_UP = 1 << 8;
const JOIN_CORNER = 1 << 9;
/** One more than the arrow's direction, from bit 10. */
const AIM_SHIFT = 10;
/** The arrow is the hint's, not the player's. */
const HINTED = 1 << 14;

function drawCell(
  dr: GameDrawing,
  at: Point,
  ts: number,
  painter: Painter,
  flags: number,
  ground: number,
  /** Where the traveling token's middle is from this square's, in pixels. */
  travel: Point | null,
): void {
  const { x, y } = at;
  const face = { x: x + 1, y: y + 1, w: ts - 1, h: ts - 1 };
  const half = Math.floor(ts / 2);
  const cx = x + half;
  const cy = y + half;
  const lost = (flags & LOST) !== 0;
  dr.clip(face);
  dr.drawRect(face, ground);

  // The mine a lost token sits on is hidden by the splat.
  if (painter === "wall") dr.drawRect(face, COL_WALL);
  else if (painter === "mine" && !lost) {
    const r = half - 3;
    const spike = Math.floor(r / 6);
    // The mine's shape in the outline's ink a pixel proud of it, then the
    // mine: a rim, so a black mine stands off the dark scheme's floor.
    for (const [grow, color] of [
      [1, COL_OUTLINE],
      [0, COL_MINE],
    ]) {
      const s = spike + grow;
      const reach = r + grow;
      dr.drawCircle({ x: cx, y: cy }, Math.floor((5 * r) / 6) + grow, color, color);
      dr.drawRect({ x: cx - s, y: cy - reach, w: 2 * s + 1, h: 2 * reach + 1 }, color);
      dr.drawRect({ x: cx - reach, y: cy - s, w: 2 * reach + 1, h: 2 * s + 1 }, color);
    }
    // A glint, so it reads as a shiny sphere.
    const third = Math.floor(r / 3);
    dr.drawRect(
      { x: cx - third, y: cy - third, w: third, h: Math.floor(r / 4) },
      COL_GLINT,
    );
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

  // On the square's edge, clear of a stop square's own circle.
  if (flags & OUTLINED)
    drawMarkSides(dr, { box: face, outer: 0, inner: 2 }, MARK_ALL, COL_HINT_OUTLINE);
  if (flags & TOKEN)
    drawToken(
      dr,
      ts,
      x,
      y,
      lost,
      ((flags >> AIM_SHIFT) & 15) - 1,
      (flags & HINTED) !== 0,
    );
  else if (travel !== null) drawToken(dr, ts, x + travel.x, y + travel.y, false, -1);
  dr.unclip();
  // A wall's block runs over the grid line it shares with another wall, so
  // walls that touch are one mass.
  if (flags & JOIN_LEFT) dr.drawRect({ x, y: y + 1, w: 1, h: ts - 1 }, COL_WALL);
  if (flags & JOIN_UP) dr.drawRect({ x: x + 1, y, w: ts - 1, h: 1 }, COL_WALL);
  if (flags & JOIN_CORNER) dr.drawRect({ x, y, w: 1, h: 1 }, COL_WALL);
  dr.drawUpdate({ x, y, w: ts, h: ts });
}

/** The ball, or the splat it is where it is lost, on the square at `x`, `y`,
 * and the arrow of the way it is aimed, if it is. */
function drawToken(
  dr: GameDrawing,
  ts: number,
  x: number,
  y: number,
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

/** How a token travels between two positions shown in turn: `dir` negative
 * where the second is the earlier, an undo's. */
export type TravelOf = (
  board: PositionBoard<unknown>,
  shown: Layers,
  next: Layers,
  dir: number,
) => Path | null;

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

/** Where the token, landing on `to`, pushes what stood there one square on:
 * the square it pushes from, behind `to`. A push is read as a square of
 * another layer that changed at `to`, and one beside it the opposite way from
 * that square, which changed too. Null where there is none. */
function pushedFrom(
  w: number,
  h: number,
  earlier: Layers,
  later: Layers,
  token: string,
  to: number,
): number | null {
  const changed = (c: number): boolean =>
    Object.keys(earlier).some((l) => l !== token && earlier[l][c] !== later[l][c]);
  if (!changed(to)) return null;
  const x = to % w;
  const y = Math.floor(to / w);
  for (const { x: dx, y: dy } of DIRECTIONS) {
    const [ax, ay, bx, by] = [x + dx, y + dy, x - dx, y - dy];
    if (ax < 0 || ay < 0 || ax >= w || ay >= h) continue;
    if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
    if (changed(ay * w + ax)) return by * w + bx;
  }
  return null;
}

/** How the token of `draw` travels, its route found by `rulesOn`'s rules.
 * The route is found in the earlier position and an undo plays it backward,
 * so a move and its undo go the same way; it is kept for the pair of
 * positions last asked of, which each frame of one travel asks again. */
export function traveling(draw: CellsDraw, rulesOn: RulesOn | null): TravelOf {
  const { mover, travel } = draw.cells;
  let last: { shown: Layers; next: Layers; path: Path | null } | null = null;
  const find = (
    board: PositionBoard<unknown>,
    earlier: Layers,
    later: Layers,
  ): Path | null => {
    if (mover === null) return null;
    const from = tokenAt(earlier[mover]);
    const to = tokenAt(later[mover]);
    if (from < 0 || to < 0 || from === to) return null;
    if (travel === null || rulesOn === null) return lineOf(board.w, from, to);
    const rules = rulesOn(board);
    const route = routeOf(rules, earlier, mover, travel, from, to);
    if (route !== null) return route;
    const behind = pushedFrom(board.w, board.h, earlier, later, mover, to);
    const walk =
      behind === null ? null : routeOf(rules, earlier, mover, travel, from, behind);
    return walk === null ? lineOf(board.w, from, to) : [...walk, to];
  };
  return (board, shown, next, dir) => {
    if (last?.shown !== shown || last.next !== next) {
      const path =
        dir < 0 ? find(board, next, shown)?.toReversed() : find(board, shown, next);
      last = { shown, next, path: path ?? null };
    }
    return last.path;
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
const timeOf = (travel: Path | null): number =>
  travel === null ? 0 : Math.sqrt(travel.length - 1) * SQUARE_TIME;

/** Paint the board `draw` describes. */
export function redrawCells<P extends Layers, B, M>(
  draw: CellsDraw,
  travelOf: TravelOf,
  isLost: (state: PositionState<P, B>) => boolean,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, prev, ui, flash, hint, animTime, dir } = frame;
  const { w, h } = state.board;
  const { layer, painters, mover } = draw.cells;
  const ts = ds.tileSize;
  const b = border(ts);
  const token = mover === null ? null : state.position[mover];
  // Mid-travel, the token is between two squares of its path and each square
  // that changed keeps what it was until the token reaches it, one off the
  // path until it arrives.
  const travel =
    prev === null ? null : travelOf(state.board, prev.position, state.position, dir);
  const steps = travel === null ? 0 : travel.length - 1;
  const total = timeOf(travel);
  const along = travel === null ? 0 : total > 0 ? Math.min(1, animTime / total) : 1;
  const kinds =
    travel === null || prev === null
      ? state.position[layer]
      : state.position[layer].map((now, c) => {
          const before = prev.position[layer][c];
          if (before === now) return now;
          const reach = travel.indexOf(c);
          return along * steps < (reach < 0 ? steps : reach) ? before : now;
        });
  const [tx, ty] = (() => {
    if (travel === null) return [0, 0];
    const f = along * steps;
    const i = Math.min(Math.floor(f), steps - 1);
    const k = f - i;
    const [a, z] = [travel[i], travel[i + 1]];
    return [
      (a % w) * (1 - k) + (z % w) * k,
      Math.floor(a / w) * (1 - k) + Math.floor(z / w) * k,
    ];
  })();
  const lost = isLost(state) && frame.prev === null;
  const outlined = new Set(
    stepMarks(hint)
      .of("outline", CELL)
      .map((p) => p.y * w + p.x),
  );
  const walls = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && painters[kinds[y * w + x]] === "wall";
  // On a settled board, the swipe the player is aiming, else the way the hint
  // sends the token: toward the square it rings.
  const settled = frame.prev === null;
  const at = token === null ? -1 : tokenAt(token);
  const [ring] = settled && at >= 0 ? stepMarks(hint).of("ring", CELL) : [];
  const hinted =
    ring === undefined || (ui.aim !== null && ui.aim !== undefined)
      ? -1
      : octantOf(ring.x - (at % w), ring.y - Math.floor(at / w));
  const aim = settled ? (ui.aim ?? hinted) : -1;
  if (ds.tiles.firstFrame()) {
    // Rule the grid.
    for (let y = 0; y <= h; y++)
      dr.drawLine(
        { x: b, y: b + y * ts },
        { x: b + w * ts, y: b + y * ts },
        COL_GRID,
        1,
      );
    for (let x = 0; x <= w; x++)
      dr.drawLine(
        { x: b + x * ts, y: b },
        { x: b + x * ts, y: b + h * ts },
        COL_GRID,
        1,
      );
  }

  for (let c = 0; c < w * h; c++) {
    const x = c % w;
    const y = (c - x) / w;
    const painter = painters[kinds[c]];
    const wall = painter === "wall";
    const here = travel === null && token !== null && token[c] !== 0;
    let flags = outlined.has(c) ? OUTLINED : 0;
    if (here)
      flags |=
        TOKEN |
        (lost ? LOST : 0) |
        ((aim + 1) << AIM_SHIFT) |
        (hinted >= 0 && aim === hinted ? HINTED : 0);
    if (wall && walls(x - 1, y)) flags |= JOIN_LEFT;
    if (wall && walls(x, y - 1)) flags |= JOIN_UP;
    if (wall && walls(x - 1, y) && walls(x, y - 1) && walls(x - 1, y - 1))
      flags |= JOIN_CORNER;
    // The win lights the squares the token can be on: a wall's block covers
    // its tile.
    const tone: WinTone = wall ? 0 : flash.win(sweepStep(x, y));
    // The square the traveling token overlaps, and where it is from here.
    const near =
      travel !== null && Math.abs(tx - x) < 1 && Math.abs(ty - y) < 1
        ? { x: Math.round((tx - x) * ts), y: Math.round((ty - y) * ts) }
        : null;
    const where = near === null ? 0 : ((near.x + ts) << 12) | (near.y + ts) | (1 << 24);
    if (!ds.tiles.changed(c, kinds[c] | flags, tone, where)) continue;
    drawCell(
      dr,
      { x: b + x * ts, y: b + y * ts },
      ts,
      painter,
      flags,
      tone ? winSlot(tone) : COL_FLOOR,
      near,
    );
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
  const { layer, painters, mover } = draw.cells;
  const glyphs: Readonly<Record<Painter, string>> = {
    floor: ".",
    wall: "#",
    gem: "*",
    mine: "x",
    stop: "o",
  };
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    for (let x = 0; x < w; x++) {
      const c = y * w + x;
      row +=
        mover !== null && position[mover][c] !== 0
          ? lost
            ? "!"
            : "@"
          : glyphs[painters[position[layer][c]]];
    }
    rows.push(row);
  }
  return rows.join("\n");
}

/** A tile smaller than other position boards', which are a few squares to a
 * side where a field of cells is dozens. */
export const PREFERRED_CELLS_TILE = 32;
