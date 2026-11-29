/**
 * Slide's renderer (upstream `game_redraw` / `draw_tile`), on the engine's
 * palette (`engine/position/pieces.ts`) and painters
 * (`engine/render/blocks.ts`) for a board of blocks.
 *
 * There is **no slide animation** (upstream's `game_anim_length` is 0), so all
 * the movement feedback lives here:
 *
 *  - while a block is held, it is drawn *where it would land*, lit up
 *    (`FG_GRABBED`), by simulating the release move and drawing the result —
 *    for a pointer drag and for a keyboard selection alike, because both move
 *    the same `ui.grabCurrpos`;
 *  - the keyboard cursor is four corner brackets (`FG_CURSOR`), riding the held
 *    block while there is one;
 *  - the target area is tinted green wherever the main block would land;
 *  - the exit gate is outlined, so it reads that nothing but the main block may
 *    cross it;
 *  - the win flash fills each block's face whole, and the floor a square at
 *    a time.
 */

import { Dsf } from "../../engine/board/dsf.ts";
import { coord as gridCoord } from "../../engine/board/geometry.ts";
import {
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_HINT_OUTLINE,
} from "../../engine/color/roles.ts";
import type { Frame, GameDrawing } from "../../engine/contract/game.ts";
import { CELL, stepMarks } from "../../engine/contract/hint-words.ts";
import type { Rect, Size } from "../../engine/contract/types.ts";
import {
  COL_BLOCK,
  COL_FLOOR,
  COL_GRABBED,
  COL_MAIN,
  COL_MAIN_GRABBED,
  COL_PIECES_CURSOR,
  COL_TARGET,
  COL_WALL,
} from "../../engine/position/pieces.ts";
import {
  blockBevelWidth,
  drawBlockSquare,
  drawGateSquare,
  drawWallSquare,
  materialAt,
  shapeEdges,
} from "../../engine/render/blocks.ts";
import { drawRectCorners } from "../../engine/render/draw.ts";
import { drawMarkSides } from "../../engine/render/hint-mark.ts";
import { OverlaySidecar } from "../../engine/render/overlay-sidecar.ts";
import { NOTHING_TO_CLEAR } from "../../engine/render/ring.ts";
import { TileCache } from "../../engine/render/tile-cache.ts";
import { sweepStep, WIN_LEAD, type WinTone } from "../../engine/render/win-wave.ts";
import { slid } from "./moves.ts";
import {
  cursorPos,
  EMPTY,
  isDist,
  MAINANCHOR,
  type SlideMove,
  type SlideState,
  type SlideUi,
  WALL,
} from "./state.ts";

// --- geometry ---------------------------------------------------------

export const PREFERRED_TILE_SIZE = 32;
/** The web build defines `NARROW_BORDERS` (docs/rendering.md § "Sizing"), so the board is
 * exactly `w*TILESIZE` by `h*TILESIZE` with no border at all. */
export const BORDER = 0;

export function computeSize(p: { w: number; h: number }, ts: number): Size {
  return { w: p.w * ts + 2 * BORDER, h: p.h * ts + 2 * BORDER };
}

// --- the packed per-tile value ----------------------------------------

/**
 * The keyboard cursor is on this square. It takes bit 0, which upstream spent
 * on a write-only `BG_NORMAL`.
 */
const FG_CURSOR = 0x00000001;
const BG_TARGET = 0x00000002;
const BG_FORCEFIELD = 0x00000004;
/** The win flash is on this square's block, or on its floor: its leading
 * edge, and its body. */
const LIT_LEAD = 0x00000008;
const LIT = 0x00000010;
/** The flash color a lit square's ground takes, or -1 for one that is not lit. */
const litColor = (val: number): number =>
  val & LIT_LEAD ? COL_FLASH_LEAD : val & LIT ? COL_FLASH : -1;
const litFlag = (tone: WinTone): number =>
  tone === WIN_LEAD ? LIT_LEAD : tone ? LIT : 0;
const FG_WALL = 0x00000020;
const FG_MAIN = 0x00000040;
const FG_NORMAL = 0x00000080;
const FG_GRABBED = 0x00000100;
/** Shift of the block's own edges (`shapeEdges`) within the packed value, and
 * of the gate's: the gate is outlined around its whole region rather than
 * filled per square, so a square has to know about its neighbors. */
const FG_EDGES_SHIFT = 11;
const GATE_EDGES_SHIFT = 19;
const EDGES_MASK = 0xff;

// --- draw state -------------------------------------------------------

export interface SlideDrawState {
  tileSize: number;
  /** Each cell's packed value. Every overlay (drag, cursor, gate, flash) is
   * part of this one word, and the hint's marks are its overlay. */
  tiles: TileCache;
  /** The displayed hint's marks, which have no room in the word. */
  hint: OverlaySidecar;
}

