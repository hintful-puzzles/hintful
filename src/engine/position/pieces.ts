/**
 * A planning game's pieces drawn as beveled blocks (`render/blocks.ts`) on a
 * floor, among joined walls: a gate only the main piece may cross, the place
 * the main piece is to reach, the cursor, the win flash and the hint's marks.
 * A held piece is drawn lit up where it would be put down, for a drag and for
 * the keyboard alike, and nothing is drawn between two cells.
 */

import { coord } from "../board/geometry.ts";
import { mkhighlightSpecific } from "../color/color-mkhighlight.ts";
import { RED } from "../color/colors.ts";
import {
  blockMaterial,
  floorMaterial,
  goalMaterial,
  mainBlockMaterial,
  raisedMaterial,
  wallMaterial,
} from "../color/materials.ts";
import { COL_HINT_OUTLINE, FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, PaletteScheme, Point, Rect, Size } from "../contract/types.ts";
import {
  blockBevelWidth,
  drawBlockSquare,
  drawGateSquare,
  drawWallSquare,
  materialAt,
  SHAPE_EDGE_BITS,
  shapeEdges,
} from "../render/blocks.ts";
import { drawRectCorners } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import {
  drawMarkSides,
  drawRings,
  type MarkBand,
  MarkOutlines,
} from "../render/hint-mark.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import {
  type Flash,
  sweepStep,
  WIN_NONE,
  type WinTone,
  winSlot,
} from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import { HOLD } from "./hold.ts";
import type { PositionUi } from "./input.ts";
import type { Axis } from "./journey.ts";
import { border, type PositionDrawState } from "./render.ts";

/** What a board of pieces draws. */
export interface PiecesDraw {
  readonly pieces: {
    /** The layer of pieces, each the cells that hold its number. */
    readonly layer: string;
    /** The piece drawn as the one that matters. */
    readonly main?: 1;
    /** The layers that are 1 on a wall, and on a gate. */
    readonly wall?: string;
    readonly gate?: string;
    /** The layer that is 1 on the one cell the main piece's first cell is to
     * reach: where the whole piece would then stand is tinted. */
    readonly goal?: string;
  };
}

/** The one axis the rules let the piece whose first cell is `hold` go along,
 * of the board `alone` that holds it and nothing else, or `null` where they
 * do not keep it to one. */
export type AxisOf<P extends Layers = Layers> = (
  state: PositionState<P, unknown>,
  alone: P,
  hold: number,
) => Axis | null;

// --- palette ----------------------------------------------------------

/** Each material is three slots in a row: its face, then its highlight, then
 * its lowlight (`materialAt`). The floor has its own, not the canvas ground's
 * slot, because the slots after the ground are roles. */
export const COL_FLOOR = FIRST_GAME_SLOT;
export const COL_GRABBED = FIRST_GAME_SLOT + 3;
export const COL_MAIN = FIRST_GAME_SLOT + 6;
export const COL_MAIN_GRABBED = FIRST_GAME_SLOT + 9;
export const COL_TARGET = FIRST_GAME_SLOT + 12;
export const COL_WALL = FIRST_GAME_SLOT + 15;
export const COL_BLOCK = FIRST_GAME_SLOT + 18;
/** Flat, so it needs no bevel and no swap: the token carries its own dark
 * value. */
export const COL_PIECES_CURSOR = FIRST_GAME_SLOT + 21;

/** The bevels the dark scheme calculates: not the target's, which is flat, nor
 * the floor's, whose dark values are authored the right way up. */
export const piecesScheme: Partial<PaletteScheme> = {
  darkSwaps: [COL_GRABBED, COL_MAIN, COL_MAIN_GRABBED, COL_WALL, COL_BLOCK].map(
    (face): [number, number] => [face + 1, face + 2],
  ),
};

