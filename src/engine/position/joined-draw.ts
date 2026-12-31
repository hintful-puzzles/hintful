/**
 * A planning game's drawing where its description draws `colors` with
 * `bounds: joined`: tiles with a gap between them, each bridged to a
 * neighbor of the same value so a group paints as one seamless block, on a
 * field the `empty` value leaves bare. A selected tile is white with its
 * color at its middle; on a board that is lost every tile has an ink middle.
 * The cursor on a tile is black, on the field ink.
 */

import { BLACK, FREE, WHITE } from "../color/colors.ts";
import { cellSurface, INK, surfaceGrid } from "../color/palette.ts";
import { COL_HINT_OUTLINE, FIRST_GAME_SLOT, rolePalette } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Size } from "../contract/types.ts";
import { drawRectOutline } from "../render/draw.ts";
import {
  type HintMarkStyle,
  HintMarks,
  type MarkBand,
  type MarkCell,
} from "../render/hint-mark.ts";
import { OverlaySidecar } from "../render/overlay-sidecar.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { winSlot } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { WaveSource } from "./colors-draw.ts";
import { waveStep } from "./colors-draw.ts";
import type { PositionUi } from "./input.ts";
import { SELECT } from "./input.ts";
import { border, type PositionDrawState } from "./render.ts";

/** The gap between two tiles at a full tile size. */
export const gapOf = (ts: number): number => Math.floor((ts + 8) / 16);

/** The body of a selected tile, whose color shrinks to its middle. */
const COL_SEL = FIRST_GAME_SLOT;
/** The middle of every tile on a lost board, and the cursor on the field. */
const COL_INK = FIRST_GAME_SLOT + 1;
/** The field: an empty square, and the gap between two tiles. */
const COL_CELL = FIRST_GAME_SLOT + 2;
/** The frame round the field. */
const COL_GRID = FIRST_GAME_SLOT + 3;
/** The cursor on a tile. */
const COL_ON_TILE = FIRST_GAME_SLOT + 4;
/** The value after `empty` paints `COL_PIECE`, the next `COL_PIECE + 1`. */
const COL_PIECE = FIRST_GAME_SLOT + 5;

export function joinedColors(background: Color): Color[] {
  const out = rolePalette(background);
  // `WHITE` and `BLACK`, not `PAPER` and `INK`: both are read against a
  // tile, which is one color in both schemes, and a selected tile that
  // inverted would sink into the dark scheme's field.
  out[COL_SEL] = WHITE;
  out[COL_INK] = INK;
  out[COL_CELL] = cellSurface(background);
  out[COL_GRID] = surfaceGrid(background);
  out[COL_ON_TILE] = BLACK;
  FREE.forEach((c, i) => {
    out[COL_PIECE + i] = c;
  });
  return out;
}

/** The pixels of a board of `size` squares at `ts`: the last tile has no
 * gap after it. */
export const joinedSize = ({ w, h }: Size, ts: number): Size => ({
  w: ts * w + 2 * border(ts) - gapOf(ts),
  h: ts * h + 2 * border(ts) - gapOf(ts),
});

// A tile's flags, beside its value (a byte).
const SELECTED = 0x100;
const JOIN_RIGHT = 0x200;
const JOIN_DOWN = 0x400;
const JOIN_DIAG = 0x800;
const HAS_CURSOR = 0x1000;
const LOST = 0x2000;
/** The win flash's tone on the tile, two bits. */
const TONE_SHIFT = 14;

/** What a board of joined tiles keeps between frames. */
export interface JoinedDrawState extends PositionDrawState {
  /** The hint step's marks by square. */
  readonly hint: OverlaySidecar;
  /** The ring and the outline, drawn after the tiles. */
  readonly marks: HintMarks;
}

export function newJoinedDrawState({ w, h }: Size, tileSize: number): JoinedDrawState {
  const hint = new OverlaySidecar(w * h);
  return {
    tileSize,
    tiles: new TileCache(w * h, { overlays: [hint] }),
    hint,
    marks: new HintMarks(),
  };
}

/** The coordinate of square `n` along one axis. */
const coord = (n: number, ts: number): number => n * ts + border(ts);

/** The field's margin and the frame round it: the tiles stand one gap in from
 * a frame one pixel wide, so the edge of the field is spaced as two tiles are. */
function drawFrame(dr: GameDrawing, w: number, h: number, ts: number): void {
  const g = gapOf(ts);
  const x = coord(0, ts) - g;
  const y = coord(0, ts) - g;
  const fw = w * ts + g;
  const fh = h * ts + g;
  dr.drawRect({ x: x - 1, y: y - 1, w: fw + 2, h: fh + 2 }, COL_GRID);
  dr.drawRect({ x, y, w: fw, h: fh }, COL_CELL);
  dr.drawUpdate({ x: x - 1, y: y - 1, w: fw + 2, h: fh + 2 });
}

/** Paint the board of `layer`'s joined tiles, `empty` the value left bare,
 * where `lost` says whether the board is lost. */
