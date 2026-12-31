/**
 * How a board of linked chains (`play.follow`) is drawn (upstream
 * signpost.c's): each square its arrow, a star for the last number's, and its
 * number or letter, on the color of its chain, with a dot where nothing links
 * into it; a square in no chain is the quiet cell surface and one the puzzle
 * numbered the lifted surface of a given. A live drag shows the board it
 * would leave, the squares it cannot reach dimmed, and an arrow under the
 * pointer. The win flash runs the sequence.
 */

import { gridText } from "../../board/grid-text.ts";
import { darkValue, mix, token } from "../../color/color-token.ts";
import { BLUE_BOLD, PURPLE, WHITE } from "../../color/colors.ts";
import {
  CHAIN_FILLS,
  cellSurface,
  GIVEN_SURFACE,
  HELD,
  INK,
  surfaceGrid,
} from "../../color/palette.ts";
import {
  COL_ERROR,
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { stepMarks } from "../../contract/hint-words.ts";
import type { Color, DrawTextOptions, Point, Rect } from "../../contract/types.ts";
import { liveDrag } from "../../input/pointer.ts";
import { drawRectCorners, drawRectOutline } from "../../render/draw.ts";
import { drawMarkSides } from "../../render/hint-mark.ts";
import { liveErrors } from "../../render/live-errors.ts";
import { OverlaySidecar } from "../../render/overlay-sidecar.ts";
import { textBox } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { type Flash, WIN_LEAD } from "../../render/win-wave.ts";
import { rulesOf } from "../answer.ts";
import type { FillBoard } from "../board.ts";
import { ASKED_ARROW } from "../marks.ts";
import { applyMove } from "../notes.ts";
import {
  type CarriedSprite,
  eraseCarried,
  newCarriedSprite,
} from "../render/carried.ts";
import type { FillRenderModule } from "../render/setup.ts";
import type { FillDrawState, FillFrame, FillRender } from "../render.ts";
import {
  type Chains,
  chainLabel,
  chainSlot,
  chainsBroken,
  chainsOf,
  setOfNumber,
} from "./follow.ts";
import {
  FOLLOW_BORDER,
  type FollowDrag,
  type FollowInput,
  followSquareAt,
  followUi,
} from "./input.ts";

const PREFERRED_TILE_SIZE = 48;

/** A draw state of this board: its tiles, the hint's marks on the squares and
 * whether the last frame drew the win flash's route, which crosses
 * tiles, so the next repaints every tile to take it off. */
interface FollowDrawState extends FillDrawState {
  /** The squares on the board. */
  readonly n: number;
  readonly tiles: TileCache;
  /** The arrow a drag draws, and what was under it. */
  readonly carried: CarriedSprite;
  readonly hint: OverlaySidecar;
  route: boolean;
}

// --- color indices ----------------------------------------------------

/** The surface of a square that is in no chain yet. */
const COL_CELL = FIRST_GAME_SLOT;
/** The lifted surface of a square whose number the puzzle fixed. */
const COL_GIVEN = FIRST_GAME_SLOT + 1;
const COL_GRID = FIRST_GAME_SLOT + 2;
/** The keyboard cursor, in its own color (see its assignment). */
const COL_PURPLE_CURSOR = FIRST_GAME_SLOT + 3;
const COL_DRAG_ORIGIN = FIRST_GAME_SLOT + 4;
const COL_ARROW = FIRST_GAME_SLOT + 5;
const COL_ARROW_BG_DIM = FIRST_GAME_SLOT + 6;
const COL_NUMBER = FIRST_GAME_SLOT + 7;
const COL_NUMBER_SET = FIRST_GAME_SLOT + 8;
const COL_NUMBER_SET_MID = FIRST_GAME_SLOT + 9;
const NBACKGROUNDS = CHAIN_FILLS.length;
const COL_B0 = FIRST_GAME_SLOT + 10;
const COL_M0 = COL_B0 + 1 * NBACKGROUNDS;
const COL_D0 = COL_B0 + 2 * NBACKGROUNDS;
const COL_X0 = COL_B0 + 3 * NBACKGROUNDS;

const BORDER = FOLLOW_BORDER;
const TWO_PI = 2 * Math.PI;

// --- per-tile flags ---------------------------------------------------

const F_CUR = 0x001;
const F_DRAG_SRC = 0x002;
const F_ERROR = 0x004;
const F_IMMUTABLE = 0x008;
const F_ARROW_POINT = 0x010;
const F_ARROW_INPOINT = 0x020;
const F_DIM = 0x040;
/** The displayed hint links from this square's arrow. The square's own ring,
 * outline and stripes ride `ds.hint`. */
const F_HINT_ARROW = 0x080;
/** The link out of this square is one the answer does not hold. Apart from
 * `F_ERROR`, which a given's number never shows: a clash of numbers is not
 * the given's fault, and a wrong link out of it is the player's. */
const F_MISTAKE = 0x800;
/** The win flash's highlight is on this square. */
const F_FLASH = 0x1000;
/** With {@link F_FLASH}: the highlight on this square is its leading edge. */
const F_FLASH_LEAD = 0x2000;

// --- palette ----------------------------------------------------------

/** `c` a share of the way toward the ink, in each scheme: the dark scheme's
 * ink is light, so there the step is toward white from the fill's own dark
 * value. Authored, because the inversion the app would otherwise apply lands
 * the mark on its fill. */
const towardInk = (c: Color, share: number): Color => {
  const dark = darkValue(c);
  if (dark === null) throw new Error("a chain fill authors its dark value");
  return token(mix(c, INK, share), mix(dark, WHITE, share));
};

/**
 * A number or arrow drawn **on** a chain's fill, at two strengths: `MID` for a
 * mark that should read clearly against it, `FAINT` for one that should be
 * present without competing (a square's own arrow when it is not the focus).
 *
 * Both are interpolations toward {@link INK} rather than authored colors,
 * because what they mean is *"this much of the way from the fill toward the
 * mark"*: change a fill and its two derived strengths follow.
 */
const ON_CHAIN_MID: readonly Color[] = CHAIN_FILLS.map((c) => towardInk(c, 0.3));

/** @see ON_CHAIN_MID */
const ON_CHAIN_FAINT: readonly Color[] = CHAIN_FILLS.map((c) => towardInk(c, 0.1));

/** A **fixed** number at mid strength, on the anchored chain's gray: the one
 * place {@link ON_CHAIN_MID}'s "toward the ink" rule does not apply, because
 * the mark is blue rather than black. */
const CHAIN_FIXED_NUMBER_MID = token(mix(CHAIN_FILLS[0], BLUE_BOLD, 0.3));

/** A tenth of the way from the board toward an arrow, so a square in no chain
 * still shows where its arrow would be. */
const emptyArrowDim = (background: Color): Color => mix(background, INK, 0.1);

/** A chain's fill **washed halfway into the board**: how a square shows its
 * chain while something else holds the player's attention. Relative to the
 * board rather than authored, so it stays a wash whatever the board's color. */
const washedChainFill = (background: Color, fill: Color): Color =>
  mix(background, fill, 0.5);

/**
 * Upstream signpost.c's `game_colors`: twelve named colors and four ramps of
 * one entry a chain fill.
 */
function buildPalette(background: Color): Color[] {
  const ret = rolePalette(background);

  ret[COL_CELL] = cellSurface(background);
  ret[COL_GIVEN] = GIVEN_SURFACE;

  ret[COL_NUMBER] = INK;
  ret[COL_ARROW] = INK;
  // Purple, because the board has spent the usual two: green is the arrow you
  // are dragging from (and a chain's color), blue the fixed numbers.
  ret[COL_PURPLE_CURSOR] = PURPLE;
  ret[COL_GRID] = surfaceGrid(background);
  // **This square's number is fixed** — a clue you were given, or one the
  // chain has forced, as opposed to one still floating.
  ret[COL_NUMBER_SET] = BLUE_BOLD;
  ret[COL_NUMBER_SET_MID] = CHAIN_FIXED_NUMBER_MID;
  ret[COL_DRAG_ORIGIN] = HELD;
  // A tenth off the surface the chainless square is painted in.
  ret[COL_ARROW_BG_DIM] = emptyArrowDim(cellSurface(background));

  for (let c = 0; c < NBACKGROUNDS; c++) {
    ret[COL_B0 + c] = CHAIN_FILLS[c];
    ret[COL_M0 + c] = ON_CHAIN_MID[c];
    ret[COL_D0 + c] = ON_CHAIN_FAINT[c];
    ret[COL_X0 + c] = washedChainFill(background, CHAIN_FILLS[c]);
  }
  return ret;
}

// --- primitive helpers ------------------------------------------------

/** An arrow centered on (cx,cy), pointing `ang` radians clockwise from up. */
function drawArrow(
  dr: GameDrawing,
  cx: number,
  cy: number,
  sz: number,
  ang: number,
  color: number,
): void {
  const s = Math.sin(ang);
  const c = Math.cos(ang);
  const xdx3 = Math.round(sz * (c / 3 + 1)) - sz;
  const xdy3 = Math.round(sz * (s / 3 + 1)) - sz;
  const xdx = Math.round(sz * (c + 1)) - sz;
  const xdy = Math.round(sz * (s + 1)) - sz;
  const ydx = -xdy;
  const ydy = xdx;

  const coords: Point[] = [
    { x: cx - ydx, y: cy - ydy },
    { x: cx + xdx, y: cy + xdy },
    { x: cx + xdx3, y: cy + xdy3 },
    { x: cx + xdx3 + ydx, y: cy + xdy3 + ydy },
    { x: cx - xdx3 + ydx, y: cy - xdy3 + ydy },
    { x: cx - xdx3, y: cy - xdy3 },
    { x: cx - xdx, y: cy - xdy },
  ];
  dr.drawPolygon(coords, color, color);
}

function drawStar(
  dr: GameDrawing,
  cx: number,
  cy: number,
  rad: number,
  npoints: number,
  color: number,
): void {
  const coords: Point[] = [];
  for (let n = 0; n < npoints * 2; n++) {
    const a = (TWO_PI * n) / (npoints * 2);
    const r = n % 2 ? rad / 2 : rad;
    coords.push({
      x: cx + Math.round(r * Math.sin(a)),
      y: cy + Math.round(-r * Math.cos(a)),
    });
  }
  dr.drawPolygon(coords, color, color);
}

function num2col(n: number, num: number): number {
  const set = setOfNumber(n, num);
  if (num <= 0 || set === 0) return COL_B0;
  return COL_B0 + 1 + ((set - 1) % (NBACKGROUNDS - 1));
}

// --- tile drawing -----------------------------------------------------

function dim(bg: number): number {
  return bg === COL_CELL ? COL_ARROW_BG_DIM : bg + COL_D0 - COL_B0;
}
function mid(bg: number): number {
  return bg + COL_M0 - COL_B0;
}
function dimbg(bg: number): number {
  return bg + COL_X0 - COL_B0;
}

/** Where a square's number is drawn, which the square and a ring in it both
 * read: in its top-left corner, as large as fits its width. */
function numberText(
  tx: number,
  ty: number,
  ts: number,
  text: string,
): { origin: Point; options: DrawTextOptions } {
  const cb = Math.floor(ts / 16);
  const asz = Math.floor((7 * ts) / 32);
  const size = Math.min(2 * asz, Math.floor((ts - 2 * cb) / text.length));
  return {
    origin: { x: tx + cb, y: ty + Math.floor(ts / 4) },
    options: { align: "left", baseline: "mathematical", fontType: "variable", size },
  };
}

/** The ink of a square's large arrow, on a square of set color `setcol`. */
function arrowInk(f: number, setcol: number): number {
  if (f & F_DRAG_SRC) return COL_DRAG_ORIGIN;
  if (f & F_DIM) return dim(setcol);
  if (f & F_ARROW_POINT) return mid(setcol);
  return COL_ARROW;
}

/** The ink of a square's number `num` of `n`, on a square of set color
 * `setcol`. */
function numberInk(f: number, setcol: number, num: number, n: number): number {
  if (f & F_MISTAKE || (f & F_ERROR && !(f & F_IMMUTABLE))) return COL_ERROR;
  // A given's number is read against its lifted surface, which the faint
  // strengths made for a region's fill do not clear in the dark scheme: it
  // steps down once while a drag dims the board, and never when linked.
  if (f & F_IMMUTABLE) return f & F_DIM ? COL_NUMBER_SET_MID : COL_NUMBER_SET;
  if (f & F_DIM) return dim(setcol);
  if ((f & F_ARROW_POINT || num === n) && (f & F_ARROW_INPOINT || num === 1))
    return mid(setcol);
  return COL_NUMBER;
}

/** The square's surface. A given keeps its lift while a drag dims the rest,
 * since who put the number there does not change with the player's focus. */
function surfaceInk(f: number, setcol: number, empty: boolean): number {
  if (f & F_FLASH) return f & F_FLASH_LEAD ? COL_FLASH_LEAD : COL_FLASH;
  if (empty || !(f & (F_IMMUTABLE | F_DIM))) return setcol;
  return f & F_IMMUTABLE ? COL_GIVEN : dimbg(setcol);
}

function tileRedraw(
  dr: GameDrawing,
  ds: FollowDrawState,
  { tx, ty, i }: { readonly tx: number; readonly ty: number; readonly i: number },
  { dir, num, f }: { readonly dir: number; readonly num: number; readonly f: number },
): void {
  const ts = ds.tileSize;
  const n = ds.n;
  const cb = Math.floor(ts / 16);
  const empty = num === 0 && !(f & F_ARROW_POINT) && !(f & F_ARROW_INPOINT);

  const setcol = empty ? COL_CELL : num2col(n, num);

  const arrowcol = arrowInk(f, setcol);
  const textcol = numberInk(f, setcol, num, n);
  const sarrowcol = f & F_DIM ? dim(setcol) : COL_ARROW;

  dr.drawRect({ x: tx, y: ty, w: ts, h: ts }, surfaceInk(f, setcol, empty));
  // The grid line this square shares with its upper and left neighbors; the
  // frame closes the first row and column.
  if (ty > BORDER) dr.drawRect({ x: tx, y: ty, w: ts, h: 1 }, COL_GRID);
  if (tx > BORDER) dr.drawRect({ x: tx, y: ty, w: 1, h: ts }, COL_GRID);
  // The line a hint's sentence names, under everything the square shows.
  ds.hint.drawHatch(dr, i, { x: tx, y: ty, w: ts, h: ts }, ts);

  // Large outward-pointing arrow (or star for the final immutable cell).
  const asz = Math.floor((7 * ts) / 32);
  const acx = tx + Math.floor(ts / 2) + asz;
  const acy = ty + Math.floor(ts / 2) + asz;
  const glyph = (color: number): void => {
    if (num === n && f & F_IMMUTABLE) drawStar(dr, acx, acy, asz, 5, color);
    else drawArrow(dr, acx, acy, asz, (TWO_PI * dir) / 8, color);
  };
  // The arrow a hint links from is drawn inside its ring, further down.
  if (!(f & F_HINT_ARROW)) glyph(arrowcol);
  if (f & F_CUR) drawRectCorners(dr, acx, acy, asz + 1, COL_PURPLE_CURSOR);

  // Predecessor dot: cell needs a predecessor and doesn't have one.
  const dcx = tx + Math.floor(ts / 2) - asz;
  const dcy = ty + Math.floor(ts / 2) + asz;
  if (!(f & F_ARROW_INPOINT) && num !== 1) {
    dr.drawCircle({ x: dcx, y: dcy }, Math.floor(asz / 4), sarrowcol, sarrowcol);
  }

  // Number / set text.
  const numberBoxes: Rect[] = [];
  if (!empty) {
    const p = chainLabel(n, num);
    const { origin, options } = numberText(tx, ty, ts, p);
    dr.drawText(origin, options, textcol, p);
    numberBoxes.push(textBox(origin, options, p));
  }

  // The hint's marks, inside the square, which repaints them away when its
  // flags change. The number sits flush in the square's corner, where no
  // round ring inside the square can hold it, so a ring leaves it outside.
  const thick = Math.max(2, cb >> 1);
  const tile = { x: tx, y: ty, w: ts, h: ts };
  const clear = { enclose: [], avoid: numberBoxes };
  if (f & F_HINT_ARROW) {
    // A circle round the arrow, wide enough for the arrow's back corners,
    // with the arrow inside in the ring's ink.
    const r = Math.ceil(1.05 * asz) + thick + 1;
    dr.drawRing({ x: acx - r, y: acy - r, w: 2 * r, h: 2 * r }, clear, thick, {
      room: tile,
      inside: glyph,
    });
  }
  const band = { box: tile, outer: 0, inner: thick };
  drawMarkSides(dr, band, ds.hint.outlineSides(i), COL_HINT_OUTLINE);
  // Not `drawCellRing`, which centers its ring: the number is flush in the
  // corner, and only a ring free to move off center leaves it outside.
  if (ds.hint.ringed(i)) dr.drawRing(tile, clear, thick);

  dr.drawUpdate({ x: tx, y: ty, w: ts, h: ts });
}

/**
 * The win flash's route: a line from each square to the next number's, lit
 * where the highlight is along it, so the eye follows the sequence across
 * the board as it follows Tracks' track. A line stops short of its two
 * squares' number and arrow. Whether any of it was drawn.
 */
function drawWinRoute(
  dr: GameDrawing,
  ts: number,
  w: number,
  nums: Int32Array,
  flash: Flash,
): boolean {
  const n = nums.length;
  const at = new Map<number, number>();
  nums.forEach((num, i) => {
    if (num > 0) at.set(num, i);
  });
  const center = (i: number): Point => ({
    x: BORDER + (i % w) * ts + ts / 2,
    y: BORDER + Math.floor(i / w) * ts + ts / 2,
  });
  const thickness = Math.max(2, Math.round(ts / 10));
  const pieces = 8;
  let drawn = false;
  for (let k = 1; k < n; k++) {
    const a = at.get(k);
    const b = at.get(k + 1);
    if (a === undefined || b === undefined) continue;
    const from = center(a);
    const to = center(b);
    // The share of the line inside each end square, nearly to its edge: a
    // diagonal leaving by the top left would otherwise cross the number.
    const span = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    const margin = Math.min(0.45, (0.9 * ts) / 2 / span);
    const along = (t: number): Point => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    });
    for (let p = 0; p < pieces; p++) {
      const t0 = margin + ((1 - 2 * margin) * p) / pieces;
      const t1 = margin + ((1 - 2 * margin) * (p + 1)) / pieces;
      const tone = flash.win(k + (t0 + t1) / 2);
      if (!tone) continue;
      const color = tone === WIN_LEAD ? COL_FLASH_LEAD : COL_FLASH;
      dr.drawLine(along(t0), along(t1), color, thickness);
      drawn = true;
    }
  }
  return drawn;
}

