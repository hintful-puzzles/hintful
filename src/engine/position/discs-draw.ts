/**
 * A planning game's drawing where its description draws `discs`: pieces on a
 * quiet surface (`render/piece.ts`). The board is a field of flat cells with
 * the grid's thin line between them; a disc is on its cell and a hole is a
 * small ring, a cell of the value that is `off` is no cell at all. The cursor
 * is corner brackets, a piece a `carry` gesture has lifted wears a ring, and
 * one the pointer drags rides a blitter with its source drawn as a hole.
 * Discs may be `numbered`, each then in the color of its number, so that equal
 * ones are found at a glance, and a hole is a square gone for good, drawn as the
 * bare board.
 */

import { SHAPE_FILLS, TWO } from "../color/colors.ts";
import {
  cellSurface,
  GRID_DARK,
  HELD,
  INK,
  PAPER,
  surfaceGrid,
} from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, JOURNEY, type Journey, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import { drawRectCorners, drawRectOutline, glyphFont } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { connect, type Outline } from "../render/path-arrow.ts";
import { drawPiece, pieceOutline, TWO_SHAPES } from "../render/piece.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { sweepStep, winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { border, type PositionDrawState } from "./render.ts";

/** What a board of discs draws. */
export interface DiscsDraw {
  readonly discs: {
    /** The layer the squares hold. */
    readonly layer: string;
    /** The value that is a hole, a ring where a disc may stand. */
    readonly hole: number;
    /** The value that is no square at all. */
    readonly off?: number;
    /** The sort of a step's mark that is a jump, by two cells in pairs. */
    readonly jumps?: string;
    /** Each disc shows its value, and a hole is no place to land. */
    readonly numbered?: true;
  };
}

/** The sprite of a piece the pointer drags. */
export interface DiscDrag {
  /** The canvas's handle on what the sprite covers, once it has drawn one. */
  background: unknown;
  /** Where the sprite was last drawn, if it is on the board. */
  at: { readonly x: number; readonly y: number } | null;
}

/** A draw state that holds the drag sprite too. */
export interface DiscsDrawState extends PositionDrawState {
  readonly drag: DiscDrag;
  /** Per cell, the key of the arrows drawn across it, which no word of the
   * tile cache holds. */
  readonly jumps: string[];
}

const COL_GRID = FIRST_GAME_SLOT; // the line between two cells, and round the board
const COL_CELL = FIRST_GAME_SLOT + 1; // the surface of a cell
const COL_HOLE = FIRST_GAME_SLOT + 2; // the ring that marks an empty hole
const COL_PEG = FIRST_GAME_SLOT + 3;
/** The ring round a piece that has been lifted. */
const COL_HELD = FIRST_GAME_SLOT + 4;
/** The number on a disc. */
const COL_NUMBER = FIRST_GAME_SLOT + 5;
/** The first of the fills of numbered discs, which are the last slots: faint,
 * so that the number and a mark round the disc read first. */
const COL_NUMBERED = FIRST_GAME_SLOT + 6;
/** The number on an arrow. */
const COL_ARROW_NUMBER = COL_NUMBERED + SHAPE_FILLS.length;

/** The fill of the disc that shows `n`: a doubling apart is a color apart, and
 * the twelve come round again. */
const numberedSlot = (n: number): number =>
  COL_NUMBERED + (Math.floor(Math.log2(n)) % SHAPE_FILLS.length);

/** A disc is the pair's disc: the one piece on the board, in a color no mark
 * drawn round it has spent. */
const PAIR_DISC = 1;

export function discsColors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_GRID] = surfaceGrid(background);
  out[COL_CELL] = cellSurface(background);
  // Strong enough to be a mark on the cell and not a step of its gray.
  out[COL_HOLE] = GRID_DARK;
  out[COL_PEG] = TWO[PAIR_DISC];
  // The cursor's brackets and the held ring are one green, and the ring sits inside the brackets.
  out[COL_HELD] = HELD;
  return out;
}

export function numberedDiscsColors(background: Color): Color[] {
  const out = discsColors(background);
  out[COL_NUMBER] = INK;
  // Dark where a disc's number is light, so the two are never one mark.
  out[COL_ARROW_NUMBER] = PAPER;
  SHAPE_FILLS.forEach((c, i) => {
    out[COL_NUMBERED + i] = c;
  });
  return out;
}

