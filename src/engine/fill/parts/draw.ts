/**
 * How a board of parts (`parts.ts`, Map's regions) is drawn: over its
 * squares, each painted in its part's value, the borders between parts
 * drawn and a jagged border smoothed along a square's diagonal
 * (`render/parts-geometry.ts`), the notes as dots in a fixed formation on
 * every square of the part, a mistake red round each of its squares, and a
 * live error as a diamond on the border two clashing parts share, each
 * part's number at its label point where the player shows them; a hint's
 * ring at the part's label point, its outline a dashed band inside the
 * part's border, and a struck note crossed. Upstream map.c's `draw_square`
 * and `game_redraw`, the hint's marks the hand-written Map's. The fill renderer (`render.ts`)
 * keys a tile a cell and reads a cell as one square, so a board whose cells
 * are parts is drawn by this one (design.md § "Decisions" 30 of
 * `born-candidate-note-family-last`).
 */

import {
  COL_CURSOR,
  COL_ERROR,
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_HINT_OUTLINE,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, NOTE, type StepMarks, stepMarks } from "../../contract/hint-words.ts";
import type { DrawTextOptions, Point, Rect } from "../../contract/types.ts";
import { drawStrike, glyphFont } from "../../render/draw.ts";
import { liveErrors } from "../../render/live-errors.ts";
import type { PencilIndicatorCache } from "../../render/pencil-indicator.ts";
import {
  pencilIndicatorBox,
  pencilIndicatorCanvas,
  pencilIndicatorReach,
  repaintPencilIndicator,
} from "../../render/pencil-indicator.ts";
import { type RingClear, ringFits, textBox } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { sweepRanks, WIN_LEAD, WIN_NONE } from "../../render/win-wave.ts";
import { rulesOf } from "../answer.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import { squaresIn } from "../clues.ts";
import { encodeDesc } from "../desc.ts";
import { pointerHolds } from "../extras.ts";
import type { FillParams } from "../game-id.ts";
import type { PartsSpace } from "../parts-space.ts";
import {
  type CarriedLook,
  type CarriedSprite,
  carriedLook,
  drawCarried,
  eraseCarried,
  newCarriedSprite,
} from "../render/carried.ts";
import {
  COL_ERRTEXT,
  COL_INK,
  type FillPalette,
  fillPalette,
  swatchOf,
} from "../render/palette.ts";
import { type Band, bandWidth, drawBands } from "../render/parts-bands.ts";
import {
  BOTTOM,
  LEFT,
  type PartsGeometry,
  partAt,
  partsGeometry,
  RIGHT,
  split,
  TOP,
} from "../render/parts-geometry.ts";
import type { FillRenderModule } from "../render/setup.ts";
import type { FillDrawState, FillFrame, FillLook, TypedRender } from "../render.ts";
import { partsUi } from "./ui.ts";

const PREFERRED_TILE_SIZE = 32;

/** The values a square's dot formation has room for, one a row. */
const NOTED = 4;

// A square's first key word: its top and bottom triangles' parts' values,
// their notes, whether either part is a mistake, and the win flash on each.
const BOTTOM_VALUE = 4;
const TOP_NOTES = 8;
const BOTTOM_NOTES = 12;
const MISTAKE = 1 << 16;
const TOP_LIT = 17;
const BOTTOM_LIT = 19;
// Whether the square's top and bottom triangles are the selected part's,
// and whether it is the part's first square, which takes the note-taking
// corner while notes are typed.
const SELECTED_TOP = 1 << 21;
const SELECTED_BOTTOM = 1 << 22;
const NOTES_CORNER = 1 << 23;
// The display preferences: the parts' numbers shown, and the notes large.
const NUMBERED = 1 << 24;
const LARGE_NOTES = 1 << 25;

// A square's hint word: its top and bottom triangles' parts' roles in the
// step, and the notes the step strikes in each.
const TARGET = 1;
const EVIDENCE = 2;
const BOTTOM_ROLE = 2;
const TOP_STRUCK = 4;
const BOTTOM_STRUCK = 8;