export function piecesColors(board: Color): Color[] {
  const out = rolePalette(board);
  const floor = mkhighlightSpecific(floorMaterial(board));
  const background = floor.base;
  type Trio = ReturnType<typeof mkhighlightSpecific>;
  const put = (face: number, trio: Trio): void => {
    const slots = materialAt(face);
    out[slots.face] = trio.base;
    out[slots.highlight] = trio.highlight;
    out[slots.lowlight] = trio.lowlight;
  };
  /** A material while its piece is held: lit up a bit. */
  const held = (trio: Trio): Trio => ({
    base: raisedMaterial(trio.base, trio.highlight),
    highlight: raisedMaterial(trio.highlight, trio.highlight),
    lowlight: raisedMaterial(trio.lowlight, trio.highlight),
  });

  put(COL_FLOOR, floor);
  const block = mkhighlightSpecific(blockMaterial(background));
  put(COL_BLOCK, block);
  put(COL_GRABBED, held(block));
  put(COL_WALL, mkhighlightSpecific(wallMaterial(background)));
  const main = mkhighlightSpecific(mainBlockMaterial(background));
  put(COL_MAIN, main);
  put(COL_MAIN_GRABBED, held(main));
  put(COL_TARGET, mkhighlightSpecific(goalMaterial(background, floor.highlight)));

  // `palette.ts`'s `CURSOR` is green, but green is spent on the target: a
  // green mark elsewhere would read as "the target is here", and one on the
  // target would vanish into it.
  //
  // Red works everywhere the cursor can go. It sits on materials from the main
  // piece (L 0.44) and the wall (0.48) up to the floor (0.83) and the target
  // (0.94), a span no mid-tone can straddle, which rules out teal, pink and
  // orange, and yellow (0.80) disappears into the floor. At the dark end red
  // beats purple twice: darker (0.29 against 0.33), and opposite in hue to the
  // blue-violet main piece rather than adjacent to it, where purple read as a
  // smudge. No move of a planning game is a mistake, so red means nothing
  // else.
  out[COL_PIECES_CURSOR] = RED;
  return out;
}

// --- redraw -----------------------------------------------------------

export const newPiecesDrawState = (
  { w, h }: Size,
  tileSize: number,
): PositionDrawState => ({ tileSize, tiles: new TileCache(w * h, { words: 2 }) });

/** What one cell shows. */
interface Cell {
  /** The slot of the face of what stands on it, or `null` for bare floor. */
  readonly face: number | null;
  /** The sides and corners its piece or wall ends at, and its gate. */
  readonly edges: number;
  readonly gateEdges: number;
  /** Its part of its piece's arrow. */
  readonly arrow: number;
  readonly target: boolean;
  readonly cursor: boolean;
  readonly stripes: boolean;
  readonly tone: WinTone;
}

/** A cell's cache key, beside its hint mark sides. */
const drawnKey = (c: Cell): number =>
  c.edges |
  (c.gateEdges << SHAPE_EDGE_BITS) |
  ((c.face ?? 0) << (2 * SHAPE_EDGE_BITS)) |
  (c.arrow << 24);
const flagsKey = (c: Cell, sides: number): number =>
  (c.target ? 1 : 0) |
  (c.cursor ? 2 : 0) |
  (c.stripes ? 4 : 0) |
  (c.tone << 3) |
  (sides << 5);

/** A cell's part of its piece's arrow: which way the arrow lies, and whether
 * it ends there. */
const ARROW = 1;
const ARROW_COLUMN = 2;
const ARROW_STARTS = 4;
const ARROW_ENDS = 8;

/** The arrow's parts by cell, where `axisOf` keeps a piece of `shown` to one
 * axis: along the piece's longest straight run of cells that way, which is on
 * a bent piece too, where a line through its middle could miss it. */
function arrowsOf<P extends Layers>(
  draw: PiecesDraw["pieces"],
  axisOf: AxisOf,
  state: PositionState<P, unknown>,
  shown: Layers,
): ReadonlyMap<number, number> {
  const pieces = shown[draw.layer];
  const { w } = state.board;
  const none = new Int32Array(pieces.length);
  const bare: Layers = {
    ...shown,
    ...(draw.wall === undefined ? {} : { [draw.wall]: none }),
    ...(draw.gate === undefined ? {} : { [draw.gate]: none }),
  };
  const arrows = new Map<number, number>();
  for (const piece of new Set(pieces)) {
    if (piece === 0) continue;
    const alone = { ...bare, [draw.layer]: pieces.map((v) => (v === piece ? v : 0)) };
    const axis = axisOf(state, alone, pieces.indexOf(piece));
    if (axis === null) continue;
    const step = axis === "row" ? 1 : w;
    const goesOn = (c: number): boolean =>
      pieces[c + step] === piece && (axis === "column" || (c + 1) % w !== 0);
    let run: number[] = [];
    for (let first = 0; first < pieces.length; first++) {
      if (pieces[first] !== piece) continue;
      const cells = [first];
      while (goesOn(cells[cells.length - 1]))
        cells.push(cells[cells.length - 1] + step);
      if (cells.length > run.length) run = cells;
    }
    run.forEach((c, i) => {
      arrows.set(
        c,
        ARROW |
          (axis === "column" ? ARROW_COLUMN : 0) |
          (i === 0 ? ARROW_STARTS : 0) |
          (i === run.length - 1 ? ARROW_ENDS : 0),
      );
    });
  }
  return arrows;
}