export const newDiscsDrawState = (
  { w, h }: { readonly w: number; readonly h: number },
  tileSize: number,
): DiscsDrawState => ({
  tileSize,
  tiles: new TileCache(w * h, { words: 4 }),
  drag: { background: null, at: null },
  jumps: new Array<string>(w * h).fill(""),
});

// What a cell shows, besides its value, packed above it.
const CURSOR = 1 << 4;
const LIFTED = 1 << 5;
const RINGED = 1 << 6;
const OUTLINED = 1 << 7;

/** The surface of the cell at `at`, inside the grid line along its top and
 * left. Its width is even at an odd tile size, so the disc on it has a
 * whole-pixel center. */
const faceOf = ({ x, y }: Point, ts: number): Rect => ({
  x: x + 1,
  y: y + 1,
  w: ts - 1,
  h: ts - 1,
});

/** The size of a disc's number by how many digits it has, in tiles, and that
 * of one with more. */
const NUMBER_SIZES = [0.44, 0.38, 0.3, 0.24];
const SMALLEST_NUMBER = 0.19;

/** The radius of a hole's ring. */
const holeRadius = (ts: number): number => Math.floor(ts / 6);

/** What a cell shows. */
interface Shown {
  /** The flags above. */
  readonly flags: number;
  readonly isHole: boolean;
  /** The surface's slot, or `-1` to draw only what stands on it, as the
   * dragged sprite does. */
  readonly ground: number;
  readonly striped: boolean;
  /** The number on the disc, or `null` on a board of plain ones. */
  readonly number: number | null;
}

/** What stands on the cell whose surface is `face`: a disc with its number, or
 * a hole. */
function drawStanding(
  dr: GameDrawing,
  face: Rect,
  middle: Point,
  ts: number,
  { flags, isHole, ground, number }: Shown,
): void {
  const color = number === null || isHole ? COL_PEG : numberedSlot(number);
  if (isHole && number !== null) {
    // Emptied for good: the board shows through, with nowhere to land.
    if (ground === COL_CELL) dr.drawRect(face, COL_BACKGROUND);
  } else if (isHole) {
    // A hole is a ring, and the cell inside it is the cell.
    for (const d of [0, 1]) dr.drawCircle(middle, holeRadius(ts) - d, -1, COL_HOLE);
  } else if (flags & LIFTED) {
    // Lifted, the disc keeps its own color inside a held ring.
    drawPiece(dr, face, TWO_SHAPES[PAIR_DISC], COL_HELD);
    drawPiece(dr, face, TWO_SHAPES[PAIR_DISC], color, 0.72);
  } else drawPiece(dr, face, TWO_SHAPES[PAIR_DISC], color);
  if (number !== null && !isHole) {
    const text = String(number);
    dr.drawText(
      { x: face.x + face.w / 2, y: face.y + face.h / 2 },
      glyphFont(ts * (NUMBER_SIZES[text.length - 1] ?? SMALLEST_NUMBER)),
      COL_NUMBER,
      text,
    );
  }
}

/** One cell: its surface, what stands on it, and the cursor and marks. */
function drawCell(
  dr: GameDrawing,
  at: { readonly x: number; readonly y: number },
  ts: number,
  shown: Shown,
  drawArrows: () => void = () => {},
): void {
  const { flags, ground, striped } = shown;
  const { x, y } = at;
  const face = faceOf(at, ts);
  const half = Math.floor(ts / 2);
  const middle = { x: x + half, y: y + half };
  dr.clip({ x, y, w: ts, h: ts });
  if (ground >= 0) {
    dr.drawRect({ x, y, w: ts, h: ts }, COL_GRID);
    dr.drawRect(face, ground);
  }
  if (striped) dr.drawHatch(face, hatchPeriod(ts));
  drawStanding(dr, face, middle, ts, shown);
  // Out at the corners of the cell, clear of the disc.
  if (flags & CURSOR)
    drawRectCorners(dr, middle.x, middle.y, half - 2, COL_CURSOR, Math.max(2, ts >> 4));
  // The hint's rings sit in the margin outside the disc, beside it; an outline
  // inside a ring when one cell carries both.
  const outer = half - 1;
  if (flags & RINGED)
    dr.drawRing(
      { x: x + half - outer, y: y + half - outer, w: 2 * outer, h: 2 * outer },
      NOTHING_TO_CLEAR,
      2,
    );
  if (flags & OUTLINED) {
    const r = flags & RINGED ? outer - 2 : outer;
    for (const d of [0, 1]) dr.drawCircle(middle, r - d, -1, COL_HINT_OUTLINE);
  }
  // Laid over the disc each arrow jumps.
  drawArrows();
  dr.unclip();
  dr.drawUpdate({ x, y, w: ts, h: ts });
}