/** A hint's ring round a part, as `GameDrawing.drawRing` takes it. */
interface PartRing {
  readonly box: Rect;
  readonly clear: RingClear;
  readonly room: Rect;
  readonly thickness: number;
}

/** The sizes the parts' numbers are tried at, in shares of a square. */
const LABEL_SHARES = [0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.3] as const;

/** The size found for a board's numbers at each tile size, which every
 * square's repaint reads. */
const labelSizes = new WeakMap<PartsGeometry, Map<number, number>>();

/** The size of every part's number at tile size `ts`: the largest at which a
 * hint's ring goes round any one of them and keeps off its neighbors'. */
function labelSize(g: PartsGeometry, ts: number): number {
  const sizes = labelSizes.get(g) ?? new Map<number, number>();
  labelSizes.set(g, sizes);
  const known = sizes.get(ts);
  if (known !== undefined) return known;
  const parts = Array.from({ length: g.n }, (_, p) => p);
  const roomy = (size: number): boolean =>
    parts.every((p) => {
      const { box, clear, room, thickness } = ringRound(g, p, ts, size);
      return ringFits(box, clear, thickness, room) !== null;
    });
  const tried = LABEL_SHARES.map((share) => Math.floor(share * ts));
  const size = tried.find(roomy) ?? tried[tried.length - 1];
  sizes.set(ts, size);
  return size;
}

/** Where part `p`'s number is drawn, `size` high: at its label point, the
 * same in every square that draws a piece of it. */