export function newDrawState(state: SlideState, tileSize: number): SlideDrawState {
  const hint = new OverlaySidecar(state.w * state.h);
  return {
    tileSize,
    tiles: new TileCache(state.w * state.h, { overlays: [hint] }),
    hint,
  };
}

/** A square's hint outline: the sides of it the square carries, in
 * `hint-mark.ts`'s side bits. */
type TileMarks = number;

/** Upstream `draw_tile`. */
function drawTile(
  dr: GameDrawing,
  ds: SlideDrawState,
  gx: number,
  gy: number,
  val: number,
  i: number,
  marks: TileMarks,
): void {
  const ts = ds.tileSize;
  const at = { x: gridCoord(gx, ts, BORDER), y: gridCoord(gy, ts, BORDER) };
  const box = { ...at, w: ts, h: ts };

  // Background: the floor, or the target area's green.
  const lit = litColor(val);
  dr.drawRect(box, lit >= 0 ? lit : val & BG_TARGET ? COL_TARGET : COL_FLOOR);
  if (val & BG_FORCEFIELD)
    drawGateSquare(dr, ts, at, (val >> GATE_EDGES_SHIFT) & EDGES_MASK, COL_WALL);
  // Under the block, so a destination square the block already covers keeps
  // the block whole and the stripes show on the floor it moves onto.
  ds.hint.drawHatch(dr, i, box, ts);

  // Foreground: a section of a block, or of the wall.
  const edges = (val >> FG_EDGES_SHIFT) & EDGES_MASK;
  if (val & FG_WALL) {
    drawWallSquare(dr, ts, at, edges, materialAt(COL_WALL));
  } else if (val & (FG_MAIN | FG_NORMAL)) {
    const own = materialAt(
      val & FG_GRABBED
        ? val & FG_MAIN
          ? COL_MAIN_GRABBED
          : COL_GRABBED
        : val & FG_MAIN
          ? COL_MAIN
          : COL_BLOCK,
    );
    // A lit block keeps its bevel round a face in the flash color.
    drawBlockSquare(dr, ts, at, edges, lit >= 0 ? { ...own, face: lit } : own);
  }

  // The hint's outline lies inside the square, over the block's bevel, the
  // border it stands in for: squares tile exactly, so a square whose marks
  // change repaints and takes its old band with it.
  const band = { box, outer: 0, inner: blockBevelWidth(ts) };
  drawMarkSides(dr, band, marks, COL_HINT_OUTLINE);

  // Topmost: the keyboard cursor, as the collection's four corner brackets.
  // They sit *beside* the content rather than over it, so a block's bevel and
  // the exit's tint still read underneath, and every game uses them for "the
  // keyboard is here". `r` is floored at 2 so the arms stay two distinct
  // strokes per corner at the smallest tile; the stroke scales with the tile,
  // because this board is four shades of one gray and a hairline has nothing
  // carrying it.
  if (val & FG_CURSOR) {
    const r = Math.max(2, Math.floor(ts / 2) - blockBevelWidth(ts));
    drawRectCorners(
      dr,
      at.x + Math.floor(ts / 2),
      at.y + Math.floor(ts / 2),
      r,
      COL_PIECES_CURSOR,
      1 + Math.floor(ts / 24),
    );
  }

  dr.drawUpdate(box);
}

// --- redraw -----------------------------------------------------------