/** What a square's flags read beside its errors. */
interface SquareLooks {
  readonly w: number;
  /** Where the cursor shows, or null. */
  readonly cursor: { readonly x: number; readonly y: number } | null;
  readonly held: FollowDrag | null;
  readonly chains: Chains;
  readonly nums: Int32Array;
  readonly flash: FillFrame["flash"];
  readonly hintArrows: ReadonlySet<number>;
}

/** Square `i`'s flags but its errors: the cursor, the drag's source and the
 * squares it cannot link to, a given square, the win flash, which runs the
 * sequence (a square's position is its number), a hint's arrow, and the
 * arrows out of it and into it. */
function flagsOf(l: SquareLooks, i: number): number {
  const { held, chains, nums } = l;
  let f = 0;
  if (l.cursor !== null && i % l.w === l.cursor.x && Math.floor(i / l.w) === l.cursor.y)
    f |= F_CUR;
  if (held !== null && held !== undefined) {
    if (i === held.of.from) f |= F_DRAG_SRC;
    else if (
      !held.secondary
        ? chains.valueTo(held.of.from, i) === 0
        : chains.valueTo(i, held.of.from) === 0
    )
      f |= F_DIM;
  }
  if (chains.given[i] >= 0) f |= F_IMMUTABLE;
  if (nums[i] > 0) {
    const tone = l.flash.win(nums[i]);
    if (tone) f |= tone === WIN_LEAD ? F_FLASH | F_FLASH_LEAD : F_FLASH;
  }
  if (l.hintArrows.has(i)) f |= F_HINT_ARROW;
  if (chains.next[i] >= 0) f |= F_ARROW_POINT;
  if (chains.prev[i] >= 0) f |= F_ARROW_INPOINT;
  return f;
}