/** When the win flash reaches each piece: as it reaches the piece's middle. */
export function pieceTones(
  pieces: Layers[string],
  w: number,
  flash: Flash,
): ReadonlyMap<number, WinTone> {
  const sums = new Map<number, { x: number; y: number; n: number }>();
  for (let c = 0; c < pieces.length; c++) {
    if (pieces[c] === 0) continue;
    const sum = sums.get(pieces[c]) ?? { x: 0, y: 0, n: 0 };
    sum.x += c % w;
    sum.y += Math.floor(c / w);
    sum.n++;
    sums.set(pieces[c], sum);
  }
  return new Map(
    [...sums].map(([piece, { x, y, n }]) => [
      piece,
      flash.win(sweepStep(x / n, y / n)),
    ]),
  );
}

/** A step's marks on the cells of `pieces`, each piece marked whole: the
 * sides its rings and outlines have, the striped cells, and the rings. */
export function pieceMarks(
  hint: Parameters<typeof stepMarks>[0],
  pieces: Layers[string],
  w: number,
) {
  const words = stepMarks(hint);
  const ringed = words.of("ring", CELL);
  const joinTargets = (a: Point, b: Point): boolean =>
    pieces[a.y * w + a.x] === pieces[b.y * w + b.x];
  return {
    marks: new MarkOutlines(ringed, words.of("outline", CELL), { words, joinTargets }),
    striped: new Set(words.of("stripes", CELL).map((p) => p.y * w + p.x)),
    rings: (dr: GameDrawing, band: (x: number, y: number) => MarkBand): void =>
      drawRings(dr, ringed, {
        words,
        band,
        text: () => NOTHING_TO_CLEAR,
        evidenceColor: COL_HINT_OUTLINE,
        joinTargets,
      }),
  };
}

/** Where the main piece would stand, moved so its first cell is on the
 * goal. */
function goalCells(
  draw: PiecesDraw["pieces"],
  shown: Layers,
  w: number,
): ReadonlySet<number> {
  const cells = new Set<number>();
  if (draw.goal === undefined || draw.main === undefined) return cells;
  const pieces = shown[draw.layer];
  const goal = shown[draw.goal].indexOf(1);
  if (goal < 0) return cells;
  const first = pieces.indexOf(draw.main);
  const dx = (goal % w) - (first % w);
  const dy = Math.floor(goal / w) - Math.floor(first / w);
  for (let c = first; c >= 0; c = pieces.indexOf(draw.main, c + 1)) {
    const x = (c % w) + dx;
    if (x >= 0 && x < w) cells.add((Math.floor(c / w) + dy) * w + x);
  }
  return cells;
}

/** Paint the board of pieces `draw` describes, `axisOf` saying which of them
 * go one way only, where the rules carry pieces. */
export function redrawPieces<P extends Layers, B, M>(
  { pieces: draw }: PiecesDraw,
  axisOf: AxisOf | null,
  dr: GameDrawing,
  ds: PositionDrawState,
  { state, ui, flash, hint, deadEnd }: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const held = HOLD.peek(ui).held ?? null;
  // The board a held piece would leave if it were put down now.
  const shown: Layers = held?.reach.get(held.at) ?? state.position;
  const pieces = shown[draw.layer];
  const heldPiece = held === null ? 0 : pieces[held.at];
  const isOne = (c: number, layer?: string): boolean =>
    layer !== undefined && shown[layer][c] === 1;

  /** The edges at `(x, y)` of the cells `same` says are of one shape. */
  const edgesAt = (x: number, y: number, same: (c: number) => boolean): number =>
    shapeEdges((dx, dy) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && same(ny * w + nx);
    });

  const targets = goalCells(draw, shown, w);
  const { marks, striped, rings } = pieceMarks(hint ?? deadEnd, pieces, w);
  const tones = pieceTones(pieces, w, flash);
  const arrows = axisOf === null ? null : arrowsOf(draw, axisOf, state, shown);
  const boxAt = (x: number, y: number): Rect => ({
    x: coord(x, ts, border(ts)),
    y: coord(y, ts, border(ts)),
    w: ts,
    h: ts,
  });
  const bandAt = (x: number, y: number): MarkBand => ({
    box: boxAt(x, y),
    outer: 0,
    inner: blockBevelWidth(ts),
  });

  let ringRepainted = false;
  for (let c = 0; c < w * h; c++) {
    const x = c % w;
    const y = (c - x) / w;
    const piece = pieces[c];
    const wall = isOne(c, draw.wall);
    const cell: Cell = {
      face: faceOf(piece, wall, piece === draw.main, piece === heldPiece),
      edges:
        piece !== 0
          ? edgesAt(x, y, (n) => pieces[n] === piece)
          : wall
            ? edgesAt(x, y, (n) => isOne(n, draw.wall))
            : 0,
      gateEdges: isOne(c, draw.gate) ? edgesAt(x, y, (n) => isOne(n, draw.gate)) : 0,
      arrow: arrows?.get(c) ?? 0,
      target: targets.has(c),
      cursor: ui.cursor?.visible === true && ui.cursor.x === x && ui.cursor.y === y,
      stripes: striped.has(c),
      // A piece lights whole, the floor a cell at a time, and the wall never.
      tone:
        piece !== 0
          ? (tones.get(piece) ?? WIN_NONE)
          : wall
            ? WIN_NONE
            : flash.win(sweepStep(x, y)),
    };
    if (!ds.tiles.changed(c, drawnKey(cell), flagsKey(cell, marks.packed(x, y))))
      continue;
    const band = bandAt(x, y);
    drawCell(dr, ts, band.box, cell);
    // Over the bevel, which is the border it stands in for.
    drawMarkSides(dr, band, marks.evidenceSides(x, y), COL_HINT_OUTLINE);
    if (cell.cursor) drawCursor(dr, ts, band.box);
    dr.drawUpdate(band.box);
    if (marks.targetSides(x, y)) ringRepainted = true;
  }

  // A ring lies on its piece's cells alone, which key on it, so it is drawn
  // again whenever one of them repaints.
  if (ringRepainted) rings(dr, bandAt);
}