export function redraw(
  dr: GameDrawing,
  ds: SlideDrawState,
  frame: Frame<SlideState, SlideUi, SlideMove>,
): void {
  const { state, ui, flash, hint } = frame;
  const { w, h } = state;
  const wh = w * h;

  // The hint's marks, from its words alone. The ring and the outline each
  // name one block, so the sidecar's outline is one shape round its block.
  const marks = stepMarks(hint);
  const at = (x: number, y: number): number => y * w + x;
  ds.hint.pack(marks, at);
  const ringed = new Set(marks.of("ring", CELL).map((c) => at(c.x, c.y)));

  // The board we display, which is not state's board while a block is held:
  // the held block is drawn where it would land if it were put down now. That
  // is the whole of the keyboard's move preview too — a keyboard grab moves the
  // same `grabCurrpos`, so it needs no rendering of its own.
  //
  // Upstream asserts if the held block no longer fits. Only a state change under
  // a live grab could cause that, and `changedState` cancels the grab — but draw
  // the plain board rather than throw if it ever happens anyway.
  const board =
    (ui.grabbed ? slid(state, ui.grabAnchor, ui.grabCurrpos) : null) ??
    state.board.slice();

  // A dsf over the displayed board, so we can tell which edges are internal to
  // a block and which are boundaries. Walls join up with each other.
  const dsf = new Dsf(wh);
  let mainanchor = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;

      if (isDist(board[i])) dsf.merge(i, i - board[i]);
      if (board[i] === MAINANCHOR) mainanchor = i;
      if (board[i] === WALL) {
        if (x > 0 && board[i - 1] === WALL) dsf.merge(i, i - 1);
        if (y > 0 && board[i - w] === WALL) dsf.merge(i, i - w);
      }
    }
  if (mainanchor < 0) throw new Error("slide: board has no main block");

  const mainpos = dsf.canonify(mainanchor);
  const grabpos = ui.grabCurrpos > 0 ? dsf.canonify(ui.grabCurrpos) : -1;
  const cursor = ui.cursor.visible ? cursorPos(ui, w) : -1;

  /** The edges of the shape square `(x, y)` is in, `same` saying whether a
   * square of the board is in it too. */
  const edgesAt = (x: number, y: number, same: (i: number) => boolean): number =>
    shapeEdges((dx, dy) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && same(ny * w + nx);
    });

  // The win's highlight takes a block whole, when it reaches the block's
  // middle, and the floor a square at a time. It leaves the wall alone.
  const litBlocks = new Map<number, number>();
  if (flash.winning) {
    const middles = new Map<number, { x: number; y: number; n: number }>();
    for (let i = 0; i < wh; i++) {
      if (board[i] === EMPTY || board[i] === WALL) continue;
      const canon = dsf.canonify(i);
      const m = middles.get(canon) ?? { x: 0, y: 0, n: 0 };
      m.x += i % w;
      m.y += Math.floor(i / w);
      m.n++;
      middles.set(canon, m);
    }
    for (const [canon, m] of middles)
      litBlocks.set(canon, litFlag(flash.win(sweepStep(m.x / m.n, m.y / m.n))));
  }

  let ringRepainted = false;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;

      // Is this square part of the target area? Translate it by the offset
      // that would take the target back to where the main block is, and see
      // whether it lands on the main block.
      let j = i + mainanchor - (state.ty * w + state.tx);
      while (j >= 0 && j < wh && isDist(board[j])) j -= board[j];
      let val = j === mainanchor ? BG_TARGET : 0;

      if (i === cursor) val |= FG_CURSOR;

      if (state.forcefield[i])
        val |=
          BG_FORCEFIELD |
          (edgesAt(x, y, (n) => state.forcefield[n] !== 0) << GATE_EDGES_SHIFT);

      if (board[i] === EMPTY) {
        val |= litFlag(flash.win(sweepStep(x, y)));
      } else {
        const canon = dsf.canonify(i);

        if (board[i] === WALL) val |= FG_WALL;
        else if (canon === mainpos) val |= FG_MAIN;
        else val |= FG_NORMAL;
        val |= litBlocks.get(canon) ?? 0;
        if (canon === grabpos) val |= FG_GRABBED;

        val |= edgesAt(x, y, (n) => dsf.canonify(n) === canon) << FG_EDGES_SHIFT;
      }

      if (ds.tiles.changed(i, val)) {
        drawTile(dr, ds, x, y, val, i, ds.hint.outlineSides(i));
        if (ringed.has(i)) ringRepainted = true;
      }
    }

  // The ring round the block to slide, over its squares: one pill round each
  // unbroken straight run of them, and a ring a square round any other shape,
  // which a ring round the whole would enclose floor the block is not on. It
  // lies on the block's squares alone, which key on it, so it is drawn again
  // whenever one of them repaints.
  if (ringRepainted) {
    const ts = ds.tileSize;
    const cells = [...ringed]
      .sort((a, b) => a - b)
      .map((i) => ({ x: i % w, y: Math.floor(i / w) }));
    const column = cells.every((c) => c.x === cells[0].x);
    const straight = column || cells.every((c) => c.y === cells[0].y);
    const runs: { x: number; y: number }[][] = [];
    if (straight)
      for (const c of cells) {
        const run = runs.at(-1);
        const last = run?.at(-1);
        if (run && last && (column ? c.y - last.y : c.x - last.x) === 1) run.push(c);
        else runs.push([c]);
      }
    const box = (cs: readonly { x: number; y: number }[]): Rect => {
      const x0 = Math.min(...cs.map((c) => c.x));
      const y0 = Math.min(...cs.map((c) => c.y));
      const x1 = Math.max(...cs.map((c) => c.x)) + 1;
      const y1 = Math.max(...cs.map((c) => c.y)) + 1;
      const x = gridCoord(x0, ts, BORDER);
      const y = gridCoord(y0, ts, BORDER);
      return {
        x,
        y,
        w: gridCoord(x1, ts, BORDER) - x,
        h: gridCoord(y1, ts, BORDER) - y,
      };
    };
    const thickness = Math.max(2, blockBevelWidth(ts));
    for (const piece of straight ? runs : cells.map((c) => [c]))
      dr.drawRing(box(piece), NOTHING_TO_CLEAR, thickness);
  }
}
