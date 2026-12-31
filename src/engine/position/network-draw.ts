/**
 * A planning game's network drawn: the wires on each square, lit where power
 * reaches them, the source and the loose ends, and the barriers between the
 * squares. A line that slides goes round the edge, as tiles do, and joins
 * nothing on its way, so no power crosses it.
 */

import { cellCorner } from "../board/geometry.ts";
import {
  D,
  DIRECTIONS,
  dirCount,
  dirX,
  dirY,
  L,
  opposite,
  R,
  U,
} from "../board/square-edges.ts";
import { mkhighlight } from "../color/color-mkhighlight.ts";
import { TWO } from "../color/colors.ts";
import { cellSurface, GRID_DARK, INK, surfaceGrid } from "../color/palette.ts";
import { COL_HINT_OUTLINE, FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { type MarkKind, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect, Size } from "../contract/types.ts";
import { wireDistance } from "../mechanics/wires.ts";
import { drawMarkSides, MARK_ALL } from "../render/hint-mark.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { WIN_NONE, type WinTone, winSlot } from "../render/win-wave.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import {
  drawArrows,
  drawMovingLine,
  MOVING,
  motionOf,
  type SlidingLines,
} from "./line-draw.ts";
import { asLineSlide } from "./line-slide.ts";
import { acrossIn, barriersOf, type PoweredNetwork } from "./network.ts";
import type { Layers } from "./position-runtime.ts";
import { arrowBorder, type PositionDrawState } from "./render.ts";

/** What a board of wires draws. */
export interface NetworkDraw {
  readonly network: {
    /** The layer of the network's wires. */
    readonly layer: string;
    /** What a square's marks name its piece as. */
    readonly sort: string;
    /** What the status bar calls the lit squares. */
    readonly count: string;
  };
}

/** A piece by its cell, since like pieces have no other name. */
export const wiredKind = ({ network }: NetworkDraw): MarkKind<number> => ({
  name: network.sort,
  key: String,
});

/** The line between two squares, and the board's edge. */
const COL_GRID = FIRST_GAME_SLOT;
export const COL_WIRE = FIRST_GAME_SLOT + 1;
export const COL_END = FIRST_GAME_SLOT + 2;
export const COL_LIT = FIRST_GAME_SLOT + 3;
export const COL_BARRIER = FIRST_GAME_SLOT + 4;
const COL_FACE = FIRST_GAME_SLOT + 5;
const COL_ARROW = FIRST_GAME_SLOT + 6;

export function networkColors(defaultBackground: Color): Color[] {
  const { background, lowlight } = mkhighlight(defaultBackground);
  const out = rolePalette(background);
  out[COL_GRID] = surfaceGrid(background);
  out[COL_WIRE] = INK;
  out[COL_END] = TWO[0];
  out[COL_LIT] = TWO[1];
  out[COL_BARRIER] = GRID_DARK;
  out[COL_FACE] = cellSurface(background);
  out[COL_ARROW] = lowlight;
  return out;
}

/** What one square shows. */
interface Wired {
  readonly arms: number;
  /** The sides whose neighbor has an arm to this square. */
  readonly met: number;
  readonly lit: boolean;
  readonly source: boolean;
  readonly tone: WinTone;
  readonly ringed: boolean;
  readonly outlined: boolean;
}

/** A square's cache key. `met` shows on its grid lines alone, and one of those
 * changes only with the arms of the square across it, which paints it too. */
const keyOf = (s: Wired): number =>
  s.arms |
  (s.lit ? 1 << 4 : 0) |
  (s.tone << 5) |
  (s.ringed ? 1 << 7 : 0) |
  (s.outlined ? 1 << 8 : 0);

/**
 * Paint one square, its top left corner at `at`, with the grid lines on all
 * four of its sides, which it shares. Two neighbors paint the line between
 * them alike, whichever is painted last: ink where either has an arm to it,
 * as wide as a wire that is not lit, and the light where both have.
 */
function drawWired(dr: GameDrawing, ts: number, at: Point, s: Wired): void {
  dr.drawRect({ ...at, w: ts + 1, h: ts + 1 }, COL_GRID);
  const face = { x: at.x + 1, y: at.y + 1, w: ts - 1, h: ts - 1 };
  dr.drawRect(face, COL_FACE);

  const mid = ts >> 1;
  /** Side `d`'s wire from `near` to `far` pixels off the middle, `half` wide
   * either side of it. */
  const wire = (d: number, near: number, far: number, half: number): Rect => {
    const along = (step: number): readonly [number, number] =>
      step === 0 ? [-half, half] : step > 0 ? [near, far] : [-far, -near];
    const [[x0, x1], [y0, y1]] = [along(dirX(d)), along(dirY(d))];
    return {
      x: at.x + mid + x0,
      y: at.y + mid + y0,
      w: x1 - x0 + 1,
      h: y1 - y0 + 1,
    };
  };
  /** How far the grid line on side `d` is from the middle. */
  const lineOn = (d: number): number => (d === R || d === D ? ts - mid : mid);

  // Net draws its wires at the same weight.
  const thick = Math.floor((ts + 47) / 48);
  const core = 2 * thick - 1;
  // The flash lights the wires and not the square. A lit wire is near the
  // flash's yellow already, so it is wider in the flash as well.
  const swell = s.tone === WIN_NONE ? 0 : thick;
  const light = s.tone === WIN_NONE ? COL_LIT : winSlot(s.tone);
  for (const d of DIRECTIONS)
    if ((s.arms | s.met) & d)
      dr.drawRect(
        wire(d, lineOn(d), lineOn(d), core),
        s.arms & s.met & d && s.lit ? COL_LIT : COL_WIRE,
      );
  // All the ink goes under all the light, so no arm's rim crosses another.
  const arms = DIRECTIONS.filter((d) => s.arms & d);
  const rim = s.lit ? core + 1 + swell : core;
  for (const d of arms) dr.drawRect(wire(d, -rim, lineOn(d) - 1, rim), COL_WIRE);
  if (s.lit)
    for (const d of arms) {
      const half = core + swell;
      dr.drawRect(wire(d, -half, lineOn(d) - 1, half), light);
    }

  if (s.source || dirCount(s.arms) === 1) {
    const half = Math.floor(ts * 0.24);
    const box = (by: number): Rect => wire(R, -by, by, by);
    dr.drawRect(box(half + thick - 1), COL_WIRE);
    if (!s.source) dr.drawRect(box(half - 1), s.lit ? light : COL_END);
  }

  const inner = Math.max(2, Math.round(ts / 16));
  if (s.ringed) dr.drawRing(face, NOTHING_TO_CLEAR, inner);
  if (s.outlined)
    drawMarkSides(dr, { box: face, outer: 0, inner }, MARK_ALL, COL_HINT_OUTLINE);
}

/** The wall on side `d` of the square at `at`: the line between two squares
 * and a pixel either side of it, past both its ends, so walls that meet
 * leave no notch. */
function wallOn(ts: number, { x, y }: Point, d: number): Rect {
  const long = ts + 3;
  return d === L || d === R
    ? { x: x - 1 + (d === R ? ts : 0), y: y - 1, w: 3, h: long }
    : { x: x - 1, y: y - 1 + (d === D ? ts : 0), w: long, h: 3 };
}

/** Where a mark of `hint` is drawn while `motion` shows its slide: the step
 * stays until its slide has been shown, so its mark names the cell its piece
 * has left, and rides to the one that piece is on its way to. */
function ridingWith(
  hint: { readonly move: unknown } | null,
  motion: ReturnType<typeof motionOf> | null,
): (c: number) => number {
  const asked = asLineSlide(hint?.move);
  const { cells = [], slid = null } = motion ?? {};
  const by = slid && asked?.slide === slid.slide && asked.by === slid.by ? slid.by : 0;
  return (c) =>
    cells.includes(c)
      ? cells[(cells.indexOf(c) + by + cells.length) % cells.length]
      : c;
}

/** The sides of square `c` whose neighbor there has an arm toward it. */
function armsMet(wires: ArrayLike<number>, c: number, { w, h }: Size): number {
  const x = c % w;
  const y = Math.floor(c / w);
  return DIRECTIONS.filter((d) => {
    const [nx, ny] = [x + dirX(d), y + dirY(d)];
    const there = nx >= 0 && nx < w && ny >= 0 && ny < h;
    return there && wires[ny * w + nx] & opposite(d);
  }).reduce((all, d) => all | d, 0);
}

/** Paint the board `draw` describes, which is `network`'s, and whose lines
 * `sliding` says slide. */
export function redrawNetwork<P extends Layers, B, M>(
  draw: NetworkDraw,
  network: PoweredNetwork<never, never>,
  sliding: SlidingLines,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, flash, hint } = frame;
  const { board, position } = state;
  const { w, h } = board;
  const { layer } = draw.network;
  const ts = ds.tileSize;
  const b = arrowBorder(ts);
  const sp = sliding.spaceOf(state);
  const source = network.source(sp);
  const barriers = barriersOf(acrossIn(network, board.dealt));
  const motion = motionOf(sliding, frame, ts);
  const onLine = new Set(motion?.cells);
  const wires = position[layer];
  const joined = wires.map((v, c) => (onLine.has(c) ? 0 : v));
  // `P` and `B` are the module's own, which its network reads.
  const lit = new Set(
    network.lit({ ...position, [layer]: joined } as never, sp, board.dealt as never),
  );
  const reach = flash.winning
    ? wireDistance(
        w,
        h,
        Uint8Array.from(wires),
        barriers,
        source % w,
        Math.floor(source / w),
      )
    : null;

  const marks = stepMarks(hint ?? frame.deadEnd);
  const kind = wiredKind(draw);
  const outlined = new Set(marks.of("outline", kind));
  const ringed = new Set(marks.of("ring", kind).map(ridingWith(hint ?? null, motion)));
  const wiredAt = (c: number): Wired => {
    return {
      arms: wires[c],
      met: onLine.has(c) ? 0 : armsMet(joined, c, { w, h }),
      lit: lit.has(c) && !onLine.has(c),
      source: c === source,
      // A flash that is no win, a loss's blink, tones every square alike.
      tone:
        reach === null ? flash.win(0) : reach[c] >= 0 ? flash.win(reach[c]) : WIN_NONE,
      ringed: ringed.has(c),
      outlined: outlined.has(c),
    };
  };
  const cornerOf = (c: number): Point => cellCorner(c, w, ts, b);

  let painted = motion !== null;
  const squares = Array.from({ length: w * h }, (_, c) => wiredAt(c));
  squares.forEach((s, c) => {
    if (!ds.tiles.changed(c, onLine.has(c) ? MOVING : keyOf(s)) || onLine.has(c))
      return;
    drawWired(dr, ts, cornerOf(c), s);
    painted = true;
  });
  if (motion !== null)
    drawMovingLine(dr, motion, ts, { ground: COL_GRID, edge: 1 }, cornerOf, (at, c) =>
      drawWired(dr, ts, at, squares[c]),
    );
  // A wall is over the edges of the squares beside it, and never moves.
  if (painted)
    barriers.forEach((walls, c) => {
      for (const d of [R, U, L, D])
        if (walls & d) dr.drawRect(wallOn(ts, cornerOf(c), d), COL_BARRIER);
    });
  const inks = { plain: COL_ARROW, outline: COL_WIRE };
  drawArrows(sliding, dr, ds, frame, ringed.size > 0, inks);
}