/** A jump a step draws, and its place among them where they are several, which
 * are made in that order. */
interface Ordered {
  readonly j: Journey;
  readonly nth: number | null;
}

/** An arrow over the line between two numbered discs, from the one on `from`
 * to the one on `to`, with its place in the order they merge in. */
function drawMergeArrow(
  dr: GameDrawing,
  ts: number,
  [from, to]: readonly [Point, Point],
  nth: number | null,
): void {
  const half = Math.floor(ts / 2);
  const u = { x: Math.sign(to.x - from.x), y: Math.sign(to.y - from.y) };
  const mid = { x: (from.x + to.x) / 2 + half, y: (from.y + to.y) / 2 + half };
  /** The point `along` the way the arrow goes and `aside` of it, in tiles. */
  const at = (along: number, aside: number): Point => ({
    x: Math.round(mid.x + (u.x * along - u.y * aside) * ts),
    y: Math.round(mid.y + (u.y * along + u.x * aside) * ts),
  });
  if (nth === null) {
    const arrow = [
      at(-0.17, -0.15),
      at(0.05, -0.15),
      at(0.22, 0),
      at(0.05, 0.15),
      at(-0.17, 0.15),
    ];
    dr.drawPolygon(arrow, COL_HINT_OUTLINE, COL_CELL);
    return;
  }
  // Its number on a disc of its own, clear of a ring that passes under it.
  const middle = at(-0.03, 0);
  const tip = [at(0.02, -0.15), at(0.24, 0), at(0.02, 0.15)];
  dr.drawPolygon(tip, COL_HINT_OUTLINE, COL_CELL);
  dr.drawCircle(middle, Math.round(ts * 0.15), COL_HINT_OUTLINE, COL_HINT_OUTLINE);
  dr.drawText(middle, glyphFont(ts * 0.22), COL_ARROW_NUMBER, String(nth));
}

/** A step's marks by the cells that show them, on a board `w` cells across. */
function discMarks(named: ReturnType<typeof stepMarks>, w: number) {
  const index = (p: Point) => p.y * w + p.x;
  // A jump spans its piece's cell, the one it takes and the hole it lands in;
  // one onto the square beside it takes none on the way.
  const across = ({ from, to }: { readonly from: Point; readonly to: Point }) =>
    Math.abs(from.x - to.x) + Math.abs(from.y - to.y) === 1
      ? [index(from), index(to)]
      : [index(from), (index(from) + index(to)) / 2, index(to)];
  const arrowsAt = new Map<number, Ordered[]>();
  const arrows = named.of("outline", JOURNEY);
  arrows.forEach((j, i) => {
    const arrow = { j, nth: arrows.length > 1 ? i + 1 : null };
    for (const c of across(j)) arrowsAt.set(c, [...(arrowsAt.get(c) ?? []), arrow]);
  });
  return {
    ringed: new Set(named.of("ring", CELL).map(index)),
    outlined: new Set(named.of("outline", CELL).map(index)),
    striped: new Set([
      ...named.of("stripes", CELL).map(index),
      ...named.of("stripes", JOURNEY).flatMap(across),
    ]),
    arrowsAt,
  };
}

/** What a jump's arrow joins: the peg on its first cell and the hole it lands
 * in, the cell at `p` having its corner at `corner(p)`. */
function jumpOutlines(
  { from, to }: Journey,
  corner: (p: Point) => Point,
  ts: number,
): readonly [Outline, Outline] {
  const landing = corner(to);
  const half = Math.floor(ts / 2);
  return [
    pieceOutline(faceOf(corner(from), ts), TWO_SHAPES[PAIR_DISC]),
    { disc: { at: { x: landing.x + half, y: landing.y + half }, r: holeRadius(ts) } },
  ];
}

/** The arrows that cross a cell, the cell at `p` having its corner at
 * `corner(p)`. */
function drawArrows(
  dr: GameDrawing,
  ts: number,
  arrows: readonly Ordered[],
  corner: (p: Point) => Point,
  numbered: boolean,
): void {
  for (const { j, nth } of arrows)
    if (numbered) drawMergeArrow(dr, ts, [corner(j.from), corner(j.to)], nth);
    else connect(dr, ts, ...jumpOutlines(j, corner, ts), COL_HINT_OUTLINE);
}

