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
import type { Layers } from "../solve/position-runtime.ts";
import { octantOf } from "./aim-input.ts";
import type { PositionState } from "./board.ts";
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

/** A token's travel between two positions: the squares from where it was to
 * where it is, which for a ray is the larger of the two offsets. Read off the
 * positions alone, so a move needs no record of its path. */
function travelOf(
  w: number,
  was: ArrayLike<number>,
  now: ArrayLike<number>,
): { readonly from: number; readonly to: number; readonly squares: number } | null {
  const from = tokenAt(was);
  const to = tokenAt(now);
  if (from < 0 || to < 0 || from === to) return null;
  const dx = Math.abs((to % w) - (from % w));
  const dy = Math.abs(Math.floor(to / w) - Math.floor(from / w));
  return { from, to, squares: Math.max(dx, dy) };
}

/** How long a move takes to show: the token's travel. */
export function cellsMoveTime(
  draw: CellsDraw,
  w: number,
  was: Layers,
  now: Layers,
): number {
  const { mover } = draw.cells;
  const travel = mover === null ? null : travelOf(w, was[mover], now[mover]);
  return travel === null ? 0 : Math.sqrt(travel.squares) * SQUARE_TIME;
}

/** Paint the board `draw` describes. */
export function redrawCells<P extends Layers, B, M>(
  draw: CellsDraw,
  isLost: (state: PositionState<P, B>) => boolean,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, prev, ui, flash, hint, animTime } = frame;
  const { w, h } = state.board;
  const { layer, painters, mover } = draw.cells;
  const ts = ds.tileSize;
  const b = border(ts);
  const token = mover === null ? null : state.position[mover];
  // Mid-travel, the token is between two squares and each square that changed
  // keeps what it was until the token reaches it.
  const travel =
    prev !== null && mover !== null
      ? travelOf(w, prev.position[mover], state.position[mover])
      : null;
  const total =
    prev === null ? 0 : cellsMoveTime(draw, w, prev.position, state.position);
  const along = travel === null ? 0 : total > 0 ? Math.min(1, animTime / total) : 1;
  const kinds =
    travel === null || prev === null
      ? state.position[layer]
      : state.position[layer].map((now, c) => {
          const before = prev.position[layer][c];
          if (before === now) return now;
          const reach = Math.max(
            Math.abs((c % w) - (travel.from % w)),
            Math.abs(Math.floor(c / w) - Math.floor(travel.from / w)),
          );
          return along * travel.squares < reach ? before : now;
        });
  const [tx, ty] =
    travel === null
      ? [0, 0]
      : [
          (travel.from % w) + along * ((travel.to % w) - (travel.from % w)),
          Math.floor(travel.from / w) +
            along * (Math.floor(travel.to / w) - Math.floor(travel.from / w)),
        ];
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