/** The slot of the face of what stands on a cell, or `null` where nothing
 * does. */
function faceOf(
  piece: number,
  wall: boolean,
  main: boolean,
  held: boolean,
): number | null {
  if (piece === 0) return wall ? COL_WALL : null;
  if (main) return held ? COL_MAIN_GRABBED : COL_MAIN;
  return held ? COL_GRABBED : COL_BLOCK;
}

function drawCell(dr: GameDrawing, ts: number, box: Rect, cell: Cell): void {
  const { face, edges, tone } = cell;
  const lit = tone ? winSlot(tone) : null;
  dr.drawRect(box, lit ?? (cell.target ? COL_TARGET : COL_FLOOR));
  if (cell.gateEdges) drawGateSquare(dr, ts, box, cell.gateEdges, COL_WALL);
  // Under the piece, so one that already covers a cell it is to move onto
  // stays whole, and the stripes show on the floor it moves onto.
  if (cell.stripes) dr.drawHatch(box, hatchPeriod(ts));
  if (face === null) return;
  const own = materialAt(face);
  if (face === COL_WALL) drawWallSquare(dr, ts, box, edges, own);
  // A lit piece keeps its bevel round a face in the flash color.
  else drawBlockSquare(dr, ts, box, edges, lit === null ? own : { ...own, face: lit });
  if (cell.arrow) drawArrowPart(dr, ts, box, cell.arrow, own.lowlight);
}

/** One cell's part of the arrow along its piece, with a head at each end. */
function drawArrowPart(
  dr: GameDrawing,
  ts: number,
  { x, y }: Rect,
  part: number,
  color: number,
): void {
  const down = (part & ARROW_COLUMN) !== 0;
  const half = Math.floor(ts / 2);
  const shaft = Math.max(1, Math.round(ts / 12));
  const wing = Math.max(2, Math.round(ts / 6));
  /** The point `u` along the arrow and `v` across it. */
  const at = (u: number, v: number): Point =>
    down ? { x: x + v, y: y + u } : { x: x + u, y: y + v };
  // The tip stops as far short of the bevel as the bevel is wide.
  const tip = 1 + Math.floor(ts / 20) + 2 * blockBevelWidth(ts);
  const from = part & ARROW_STARTS ? tip + wing : 0;
  const to = part & ARROW_ENDS ? ts - tip - wing : ts;
  const near = at(from, half - Math.floor(shaft / 2));
  const long = to - from;
  dr.drawRect({ ...near, w: down ? shaft : long, h: down ? long : shaft }, color);
  const head = (end: number, base: number): void =>
    dr.drawPolygon(
      [at(end, half), at(base, half - wing), at(base, half + wing)],
      color,
      color,
    );
  if (part & ARROW_STARTS) head(tip, tip + wing);
  if (part & ARROW_ENDS) head(ts - 1 - tip, ts - 1 - tip - wing);
}

/** The cursor, four corner brackets beside what the cell holds, so a piece's
 * bevel and the target's tint still read under it. The arms stay two strokes a
 * corner at the smallest size, and the stroke scales with the cell, since on
 * these grays a hairline has nothing carrying it. */
function drawCursor(dr: GameDrawing, ts: number, { x, y }: Rect): void {
  const half = Math.floor(ts / 2);
  const r = Math.max(2, half - blockBevelWidth(ts));
  const stroke = 1 + Math.floor(ts / 24);
  drawRectCorners(dr, x + half, y + half, r, COL_PIECES_CURSOR, stroke);
}