function labelOf(
  g: PartsGeometry,
  p: number,
  ts: number,
  o: number,
  size: number,
): { origin: Point; options: DrawTextOptions } {
  return {
    origin: {
      x: o + Math.floor((ts * g.labels[p].x) / 2),
      y: o + Math.floor((ts * g.labels[p].y) / 2),
    },
    options: glyphFont(size),
  };
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The bands a triangle of a part takes along its border, outermost first:
 * the selection's, then the dashed line of a part the step reasons from,
 * set in from it so that where it borders the part the step decides the two
 * never run together. The decided part's own mark is its ring. */
function bandsOf(selected: boolean, role: number, ts: number): Band[] {
  const t = bandWidth(ts);
  const out: Band[] = [];
  let reach = 0;
  if (selected) {
    out.push({ from: 0, to: t, color: COL_CURSOR });
    reach = t;
  }
  if (role === EVIDENCE) {
    const from = reach + t;
    out.push({
      from,
      to: from + Math.max(1, Math.round((2 * t) / 3)),
      color: COL_HINT_OUTLINE,
      dash: Math.max(4, Math.round(ts / 3)),
    });
  }
  return out;
}

/** The borders between parts on square `s`'s top and left, at `tile`,
 * and its top left corner where any border meets it. */
function drawBorders(dr: GameDrawing, g: PartsGeometry, s: number, tile: Rect): void {
  const { w } = g;
  const x = s % w;
  const y = Math.floor(s / w);
  const { x: px, y: py, w: ts } = tile;
  const at = (t: number, sx: number, sy: number) => partAt(g, t, sy * w + sx);
  if (x === 0 || at(RIGHT, x - 1, y) !== at(LEFT, x, y))
    dr.drawRect({ x: px, y: py, w: 1, h: ts }, COL_INK);
  if (y === 0 || at(BOTTOM, x, y - 1) !== at(TOP, x, y))
    dr.drawRect({ x: px, y: py, w: ts, h: 1 }, COL_INK);
  if (
    x === 0 ||
    y === 0 ||
    at(RIGHT, x - 1, y - 1) !== at(TOP, x, y) ||
    at(BOTTOM, x - 1, y - 1) !== at(LEFT, x, y)
  )
    dr.drawRect({ x: px, y: py, w: 1, h: 1 }, COL_INK);
}

/** A mistake: a red outline inset in `tile`, a square of the part. */
function drawMistake(dr: GameDrawing, tile: Rect): void {
  const { x: px, y: py, w: ts } = tile;
  const inset = Math.max(1, Math.floor(ts / 12));
  const t = Math.max(1, Math.floor(ts / 16));
  const x0 = px + inset;
  const y0 = py + inset;
  const bw = ts - 2 * inset;
  dr.drawRect({ x: x0, y: y0, w: bw, h: t }, COL_ERROR);
  dr.drawRect({ x: x0, y: y0 + bw - t, w: bw, h: t }, COL_ERROR);
  dr.drawRect({ x: x0, y: y0, w: t, h: bw }, COL_ERROR);
  dr.drawRect({ x: x0 + bw - t, y: y0, w: t, h: bw }, COL_ERROR);
}

/** The square that takes the note-taking corner while notes are typed in
 * part `p`: the part's first whose top left corner is the part's, where
 * the corner shows whole, else its first. */
function notesSquareOf(g: PartsGeometry, p: number): number {
  const squares = Array.from({ length: g.w * g.h }, (_, s) => s);
  return (
    squares.find((s) => partAt(g, TOP, s) === p && partAt(g, LEFT, s) === p) ??
    squares.find((s) => partAt(g, TOP, s) === p || partAt(g, BOTTOM, s) === p) ??
    -1
  );
}

/** Each square's error word: a diamond on each border of `pairs`, the
 * pairs of parts the rules say clash, on every square its point touches. */
function borderErrors(
  g: PartsGeometry,
  pairs: readonly (readonly [number, number])[],
): Int32Array {
  const { w, h, n } = g;
  const errs = new Int32Array(w * h);
  const mark = (sx: number, sy: number, bx: number, by: number) => {
    if (sx >= 0 && sx < w && sy >= 0 && sy < h) errs[sy * w + sx] |= 1 << (by * 3 + bx);
  };
  for (const [a, c] of pairs) {
    const at = g.borders.get(a * n + c);
    if (at === undefined) continue;
    const ex = Math.floor(at.x / 2);
    const ey = Math.floor(at.y / 2);
    const xo = at.x % 2;
    const yo = at.y % 2;
    mark(ex, ey, xo, yo);
    if (xo === 0) mark(ex - 1, ey, 2, yo);
    if (yo === 0) mark(ex, ey - 1, xo, 2);
    if (xo === 0 && yo === 0) mark(ex - 1, ey - 1, 2, 2);
  }
  return errs;
}

/** Each square's tile word on frame `frame`: the values and notes of its two
 * parts, whether either is a mistake, lit by the win flash or selected, and
 * the note-taking corner and the preferences it shows. */
function squareKeys(
  g: PartsGeometry,
  { state: b, ui, flash, mistakes }: FillFrame,
): Int32Array {
  const wh = g.w * g.h;
  // The win flash sweeps the parts, each lit whole, ranked by its label
  // point along the diagonal.
  const lit = new Uint8Array(g.n);
  if (flash.winning) {
    const ranks = sweepRanks(g.labels);
    for (let p = 0; p < g.n; p++) lit[p] = flash.win(ranks[p]);
  }
  // The selected part, hidden while the win flash plays, and while notes are
  // typed the square that takes the note-taking corner.
  const selected = ui.cursor.visible && !flash.winning ? ui.cursor.x : -1;
  const notesSquare = selected >= 0 && ui.notes?.on ? notesSquareOf(g, selected) : -1;
  const wrong = new Set((mistakes ?? []).map((m) => m.cell));
  const notesOf = (p: number): number =>
    b.values[p] !== 0 || b.pencil === null ? 0 : (b.pencil[p] >> 1) & 15;
  const shown =
    (partsUi.of(ui).partNumbers ? NUMBERED : 0) |
    (partsUi.of(ui).largeNotes ? LARGE_NOTES : 0);
  const keys = new Int32Array(wh);
  for (let s = 0; s < wh; s++) {
    const t = partAt(g, TOP, s);
    const u = partAt(g, BOTTOM, s);
    keys[s] =
      b.values[t] |
      (b.values[u] << BOTTOM_VALUE) |
      (notesOf(t) << TOP_NOTES) |
      (notesOf(u) << BOTTOM_NOTES) |
      (wrong.has(t) || wrong.has(u) ? MISTAKE : 0) |
      (lit[t] << TOP_LIT) |
      (lit[u] << BOTTOM_LIT) |
      (t === selected ? SELECTED_TOP : 0) |
      (u === selected ? SELECTED_BOTTOM : 0) |
      (s === notesSquare ? NOTES_CORNER : 0) |
      shown;
  }
  return keys;
}

/** The hint's role for each of `n` parts, a ring winning over an outline,
 * the parts it rings, and the notes it strikes where the board takes notes. */
function hintRoles(
  marks: StepMarks,
  n: number,
  noted: boolean,
): { role: Uint8Array; struck: Uint8Array; ringed: number[] } {
  const role = new Uint8Array(n);
  const struck = new Uint8Array(n);
  for (const c of marks.of("outline", CELL)) role[c.x] = EVIDENCE;
  const ringed = marks.of("ring", CELL).map((c) => c.x);
  for (const p of ringed) role[p] = TARGET;
  if (noted) for (const m of marks.of("strike", NOTE)) struck[m.x] |= 1 << (m.n - 1);
  return { role, struck, ringed };
}

/** Where a board of parts lies on its squares, which its drawing and its
 * input both read: one board is drawn and pressed frame after frame, so a
 * board's geometry is made once, from its clues. */
export function geometryOfParts(
  module: FillModule,
  parts: PartsSpace,
): (b: FillBoard) => PartsGeometry {
  const deal = module.deal;
  if (deal === undefined) throw new Error("parts: a board of parts is dealt");
  const made = new WeakMap<object, PartsGeometry>();
  return (b) => {
    const key = b.dealt as object;
    let got = made.get(key);
    if (got === undefined) {
      const map = squaresIn(b.dealt, parts.of);
      // Upstream seeds the smoothing with the ID, which the board's clues
      // write again.
      got = partsGeometry(map, encodeDesc(module, deal, spaceOf(module, b), b.dealt));
      made.set(key, got);
    }
    return got;
  };
}

/** The board's corner on a canvas of tile size `ts`, past the pencil
 * indicator's reach. */
const origin = (ts: number): number => pencilIndicatorReach(ts);

/** The canvas of a board of `p.w` by `p.h` squares. */
const partsCanvas = (p: Pick<FillParams, "w" | "h">, ts: number) =>
  pencilIndicatorCanvas({ w: p.w * ts + 1, h: p.h * ts + 1 }, ts);

/** How a board's values look: its palette, and every value a picture,
 * drawn by its painter as the carry's are. */
interface PartsLook {
  readonly pal: FillPalette;
  readonly pictured: CarriedLook;
}

/** What one square is drawn from: its tile, hint and error words, and the
 * hint's rings that reach it. */
interface PartsSquare {
  readonly s: number;
  readonly key: number;
  readonly errs: number;
  readonly hint: number;
  readonly rings: readonly PartRing[];
}

interface PartsDrawState extends FillDrawState, PencilIndicatorCache {
  readonly tiles: TileCache;
  readonly carried: CarriedSprite;
  /** The rings each square was last drawn with, which no tile word holds: a
   * ring reaches squares outside its part. */
  readonly ringKeys: string[];
}

/** What a redraw reads, made once a board of parts. */
interface PartsContext {
  readonly look: PartsLook;
  readonly rules: ReturnType<typeof rulesOf>;
  /** What the pointer holds. */
  readonly heldBy: ReturnType<typeof pointerHolds>;
  readonly geometryOf: (b: FillBoard) => PartsGeometry;
}

export function partsRender(
  module: FillRenderModule,
  look: FillLook,
  geometryOf: (b: FillBoard) => PartsGeometry,
): TypedRender<PartsDrawState> {
  const { play } = look;
  const pal = fillPalette(play, { numbered: false, walled: false, onEdges: false });
  const c: PartsContext = {
    look: {
      pal,
      pictured: carriedLook(pal, (v) => {
        throw new Error(`parts: no painter for value ${v}`);
      }),
    },
    rules: rulesOf(module),
    heldBy: pointerHolds(play),
    geometryOf,
  };
  return {
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin,
    computeSize: partsCanvas,
    colors: pal.colors,
    newDrawState: (b, tileSize) => {
      const g = geometryOf(b);
      if (b.pencil !== null && pal.byValue.size > NOTED)
        throw new Error(`parts: a square's notes have room for ${NOTED} values`);
      return {
        tileSize,
        tiles: new TileCache(g.w * g.h, { words: 3 }),
        carried: newCarriedSprite(),
        pencilModeShown: null,
        ringKeys: new Array<string>(g.w * g.h).fill(""),
      };
    },
    redraw: (dr, ds, frame) => redrawParts(c, dr, ds, frame),
    keySwatch: (v) => swatchOf(pal.byValue, v),
  };
}

function redrawParts(
  c: PartsContext,
  dr: GameDrawing,
  ds: PartsDrawState,
  frame: FillFrame,
): void {
  const { state: b, ui, hint } = frame;
  const g = c.geometryOf(b);
  const { w, h, n } = g;
  const wh = w * h;
  const { tileSize: ts, ringKeys } = ds;
  const o = origin(ts);
  eraseCarried(dr, ds.carried, ts);
  if (ds.tiles.firstFrame())
    dr.drawRect({ x: o, y: o, w: w * ts + 1, h: h * ts + 1 }, COL_INK);

  const keys = squareKeys(g, frame);

  const errs = borderErrors(g, liveErrors(c.rules, b).pairs);
  const { role, struck, ringed } = hintRoles(stepMarks(hint), n, b.pencil !== null);
  const rings = ringed.map((p) => ringOf(g, p, ts, partsUi.of(ui).partNumbers));
  for (let s = 0; s < wh; s++) {
    const t = partAt(g, TOP, s);
    const u = partAt(g, BOTTOM, s);
    const hintWord =
      role[t] |
      (role[u] << BOTTOM_ROLE) |
      (struck[t] << TOP_STRUCK) |
      (struck[u] << BOTTOM_STRUCK);
    const tile = {
      x: o + (s % w) * ts,
      y: o + Math.floor(s / w) * ts,
      w: ts,
      h: ts,
    };
    const here = rings.filter((r) => overlaps(r.room, tile));
    const ringKey = here.length > 0 ? JSON.stringify(here) : "";
    const changed = ds.tiles.changed(s, keys[s], errs[s], hintWord);
    if (changed || ringKeys[s] !== ringKey) {
      drawSquare(dr, c.look, ts, g, {
        s,
        key: keys[s],
        errs: errs[s],
        hint: hintWord,
        rings: here,
      });
      ringKeys[s] = ringKey;
    }
  }

  repaintPencilIndicator(
    dr,
    ds,
    ui.notes?.on ?? false,
    pencilIndicatorBox(partsCanvas(g, ts), ts),
    c.look.pal.PENCIL_STYLE,
  );
  drawCarried(dr, ds.carried, ts, c.heldBy(ui), c.look.pictured);
}

function drawSquare(
  dr: GameDrawing,
  look: PartsLook,
  ts: number,
  g: PartsGeometry,
  { s, key, errs, hint, rings }: PartsSquare,
): void {
  const { w } = g;
  const x = s % w;
  const y = Math.floor(s / w);
  const o = origin(ts);
  const px = o + x * ts;
  const py = o + y * ts;
  const tile: Rect = { x: px, y: py, w: ts, h: ts };
  const lit = (shift: number, v: number): number => {
    const tone = (key >> shift) & 3;
    return tone === WIN_NONE
      ? look.pictured.surface(v)
      : tone === WIN_LEAD
        ? COL_FLASH_LEAD
        : COL_FLASH;
  };
  dr.clip(tile);
  dr.drawRect(tile, lit(TOP_LIT, key & 15));

  // The bottom part's triangle, where the square is split: the diagonal
  // runs from top right to bottom left where the left triangle goes with
  // the top one.
  if (split(g, s)) {
    const apex = partAt(g, LEFT, s) === partAt(g, TOP, s) ? px + ts + 1 : px - 1;
    dr.drawPolygon(
      [
        { x: px - 1, y: py + ts + 1 },
        { x: apex, y: py - 1 },
        { x: px + ts + 1, y: py + ts + 1 },
      ],
      lit(BOTTOM_LIT, (key >> BOTTOM_VALUE) & 15),
      COL_INK,
    );
  }

  // The selection's and the hint's bands inside the part's border, under
  // the notes.
  const notesCorner = (key & NOTES_CORNER) !== 0;
  drawBands(
    dr,
    g,
    { s, x0: px, y0: py, ts },
    {
      top: bandsOf((key & SELECTED_TOP) !== 0, hint & 3, ts),
      bottom: bandsOf((key & SELECTED_BOTTOM) !== 0, (hint >> BOTTOM_ROLE) & 3, ts),
    },
    {
      top: notesCorner && (key & SELECTED_TOP) !== 0,
      bottom: notesCorner && (key & SELECTED_BOTTOM) !== 0,
      color: COL_CURSOR,
    },
    COL_INK,
  );

  drawNotes(dr, look, g, { s, tile, key, hint });
  drawBorders(dr, g, s, tile);
  drawErrors(dr, errs, tile);
  if (key & NUMBERED) drawLabels(dr, g, s, ts);
  if (key & MISTAKE) drawMistake(dr, tile);

  // A hint's rings over the square, each the part of it this square holds.
  for (const ring of rings)
    dr.drawRing(ring.box, ring.clear, ring.thickness, { room: ring.room });

  dr.unclip();
  dr.drawUpdate(tile);
}

/** The notes, a value a row, each in its column of a 5 by 5 formation, on
 * the triangle of square `s` it falls in; none on the diagonal of a split
 * square. */
function drawNotes(
  dr: GameDrawing,
  look: PartsLook,
  g: PartsGeometry,
  { s, tile, key, hint }: Pick<PartsSquare, "s" | "key" | "hint"> & { tile: Rect },
): void {
  const { x: px, y: py, w: ts } = tile;
  const top = partAt(g, TOP, s);
  for (let yo = 0; yo < NOTED; yo++) {
    const xo = (yo * 2 + 1) % 5;
    const t =
      yo < xo && yo < 3 - xo
        ? TOP
        : yo > xo && yo > 3 - xo
          ? BOTTOM
          : xo < 2
            ? LEFT
            : RIGHT;
    if (yo === xo && partAt(g, TOP, s) !== partAt(g, LEFT, s)) continue;
    if (yo === 3 - xo && partAt(g, TOP, s) !== partAt(g, RIGHT, s)) continue;
    const onTop = partAt(g, t, s) === top;
    const notes = onTop ? key >> TOP_NOTES : key >> BOTTOM_NOTES;
    if ((notes & (1 << yo)) === 0) continue;
    const middle = {
      x: px + Math.floor(((xo + 1) * ts) / 5),
      y: py + Math.floor(((yo + 1) * ts) / 5),
    };
    const r = key & LARGE_NOTES ? Math.floor(ts / 4) : Math.floor(ts / 7);
    look.pictured.note(
      dr,
      { x: middle.x - r, y: middle.y - r, w: 2 * r, h: 2 * r },
      yo + 1,
    );
    // A struck note is a shape, struck once, as a square board's notes
    // drawn as pictures are.
    const struck = onTop ? hint >> TOP_STRUCK : hint >> BOTTOM_STRUCK;
    if (struck & (1 << yo))
      drawStrike(dr, middle, Math.floor((4 * r) / 3), look.pal.COL_HINT_STRIKE, tile, {
        slant: true,
      });
  }
}

/** Each part's number, in every square its label point touches. */
function drawLabels(dr: GameDrawing, g: PartsGeometry, s: number, ts: number): void {
  const x = s % g.w;
  const y = Math.floor(s / g.w);
  for (const p of new Set([partAt(g, TOP, s), partAt(g, BOTTOM, s)])) {
    const xo = g.labels[p].x - 2 * x;
    const yo = g.labels[p].y - 2 * y;
    if (xo < 0 || xo > 2 || yo < 0 || yo > 2) continue;
    const label = labelOf(g, p, ts, origin(ts), labelSize(g, ts));
    dr.drawText(label.origin, label.options, COL_INK, String(p));
  }
}

/** A clash's diamond at `(x, y)`, with an exclamation mark drawn by hand,
 * as upstream draws it to keep it centered. */
function drawError(dr: GameDrawing, ts: number, x: number, y: number): void {
  const r = Math.floor((ts * 2) / 5);
  dr.drawPolygon(
    [
      { x: x - r, y },
      { x, y: y - r },
      { x: x + r, y },
      { x, y: y + r },
    ],
    COL_ERROR,
    COL_INK,
  );
  const xext = Math.floor(ts / 16);
  const yext = Math.floor((ts * 2) / 5) - (xext * 2 + 2);
  dr.drawRect(
    { x: x - xext, y: y - yext, w: xext * 2 + 1, h: yext * 2 + 1 - xext * 3 },
    COL_ERRTEXT,
  );
  dr.drawRect(
    { x: x - xext, y: y + yext - xext * 2 + 1, w: xext * 2 + 1, h: xext * 2 },
    COL_ERRTEXT,
  );
}

/** A live error's diamond, at each of the nine half points of `tile`
 * that `errs` says it reaches. */
function drawErrors(dr: GameDrawing, errs: number, tile: Rect): void {
  const { x: px, y: py, w: ts } = tile;
  for (let yo = 0; yo < 3; yo++)
    for (let xo = 0; xo < 3; xo++)
      if (errs & (1 << (yo * 3 + xo)))
        drawError(
          dr,
          ts,
          Math.floor((px * 2 + ts * xo) / 2),
          Math.floor((py * 2 + ts * yo) / 2),
        );
}

/** The ring round part `p` as the board is shown, its parts `numbered` or
 * not. */
const ringOf = (g: PartsGeometry, p: number, ts: number, numbered: boolean): PartRing =>
  ringRound(g, p, ts, numbered ? labelSize(g, ts) : null);

/**
 * The ring round part `p`: a circle a square across at its label point. A
 * part is no shape a ring can go round, but its label point has the part
 * on every side for half a square (`parts-geometry.ts`), so the circle
 * lies inside it; it may reach half a square further, into its
 * neighbors, and no further than the board. Where the parts' numbers are
 * shown, `numbers` high, it goes round the part's own and keeps off every
 * other near it.
 */
function ringRound(
  g: PartsGeometry,
  p: number,
  ts: number,
  numbers: number | null,
): PartRing {
  const o = origin(ts);
  const { origin: at } = labelOf(g, p, ts, o, numbers ?? 0);
  const box = { x: at.x - ts / 2, y: at.y - ts / 2, w: ts, h: ts };
  const x0 = Math.max(o, box.x - ts / 2);
  const y0 = Math.max(o, box.y - ts / 2);
  const room = {
    x: x0,
    y: y0,
    w: Math.min(o + g.w * ts, box.x + box.w + ts / 2) - x0,
    h: Math.min(o + g.h * ts, box.y + box.h + ts / 2) - y0,
  };
  const enclose: Rect[] = [];
  const avoid: Rect[] = [];
  if (numbers !== null)
    for (let j = 0; j < g.n; j++) {
      const label = labelOf(g, j, ts, o, numbers);
      const ink = textBox(label.origin, label.options, String(j));
      if (j === p) enclose.push(ink);
      else if (overlaps(ink, room)) avoid.push(ink);
    }
  return {
    box,
    clear: { enclose, avoid },
    room,
    thickness: Math.round(1.5 * bandWidth(ts)),
  };
}