/** The grid's frame: a pixel outside a board `w` by `h`. */
const frameOf = (ts: number, w: number, h: number): Rect => ({
  x: BORDER - 1,
  y: BORDER - 1,
  w: ts * w + 2,
  h: ts * h + 2,
});

/** A board of chains drawn: the squares, the win's route over them, and the
 * arrow a drag carries. */
export function followRender(
  module: FillRenderModule,
  input: FollowInput<FillDrawState>,
): FillRender {
  const rules = rulesOf(module);

  const redraw = (dr: GameDrawing, base: FillDrawState, frame: FillFrame): void => {
    const ds = base as FollowDrawState;
    const { state: board, ui, flash, hint, mistakes } = frame;
    const ts = ds.tileSize;
    const { w, h } = board;
    const n = w * h;

    // Take up the dragged arrow drawn last frame.
    eraseCarried(dr, ds.carried, ts);

    // A drag that would make a move shows the board it would leave.
    const edit = input.released(board, ui, ts);
    const shown = edit === null ? board : applyMove(module, board, edit);
    const chains = chainsOf(module, shown);
    const nums = chainSlot.of(shown);
    const held = liveDrag(followUi.of(ui).drag);

    if (ds.tiles.firstFrame()) drawRectOutline(dr, frameOf(ts, w, h), COL_GRID);

    const wrong = new Set(mistakes?.map((m) => m.cell));
    const marks = stepMarks(hint);
    ds.hint.pack(marks, (x, y) => y * w + x);
    const hintArrows = new Set(marks.of("ring", ASKED_ARROW).map((p) => p.y * w + p.x));
    const broken = new Set([...liveErrors(rules, shown).byRule.values()].flat(2));
    const spoiled = chainsBroken(chains);

    // The route drawn last frame crosses tiles, so every tile repaints to take
    // it off; the next frame's route, if any, goes on after the tiles.
    if (ds.route) ds.tiles.forgetAll();

    const cursor = ui.cursor.visible ? ui.cursor : null;
    const looks: SquareLooks = { w, cursor, held, chains, nums, flash, hintArrows };
    for (let i = 0; i < n; i++) {
      const x = i % w;
      const y = Math.floor(i / w);
      let f = flagsOf(looks, i);
      if (spoiled || broken.has(i)) f |= F_ERROR;
      if (wrong.has(i)) f |= F_MISTAKE;
      const prev = chains.prev[i];
      const dirIn = prev >= 0 ? chains.arrow[prev] - 1 : -1;
      if (ds.tiles.changed(i, f, nums[i], dirIn))
        tileRedraw(
          dr,
          ds,
          { tx: BORDER + x * ts, ty: BORDER + y * ts, i },
          { dir: chains.arrow[i] - 1, num: nums[i], f },
        );
    }

    ds.route = flash.winning && drawWinRoute(dr, ts, w, nums, flash);

    if (held !== null) drawDragArrow(dr, ds, chains, w, held, edit !== null);
  };

  return {
    preferredTileSize: PREFERRED_TILE_SIZE,
    computeSize: (p, ts) => ({ w: ts * p.w + 2 * BORDER, h: ts * p.h + 2 * BORDER }),
    colors: buildPalette,
    newDrawState: (board, tileSize) => {
      const n = board.w * board.h;
      const hint = new OverlaySidecar(n);
      const ds: FollowDrawState = {
        tileSize,
        tiles: new TileCache(n, { words: 3, overlays: [hint] }),
        carried: newCarriedSprite(),
        n,
        hint,
        route: false,
      };
      return ds;
    },
    redraw,
  };
}