export function redrawJoined<P extends Layers, B, M>(
  { layer, empty = 0 }: { readonly layer: string; readonly empty?: number },
  waveSource: WaveSource | null,
  lost: (state: PositionState<Layers, unknown>) => boolean,
  dr: GameDrawing,
  drawn: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const ds = drawn as JoinedDrawState;
  const { state, ui, flash, hint, deadEnd } = frame;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const inner = ts - gapOf(ts);
  const values = state.position[layer];
  const over = lost(state) || values.every((v: number) => v === empty);
  const step = waveStep(waveSource, state.board);

  if (ds.tiles.firstFrame()) drawFrame(dr, w, h, ts);
  const named = stepMarks(hint ?? deadEnd);
  const targets: readonly MarkCell[] = named.of("ring", CELL);
  const evidence: readonly MarkCell[] = named.of("outline", CELL);
  ds.hint.pack(named, (x, y) => y * w + x);
  const style: HintMarkStyle = {
    band: (x, y): MarkBand => ({
      box: { x: coord(x, ts), y: coord(y, ts), w: inner, h: inner },
      outer: gapOf(ts),
      inner: Math.max(2, ts >> 4),
    }),
    // A tile is a color, never text.
    text: () => NOTHING_TO_CLEAR,
    words: named,
    evidenceColor: COL_HINT_OUTLINE,
    // A step rings one group: one pill where it is straight, and a ring per
    // square where it bends.
    joinTargets: () => true,
    // Two groups the step outlines never share a value where they touch.
    joinEvidence: (a, b) => values[a.y * w + a.x] === values[b.y * w + b.x],
  };
  ds.marks.eraseBeforeTiles(dr, targets, evidence, style, COL_CELL, (x, y) => {
    if (x >= 0 && x < w && y >= 0 && y < h) ds.tiles.forget(y * w + x);
  });

  const selected = new Set(SELECT.peek(ui).selected?.cells ?? []);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      const value = values[i];
      let tile = value;
      const right = x + 1 < w;
      const below = y + 1 < h;
      if (selected.has(i)) tile |= SELECTED;
      if (over) tile |= LOST;
      if (right && values[i + 1] === value) tile |= JOIN_RIGHT;
      if (below && values[i + w] === value) tile |= JOIN_DOWN;
      if (tile & JOIN_RIGHT && tile & JOIN_DOWN && values[i + w + 1] === value)
        tile |= JOIN_DIAG;
      // Hidden on a finished board: cleared, or lost.
      if (
        ui.cursor?.visible === true &&
        ui.cursor.x === x &&
        ui.cursor.y === y &&
        !over
      )
        tile |= HAS_CURSOR;
      const tone = flash.win(step(x, y));
      tile |= tone << TONE_SHIFT;
      if (!ds.tiles.changed(i, tile)) continue;
      const bg = tone ? winSlot(tone) : COL_CELL;
      drawTile(dr, ds, empty, { i, x, y, right, below }, tile, bg);
    }
  }
  // After the tiles, because a mark straddles the gap between two of them.
  ds.marks.paint(dr, targets, evidence, style);
}

/** One tile and the gaps to its right and below: where it shares a value
 * with the neighbor there, the gap is filled. */
function drawTile(
  dr: GameDrawing,
  ds: JoinedDrawState,
  empty: number,
  {
    i,
    x,
    y,
    right,
    below,
  }: {
    readonly i: number;
    readonly x: number;
    readonly y: number;
    /** Whether the board has a square to its right, and one below it. */
    readonly right: boolean;
    readonly below: boolean;
  },
  tile: number,
  bgcolor: number,
): void {
  const ts = ds.tileSize;
  const tgap = gapOf(ts);
  const inner = ts - tgap;
  const value = tile & 0xff;
  const bare = value === empty;
  const piece = COL_PIECE + value - empty - 1;

  let outerCol = bgcolor;
  let innerCol = bgcolor;
  if (!bare) {
    if (tile & LOST) {
      outerCol = piece;
      innerCol = COL_INK;
    } else if (tile & SELECTED) {
      outerCol = COL_SEL;
      innerCol = piece;
    } else {
      outerCol = piece;
      innerCol = piece;
    }
  }
  const tileW = right ? ts : inner;
  const tileH = below ? ts : inner;
  const outerW = tile & JOIN_RIGHT ? tileW : inner;
  const outerH = tile & JOIN_DOWN ? tileH : inner;
  const cx = coord(x, ts);
  const cy = coord(y, ts);

  // The background, where any of it will be visible.
  if (outerW !== tileW || outerH !== tileH || outerCol === bgcolor)
    dr.drawRect({ x: cx, y: cy, w: tileW, h: tileH }, bgcolor);
  // The piece, and the stripes of a group the hint names over it, gaps and
  // all, so a group's stripes run on from square to square.
  if (outerCol !== bgcolor)
    dr.drawRect({ x: cx, y: cy, w: outerW, h: outerH }, outerCol);
  ds.hint.drawHatch(dr, i, { x: cx, y: cy, w: outerW, h: outerH }, ts);
  if (innerCol !== outerCol)
    dr.drawRect(
      {
        x: cx + Math.floor(inner / 4),
        y: cy + Math.floor(inner / 4),
        w: Math.floor(inner / 2),
        h: Math.floor(inner / 2),
      },
      innerCol,
    );
  // The bottom-right corner, where it joins right and down but not across.
  if (
    (tile & (JOIN_RIGHT | JOIN_DOWN | JOIN_DIAG)) === (JOIN_RIGHT | JOIN_DOWN) &&
    !bare &&
    tgap !== 0
  )
    dr.drawRect({ x: cx + inner, y: cy + inner, w: tgap, h: tgap }, bgcolor);
  if (tile & HAS_CURSOR)
    drawRectOutline(
      dr,
      { x: cx + 2, y: cy + 2, w: inner - 4, h: inner - 4 },
      bare ? COL_INK : COL_ON_TILE,
    );
  dr.drawUpdate({ x: cx, y: cy, w: ts, h: ts });
}