const cursorOn = ({ cursor }: PositionUi, x: number, y: number): boolean =>
  cursor?.visible === true && cursor.x === x && cursor.y === y;

/** The grid line round a cell: a cell paints the line along its own top and
 * left, so this closes the right and the bottom of the board, whatever its
 * shape. */
const drawFrame = (dr: GameDrawing, { x, y }: Point, ts: number): void =>
  drawRectOutline(dr, { x, y, w: ts + 1, h: ts + 1 }, COL_GRID);

/** Paint the board `draw` describes. */
export function redrawDiscs<P extends Layers, B, M>(
  draw: DiscsDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui, flash, hint } = frame;
  const { w, h } = state.board;
  const { layer, hole, off, numbered = false } = draw.discs;
  const { drag } = ds as DiscsDrawState;
  const ts = ds.tileSize;
  const b = border(ts);
  const values = state.position[layer];
  const cellAt = (c: number) => ({
    x: b + (c % w) * ts,
    y: b + Math.floor(c / w) * ts,
  });
  const { ringed, outlined, striped, arrowsAt } = discMarks(
    stepMarks(hint ?? frame.deadEnd),
    w,
  );
  const { lifted = null } = ui;
  const numberAt = (c: number) => (numbered ? values[c] : null);

  eraseDragged(dr, drag, ts);

  if (ds.tiles.firstFrame())
    values.forEach((v, c) => {
      if (v !== off) drawFrame(dr, cellAt(c), ts);
    });

  const draggedFrom = lifted?.dragged === true ? lifted.from : -1;
  for (let c = 0; c < w * h; c++) {
    if (values[c] === off) continue;
    // The source of a drag looks picked up.
    const isHole = values[c] === hole || c === draggedFrom;
    const x = c % w;
    const y = (c - x) / w;
    const held = lifted?.from === c && !lifted.dragged;
    // A piece lifted at the keyboard's cursor wears the held ring inside the
    // cursor's brackets, so the cursor is still drawn, and the keys' place found.
    const flags =
      (cursorOn(ui, x, y) ? CURSOR : 0) |
      (held ? LIFTED : 0) |
      (ringed.has(c) ? RINGED : 0) |
      (outlined.has(c) ? OUTLINED : 0);
    const tone = flash.win(sweepStep(x, y));
    const key = (isHole ? 1 : 0) | flags;
    const arrows = arrowsAt.get(c) ?? [];
    const arrowKey = arrows.map(({ j, nth }) => `${JOURNEY.key(j)}#${nth}`).join(",");
    if (
      !ds.tiles.changed(c, key, striped.has(c) ? 1 : 0, tone, numberAt(c) ?? 0) &&
      (ds as DiscsDrawState).jumps[c] === arrowKey
    )
      continue;
    (ds as DiscsDrawState).jumps[c] = arrowKey;
    const ground = tone ? winSlot(tone) : COL_CELL;
    drawCell(
      dr,
      cellAt(c),
      ts,
      {
        flags,
        isHole,
        ground,
        striped: striped.has(c),
        number: numberAt(c),
      },
      () => drawArrows(dr, ts, arrows, (p) => cellAt(p.y * w + p.x), numbered),
    );
  }

  // The dragged sprite, over everything.
  if (lifted?.dragged === true && lifted.pointer !== null)
    paintDragged(dr, drag, lifted.pointer, ts, numberAt(lifted.from));
}

/** Erase the sprite being dragged, if any. */
function eraseDragged(dr: GameDrawing, drag: DiscDrag, ts: number): void {
  if (drag.at === null) return;
  if (drag.background) {
    dr.blitterLoad(drag.background, drag.at);
    dr.drawUpdate({ ...drag.at, w: ts, h: ts });
  }
  drag.at = null;
}

/** The dragged piece, centered on the pointer, saving what it covers. */
function paintDragged(
  dr: GameDrawing,
  drag: DiscDrag,
  pointer: Point,
  ts: number,
  number: number | null,
): void {
  // Allocated lazily: only `redraw` has the `GameDrawing`.
  drag.background ??= dr.blitterNew({ w: ts, h: ts });
  const at = {
    x: pointer.x - Math.floor(ts / 2),
    y: pointer.y - Math.floor(ts / 2),
  };
  drag.at = at;
  dr.blitterSave(drag.background, at);
  drawCell(dr, at, ts, {
    flags: 0,
    isHole: false,
    ground: -1,
    striped: false,
    number,
  });
}