/** The arrow under the pointer: the one the link would leave by where letting
 * go would make one, and else one pointing from the square pressed, or
 * toward it. */
function drawDragArrow(
  dr: GameDrawing,
  ds: FollowDrawState,
  chains: Chains,
  w: number,
  held: FollowDrag,
  linking: boolean,
): void {
  const ts = ds.tileSize;
  const at = { x: held.ex, y: held.ey };
  const { from } = held.of;
  const before = !held.secondary;
  const over = followSquareAt({ w, h: chains.next.length / w }, ts, at);
  let angle: number;
  if (linking && over >= 0) {
    angle = (TWO_PI * (chains.arrow[before ? from : over] - 1)) / 8;
  } else {
    const ox = (from % w) * ts + BORDER + Math.floor(ts / 2);
    const oy = Math.floor(from / w) * ts + BORDER + Math.floor(ts / 2);
    // Clockwise from up, away from the square or toward it.
    angle = Math.atan2(at.x - ox, oy - at.y) + (before ? 0 : Math.PI);
  }
  const sprite = ds.carried;
  const side = ts + 3;
  const half = Math.floor(ts / 2);
  sprite.bl ??= dr.blitterNew({ w: side, h: side });
  sprite.at = { x: at.x - half - 2, y: at.y - half - 2 };
  dr.blitterSave(sprite.bl, sprite.at);
  drawArrow(dr, at.x, at.y, Math.floor((7 * ts) / 32), angle, COL_ARROW);
  dr.drawUpdate({ ...sprite.at, w: side, h: side });
}

const DIR_NAMES = ["N ", "NE", "E ", "SE", "S ", "SW", "W ", "NW"] as const;

/** The board as text: each square's arrow, with `I` where its number is
 * given, over its number or letter. */
export function followText(module: FillRenderModule, b: FillBoard): string {
  const chains = chainsOf(module, b);
  const nums = chainSlot.of(b);
  // Each row is three lines: the arrows, the numbers under them, and a blank.
  return gridText(b.w, 3 * b.h, (x, line) => {
    const i = Math.floor(line / 3) * b.w + x;
    switch (line % 3) {
      case 0:
        return `${DIR_NAMES[chains.arrow[i] - 1]}${chains.given[i] >= 0 ? "I" : " "} `;
      case 1:
        return `${chainLabel(b.values.length, nums[i]).padStart(3)} `;
      default:
        return "";
    }
  });
}
