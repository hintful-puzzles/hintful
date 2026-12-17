/**
 * How a board of hubs (`play.hubs`) is drawn: each square with a number a
 * disc with a small dot for every edge that could take a line, the number in
 * the middle, and a thick line out to each hub it is joined to. A hub whose
 * lines are all drawn lifts, one in a group closed off from the rest has a
 * red rim, the hub dragged from and the one aimed at turn green, and a
 * hint's ring goes round the spoke a step asks for, its line inside it, or
 * round the dot it rules out.
 *
 * **The corners are the one subtle thing here.** A diagonal line runs
 * through the point where four squares meet, and each of those squares draws
 * its own half clipped to itself, so a square repainting on its own would
 * erase its neighbor's half. A square's repaint therefore clears a plus
 * shape that leaves its four {@link CORNER}-sized corners alone, and a second
 * pass redraws the box round each grid corner whose diagonal changed. That is
 * also why the keyboard cursor is a blitter and not part of a tile's key: on a
 * diagonal dot it overlaps exactly the corners a square does not clear.
 */

import { gridText } from "../../board/grid-text.ts";
import { BLUE, PURPLE } from "../../color/colors.ts";
import {
  cellSurface,
  GRID_DARK,
  givenSurface,
  HELD,
  INK,
} from "../../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, type StepMarks, stepMarks } from "../../contract/hint-words.ts";
import type { Color, DrawTextOptions, Point, Rect } from "../../contract/types.ts";
import { drawRectCorners, glyphFont } from "../../render/draw.ts";
import { liveErrors } from "../../render/live-errors.ts";
import { OverlaySidecar } from "../../render/overlay-sidecar.ts";
import { type RingClear, textBox } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { type Flash, sweepStep, winSlot } from "../../render/win-wave.ts";
import type { ClueList, GridSpace } from "../../solve/describe-runtime.ts";
import { type FillMistake, rulesOf } from "../answer.ts";
import { type Clues, type FillBoard, spaceOf } from "../board.ts";
import { elementAtPoint } from "../edge-target.ts";
import type { FillTarget, FiringFillHint } from "../hint.ts";
import { ASKED_EDGE } from "../marks.ts";
import { type FillPlay, isLineValue } from "../play.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillRenderModule } from "../render/setup.ts";
import type { FillDrawState, FillFrame, FillRender } from "../render.ts";
import {
  edgeToward,
  HUB_DIRS,
  type Hubs,
  hubsOf,
  SPOKE_HIDDEN,
  SPOKE_LINE,
  SPOKE_OPEN,
  SPOKE_UNUSED,
  spokeOf,
} from "./hubs.ts";
import { hubsUi } from "./ui.ts";

const PREFERRED_TILE_SIZE = 72;

/** Half the width of the box round a grid corner that the diagonal pass
 * owns. */
const CORNER = 8;

/** Below this tile size the corner pass is skipped, since its box would be a
 * large part of a square and eat the dots. */
const MIN_CORNER_TILE_SIZE = 24;

/** How far the outline ring shows past a hub's dots. */
const HINT_RING_WIDTH = 5;

const COL_BORDER = FIRST_GAME_SLOT;
const COL_HOLDING = FIRST_GAME_SLOT + 1;
const COL_LINE = FIRST_GAME_SLOT + 2;
const COL_MARK = FIRST_GAME_SLOT + 3;
const COL_PURPLE_CURSOR = FIRST_GAME_SLOT + 4;
/** The face of a hub that has all its lines: the surface a given sits on,
 * since such a hub is settled. */
const COL_SATISFIED = FIRST_GAME_SLOT + 5;
/** The face of a hub that still has lines to take. */
const COL_HUB = FIRST_GAME_SLOT + 6;

function colors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_BORDER] = GRID_DARK;
  out[COL_HOLDING] = HELD;
  out[COL_LINE] = INK;
  out[COL_MARK] = BLUE;
  // Purple, since a held hub is green and a ruled-out spoke blue.
  out[COL_PURPLE_CURSOR] = PURPLE;
  out[COL_HUB] = cellSurface(background);
  out[COL_SATISFIED] = givenSurface(background);
  return out;
}

/** OR'd into a corner's key where its diagonal is a mistake or breaks a
 * rule. */
const CORNER_WRONG = 8;
/** OR'd into a corner's key where its diagonal is a hint's line. */
const CORNER_HINT = 16;

/** A square's hint bits: a hint line toward `d` is bit `d`, {@link
 * HUB_OUTLINE} outlines the hub, {@link markBit} rings a dot, and {@link
 * cornerBit} says a ring round a neighbor's diagonal reaches into the
 * square's corner. */
const HUB_OUTLINE = 1 << 8;
const markBit = (d: number): number => 1 << (9 + d);
const cornerBit = (right: boolean, below: boolean): number =>
  1 << (17 + (right ? 1 : 0) + (below ? 2 : 0));

/** The ring round a hint's line: where it goes, and the line in it. */
interface SpokeRing {
  readonly box: Rect;
  readonly clear: RingClear;
  readonly room: Rect;
  readonly from: Point;
  readonly to: Point;
}

/** What the board keeps between frames beside the fill draw state. */
interface HubsDraw {
  /** The diagonal through each grid corner, its direction from the square
   * above and left plus {@link CORNER_WRONG} or {@link CORNER_HINT}. */
  readonly corners: TileCache;
  /** Per square, bit `d` a spoke drawn red. */
  readonly wrong: OverlaySidecar;
  readonly hint: OverlaySidecar;
  /** The blitter holding the pixels under the cursor, and where. */
  blitter: unknown;
  saved: Point | null;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The middle of the square at place `v` along one axis. */
const middleOf = (v: number, ts: number): number => v * ts + Math.floor(ts / 2);

/** Where a hub's number is drawn, which the hub and a ring both read. */
function numberText(
  x: number,
  y: number,
  ts: number,
): { origin: Point; options: DrawTextOptions } {
  return {
    origin: { x: middleOf(x, ts), y: middleOf(y, ts) },
    options: glyphFont(Math.floor(ts / 2.5)),
  };
}

/** Unit vector toward direction `d`, for placing the dots. */
function unitOf(d: number): Point {
  const { dx, dy } = HUB_DIRS[d];
  const k = dx !== 0 && dy !== 0 ? Math.SQRT1_2 : 1;
  return { x: dx * k, y: dy * k };
}

/** A hub: its rim, a dot for each spoke it has, and its face. */
function drawHub(
  dr: GameDrawing,
  middle: Point,
  size: { readonly radius: number; readonly thick: number },
  hub: number,
  wrong: number,
  inks: { readonly border: number; readonly fill: number },
): void {
  const { x: tx, y: ty } = middle;
  const { radius, thick } = size;
  const { border, fill } = inks;
  const edge = radius - thick;
  const pr = radius / 4;
  dr.drawCircle({ x: tx, y: ty }, radius, border, border);
  for (let d = 0; d < 8; d++) {
    const spoke = spokeOf(hub, d);
    if (spoke === SPOKE_HIDDEN) continue;
    const unit = unitOf(d);
    const at = { x: tx + edge * unit.x, y: ty + edge * unit.y };
    dr.drawCircle(at, pr + thick, border, border);
    const color =
      spoke === SPOKE_UNUSED ? (wrong & (1 << d) ? COL_ERROR : COL_MARK) : fill;
    dr.drawCircle(at, pr, color, color);
  }
  dr.drawCircle({ x: tx, y: ty }, edge, fill, fill);
}

/** Draw each ring in `rings` that reaches `area`, with its line inside it in
 * the ring's ink. */
function drawRings(
  dr: GameDrawing,
  rings: readonly SpokeRing[],
  area: Rect,
  thick: number,
): void {
  for (const r of rings)
    if (overlaps(r.room, area))
      dr.drawRing(r.box, r.clear, thick, {
        room: r.room,
        inside: (ink) => dr.drawLine(r.from, r.to, ink, thick),
      });
}

/** The lines a hub's packed spokes hold. */
function linesOf(word: number): number {
  let lines = 0;
  for (let d = 0; d < 8; d++) if (spokeOf(word, d) === SPOKE_LINE) lines++;
  return lines;
}

/** The side of the square the keyboard cursor's blitter covers. */
const cursorSide = (cursorRadius: number): number => cursorRadius * 2 + 1;

/** Put back what the cursor last covered. */
function liftCursor(dr: GameDrawing, own: HubsDraw, cursorRadius: number): void {
  if (own.saved === null) return;
  const side = cursorSide(cursorRadius);
  const origin = { x: own.saved.x - cursorRadius, y: own.saved.y - cursorRadius };
  dr.blitterLoad(own.blitter, origin);
  dr.drawUpdate({ ...origin, w: side, h: side });
  own.saved = null;
}

/** Draw the cursor at `at`, keeping what it covers. */
function dropCursor(
  dr: GameDrawing,
  own: HubsDraw,
  cursorRadius: number,
  at: Point,
): void {
  const side = cursorSide(cursorRadius);
  own.blitter ??= dr.blitterNew({ w: side, h: side });
  const origin = { x: at.x - cursorRadius, y: at.y - cursorRadius };
  dr.blitterSave(own.blitter, origin);
  own.saved = at;
  drawRectCorners(dr, at.x, at.y, cursorRadius - 1, COL_PURPLE_CURSOR);
  dr.drawUpdate({ ...origin, w: side, h: side });
}

/** Flag each spoke drawn red: one that crosses another line, and one the
 * check calls a mistake. Both ends of an edge drawn red repaint, so both
 * halves come out red. */
function flagWrong(
  own: HubsDraw,
  sp: GridSpace,
  crossing: Uint8Array,
  mistakes: readonly FillMistake[],
): void {
  own.wrong.clear();
  const flag = (e: number): void => {
    const a = sp.edgeEnds[2 * e];
    const z = sp.edgeEnds[2 * e + 1];
    for (let d = 0; d < 8; d++)
      if (edgeToward(sp, a, d) === e) {
        own.wrong.add(a, 1 << d);
        own.wrong.add(z, 1 << (d ^ 4));
      }
  };
  for (const e of sp.edges) if (crossing[e]) flag(e);
  for (const m of mistakes) if (m.kind === "value") flag(m.cell);
}

/** The numbers a ring in `room` might reach. */
function digitsIn(
  w: number,
  hubs: Hubs,
  sp: GridSpace,
  room: Rect,
  ts: number,
): Rect[] {
  const out: Rect[] = [];
  for (const c of sp.cells) {
    if (hubs.numbers[c] === 0) continue;
    const x = c % w;
    const y = Math.floor(c / w);
    if (!overlaps(room, { x: x * ts, y: y * ts, w: ts, h: ts })) continue;
    const { origin, options } = numberText(x, y, ts);
    out.push(textBox(origin, options, String(hubs.numbers[c])));
  }
  return out;
}

/** A line still to draw is ringed between the two hubs' rims, `a` and `z`,
 * along direction `d`: a pill along an upright or level one, and a circle
 * round the grid corner a diagonal crosses, which reaches into the corner's
 * other squares. */
function spokeRing(
  own: HubsDraw,
  w: number,
  hubs: Hubs,
  sp: GridSpace,
  s: { a: number; z: number; d: number; ts: number; radius: number },
): SpokeRing {
  const { a, z, d, ts, radius } = s;
  const x0 = a % w;
  const y0 = Math.floor(a / w);
  const x1 = z % w;
  const y1 = Math.floor(z / w);
  const from = { x: middleOf(x1, ts), y: middleOf(y1, ts) };
  const to = { x: middleOf(x0, ts), y: middleOf(y0, ts) };
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const { dx, dy } = HUB_DIRS[d];
  if (dx !== 0 && dy !== 0) {
    const half = ts * 0.3;
    const room = {
      x: Math.min(x0, x1) * ts,
      y: Math.min(y0, y1) * ts,
      w: 2 * ts,
      h: 2 * ts,
    };
    const cxr = Math.max(x0, x1);
    const cyr = Math.max(y0, y1);
    for (const [ox, oy] of [
      [x0, y1],
      [x1, y0],
    ])
      own.hint.add(oy * w + ox, cornerBit(cxr > ox, cyr > oy));
    const box = { x: mid.x - half, y: mid.y - half, w: 2 * half, h: 2 * half };
    const avoid = digitsIn(w, hubs, sp, room, ts);
    return { box, clear: { enclose: [], avoid }, room, from, to };
  }
  const along = ts - 2 * radius;
  const across = ts * 0.3;
  const bw = dx !== 0 ? along : across;
  const bh = dx !== 0 ? across : along;
  const box = { x: mid.x - bw / 2, y: mid.y - bh / 2, w: bw, h: bh };
  // Clear of the squares' corners, which the diagonal pass owns.
  const rw = dx !== 0 ? ts : ts - 2 * CORNER;
  const rh = dx !== 0 ? ts - 2 * CORNER : ts;
  const room = { x: mid.x - rw / 2, y: mid.y - rh / 2, w: rw, h: rh };
  return {
    box,
    clear: { enclose: [], avoid: digitsIn(w, hubs, sp, room, ts) },
    room,
    from,
    to,
  };
}

/** What a board of hubs reads to draw, made once. */
interface HubsContext<C extends Clues<C>> {
  readonly module: FillRenderModule<C>;
  readonly play: FillPlay;
  readonly rules: ReturnType<typeof rulesOf>;
  /** The clue kind holding the hubs' numbers. */
  readonly kind: string;
  readonly drawn: WeakMap<FillDrawState, HubsDraw>;
}

/** Where the board breaks a rule: per square whether its number can no
 * longer be met and whether its group is closed off, and per spoke whether
 * it crosses another line. */
interface HubErrors {
  readonly number: Uint8Array;
  readonly rim: Uint8Array;
  readonly crossing: Uint8Array;
}

/** One frame's paint: where it draws, the board's hubs, the sizes, the hint's
 * rings, and what picks a hub's colors. */
interface HubsPaint {
  readonly dr: GameDrawing;
  readonly ds: FillDrawState;
  readonly own: HubsDraw;
  readonly hubs: Hubs;
  readonly w: number;
  readonly h: number;
  readonly ts: number;
  readonly thick: number;
  readonly radius: number;
  readonly rings: readonly SpokeRing[];
  readonly errors: HubErrors;
  readonly win: Flash["win"];
  /** Whether a hub with all its lines shows as satisfied. */
  readonly satisfied: boolean;
  /** The hubs a drag runs between. */
  readonly held: { readonly from: number; readonly to: number } | null;
  /** The square the keyboard cursor is on, where it shows. */
  readonly cursor: Point | null;
}

export function hubsRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
  play: FillPlay,
): FillRender<C> {
  const c: HubsContext<C> = {
    module,
    play,
    rules: rulesOf(module),
    kind: play.hubs?.clue ?? "",
    drawn: new WeakMap(),
  };
  return {
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: () => 0,
    gap: () => 0,
    computeSize: (p, ts) => ({ w: p.w * ts, h: p.h * ts }),
    colors,
    newDrawState: (b, tileSize) => {
      const n = b.w * b.h;
      const wrong = new OverlaySidecar(n);
      const hint = new OverlaySidecar(n);
      const ds = bareDrawState(
        tileSize,
        new TileCache(n, { words: 2, overlays: [wrong, hint] }),
      );
      c.drawn.set(ds, {
        corners: new TileCache(n),
        wrong,
        hint,
        blitter: null,
        saved: null,
      });
      return ds;
    },
    ...NO_MARGINS,
    // A hub's number is done when it has that many lines.
    numbersLeft: (b) => {
      const { numbers, spokes } = hubsOf(module, b);
      return numbers.filter((n, c) => n > 0 && linesOf(spokes[c]) !== n).length;
    },
    keySwatch: () => null,
    redraw: (dr, ds, frame) => redrawHubs(c, dr, ds, frame),
  };
}

function errorsOf<C extends Clues<C>>(c: HubsContext<C>, b: FillBoard<C>): HubErrors {
  const { module, play, rules, kind } = c;
  const sp = spaceOf(module, b);
  const live = liveErrors(rules, b);
  const number = new Uint8Array(sp.cells.length);
  const list = b.dealt[kind as keyof C] as ClueList;
  for (const k of live.clues.get(kind) ?? []) number[list.at[k]] = 1;
  const rim = new Uint8Array(sp.cells.length);
  const crossing = new Uint8Array(sp.edges.length);
  for (const at of [...live.byRule.values()].flat())
    for (const e of at) {
      // A group closed off is named by its lines; a lone hub's ruled-out
      // edges name nothing its number does not already show.
      if (!isLineValue(play, b.values[e])) continue;
      const x = sp.crossing[e];
      if (x >= 0 && isLineValue(play, b.values[x])) crossing[e] = 1;
      else rim[sp.edgeEnds[2 * e]] = rim[sp.edgeEnds[2 * e + 1]] = 1;
    }
  return { number, rim, crossing };
}

function redrawHubs<C extends Clues<C>>(
  c: HubsContext<C>,
  dr: GameDrawing,
  ds: FillDrawState,
  frame: FillFrame<C>,
): void {
  const { state: b, ui, flash, hint, mistakes } = frame;
  const own = c.drawn.get(ds) as HubsDraw;
  const ts = ds.tileSize;
  const { w, h } = b;
  const sp = spaceOf(c.module, b);
  const hubs: Hubs = hubsOf(c.module, b);
  const cursorRadius = Math.floor(ts * 0.2);

  // Lift the cursor before anything else redraws under it.
  liftCursor(dr, own, cursorRadius);

  const shown = ui.cursor.visible && !flash.winning;
  const cx = Math.floor((ui.cursor.x + 1) / 3);
  const cy = Math.floor((ui.cursor.y + 1) / 3);
  const cdx = ui.cursor.x - 3 * cx;
  const cdy = ui.cursor.y - 3 * cy;
  const thick = ts <= 80 ? 2 : 4;
  const radius = ts / 3.5;
  const errors = errorsOf(c, b);

  flagWrong(own, sp, errors.crossing, mistakes ?? []);
  const rings = hintRings(c.play, own, b, stepMarks(hint), {
    hubs,
    sp,
    targets: (hint?.highlights as FiringFillHint | undefined)?.targets ?? [],
    ts,
    radius,
  });
  const p: HubsPaint = {
    dr,
    ds,
    own,
    hubs,
    w,
    h,
    ts,
    thick,
    radius,
    rings,
    errors,
    win: (step) => flash.win(step),
    satisfied: hubsUi.of(ui).satisfied,
    held: hubsUi.of(ui).drag,
    cursor: shown ? { x: cx, y: cy } : null,
  };
  for (const i of sp.cells) {
    const x = i % w;
    const y = Math.floor(i / w);
    const tile = { x: x * ts, y: y * ts, w: ts, h: ts };
    if (hubs.numbers[i] !== 0) drawHubSquare(p, i, x, y, tile);
    else if (ds.tiles.changed(i, 0, 0)) {
      // A square with no hub is blanked once and left alone.
      dr.clip(tile);
      dr.drawRect(tile, COL_BACKGROUND);
      dr.drawUpdate(tile);
      dr.unclip();
    }
  }

  if (ts >= MIN_CORNER_TILE_SIZE) drawCorners(p);

  if (shown)
    dropCursor(dr, own, cursorRadius, {
      x: middleOf(cx, ts) + Math.trunc(cdx * ts * 0.4 * Math.SQRT1_2),
      y: middleOf(cy, ts) + Math.trunc(cdy * ts * 0.4 * Math.SQRT1_2),
    });
}

/** Hub `i`'s fill, border and number's ink, with `lines` drawn from it. */
function hubColors(p: HubsPaint, i: number, x: number, y: number, lines: number) {
  const { hubs, errors, held } = p;
  const tone = p.win(sweepStep(x, y));
  const fill = tone
    ? winSlot(tone)
    : p.satisfied && lines === hubs.numbers[i]
      ? COL_SATISFIED
      : COL_HUB;
  const border =
    held !== null && (i === held.from || i === held.to)
      ? COL_HOLDING
      : errors.rim[i]
        ? COL_ERROR
        : COL_BORDER;
  const ink = errors.number[i]
    ? COL_ERROR
    : p.cursor !== null && p.cursor.x === x && p.cursor.y === y
      ? COL_PURPLE_CURSOR
      : COL_LINE;
  return { fill, border, ink };
}

/** A dot the step rules out is ringed, and keeps its open look: filled,
 * it would read as one already marked. */
function ringRuledDots(
  p: HubsPaint,
  i: number,
  x: number,
  y: number,
  tile: Rect,
  digitBox: Rect,
): void {
  const { dr, hubs, own, ts, radius, thick } = p;
  const hub = hubs.spokes[i];
  const bits = own.hint.packed[i];
  const tx = middleOf(x, ts);
  const ty = middleOf(y, ts);
  const edge = radius - thick;
  const pr = radius / 4;
  for (let d = 0; d < 8; d++) {
    if (!(bits & markBit(d)) || spokeOf(hub, d) !== SPOKE_OPEN) continue;
    const unit = unitOf(d);
    const at = { x: tx + edge * unit.x, y: ty + edge * unit.y };
    const half = pr + 1.5 * thick + 1;
    dr.drawRing(
      { x: at.x - half, y: at.y - half, w: 2 * half, h: 2 * half },
      { enclose: [], avoid: [digitBox] },
      thick,
      { room: tile },
    );
  }
}

/** A repainted square cleared its share of any diagonal running into
 * one of its corners, so that corner is drawn again. */
function forgetCorners(p: HubsPaint, i: number, x: number, y: number): void {
  const { own, w, h } = p;
  const { corners } = own;
  if (x < w - 1 && y < h - 1 && (corners.shown(i) & 7) === 1) corners.forget(i);
  if (x > 0 && y < h - 1 && (corners.shown(i - 1) & 7) === 3) corners.forget(i - 1);
  if (x < w - 1 && y > 0 && (corners.shown(i - w) & 7) === 3) corners.forget(i - w);
  if (x > 0 && y > 0 && (corners.shown(i - w - 1) & 7) === 1) corners.forget(i - w - 1);
}

/** Hub `i`'s square, where it changed: its lines, rings, hub, ruled
 * dots and number. */
function drawHubSquare(
  p: HubsPaint,
  i: number,
  x: number,
  y: number,
  tile: Rect,
): void {
  const { dr, ds, own, hubs, ts, thick, radius, rings } = p;
  const tx = middleOf(x, ts);
  const ty = middleOf(y, ts);
  const hub = hubs.spokes[i];
  const { fill, border, ink } = hubColors(p, i, x, y, linesOf(hub));
  if (!ds.tiles.changed(i, hub, (fill << 10) | (border << 5) | ink)) return;
  const wrong = own.wrong.packed[i];
  dr.clip(tile);
  // Clear a plus shape, leaving the corners for the diagonal pass.
  dr.drawRect(
    { x: x * ts + CORNER, y: y * ts, w: ts - 2 * CORNER, h: ts },
    COL_BACKGROUND,
  );
  dr.drawRect(
    { x: x * ts, y: y * ts + CORNER, w: ts, h: ts - 2 * CORNER },
    COL_BACKGROUND,
  );
  dr.drawUpdate(tile);
  // Both ends of a line draw the identical segment the identical way,
  // or rounding leaves a seam at its middle.
  for (let d = 0; d < 8; d++) {
    if (spokeOf(hub, d) !== SPOKE_LINE) continue;
    const here = { x: tx, y: ty };
    const there = { x: tx + HUB_DIRS[d].dx * ts, y: ty + HUB_DIRS[d].dy * ts };
    const color = wrong & (1 << d) ? COL_ERROR : COL_LINE;
    if (d < 4) dr.drawLine(there, here, color, thick);
    else dr.drawLine(here, there, color, thick);
  }
  drawRings(dr, rings, tile, thick);
  if (own.hint.packed[i] & HUB_OUTLINE) {
    // Past the dots, which stand a quarter of a radius out, and short of
    // the corners, which the square's repaint does not clear.
    const reach = Math.max(
      radius + HINT_RING_WIDTH,
      Math.min(radius * 1.25 + HINT_RING_WIDTH, Math.SQRT2 * (ts / 2 - CORNER)),
    );
    dr.drawCircle({ x: tx, y: ty }, reach, COL_HINT_OUTLINE, COL_HINT_OUTLINE);
  }
  drawHub(dr, { x: tx, y: ty }, { radius, thick }, hub, wrong, { border, fill });
  const digit = numberText(x, y, ts);
  const digitBox = textBox(digit.origin, digit.options, String(hubs.numbers[i]));
  ringRuledDots(p, i, x, y, tile, digitBox);
  dr.drawText(digit.origin, digit.options, ink, String(hubs.numbers[i]));
  forgetCorners(p, i, x, y);
  dr.unclip();
}

/**
 * Flag both ends of each spoke the step decides, ringed as what the step
 * asks of it, and each hub it reasons from; the rings round the lines it
 * asks for that are still to draw.
 */
function hintRings<C>(
  play: FillPlay,
  own: HubsDraw,
  b: FillBoard<C>,
  marks: StepMarks,
  at: {
    hubs: Hubs;
    sp: GridSpace;
    targets: readonly FillTarget[];
    ts: number;
    radius: number;
  },
): SpokeRing[] {
  const { hubs, sp } = at;
  const { targets } = at;
  own.hint.clear();
  const rings: SpokeRing[] = [];
  for (const point of marks.of("ring", ASKED_EDGE)) {
    const e = elementAtPoint(sp, point);
    const want = targets.find((t) => elementAtPoint(sp, t) === e)?.value;
    if (e < 0 || want === undefined) continue;
    const a = sp.edgeEnds[2 * e];
    const z = sp.edgeEnds[2 * e + 1];
    const d = [0, 1, 2, 3, 4, 5, 6, 7].find((k) => edgeToward(sp, a, k) === e) ?? 0;
    const lines = isLineValue(play, want);
    own.hint.add(a, lines ? 1 << d : markBit(d));
    own.hint.add(z, lines ? 1 << (d ^ 4) : markBit(d ^ 4));
    if (!lines || b.values[e] !== 0) continue;
    rings.push(
      spokeRing(own, b.w, hubs, sp, { a, z, d, ts: at.ts, radius: at.radius }),
    );
  }
  for (const c of marks.of("outline", CELL)) own.hint.add(c.y * b.w + c.x, HUB_OUTLINE);
  return rings;
}

/** Redraw the box round each grid corner whose diagonal changed, which
 * keeps a diagonal continuous where four squares meet. */
function drawCorners(p: HubsPaint): void {
  const { dr, own, hubs, w, h, ts, thick, rings } = p;
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const { down, hinted, wrong, key } = cornerOf(own, hubs, i);
      if (!own.corners.changed(i, key)) continue;

      const box = {
        x: (x + 1) * ts - CORNER,
        y: (y + 1) * ts - CORNER,
        w: 2 * CORNER,
        h: 2 * CORNER,
      };
      dr.clip(box);
      dr.drawRect(box, COL_BACKGROUND);
      dr.drawUpdate(box);
      const tx = middleOf(x, ts);
      const ty = middleOf(y, ts);
      const color = wrong ? COL_ERROR : COL_LINE;
      if (hinted !== 0) drawRings(dr, rings, box, thick);
      else if (down === 1)
        dr.drawLine({ x: tx, y: ty }, { x: tx + ts, y: ty + ts }, color, thick);
      else if (down === 3)
        dr.drawLine({ x: tx, y: ty + ts }, { x: tx + ts, y: ty }, color, thick);
      dr.unclip();
    }
}

/** The diagonal through the grid corner below and right of square `i`:
 * down and right from the square (1), or down and left from the square
 * beside it (3), or 0 where none is drawn; the direction a hint asks for one
 * where none is; whether the drawn one is wrong; and the corner's key. */
function cornerOf(
  own: HubsDraw,
  hubs: Hubs,
  i: number,
): { down: number; hinted: number; wrong: boolean; key: number } {
  const down =
    spokeOf(hubs.spokes[i], 1) === SPOKE_LINE
      ? 1
      : spokeOf(hubs.spokes[i + 1], 3) === SPOKE_LINE
        ? 3
        : 0;
  if (down !== 0) {
    const wrong = (own.wrong.packed[down === 1 ? i : i + 1] & (1 << down)) !== 0;
    return { down, hinted: 0, wrong, key: down | (wrong ? CORNER_WRONG : 0) };
  }
  const hinted =
    own.hint.packed[i] & (1 << 1) ? 1 : own.hint.packed[i + 1] & (1 << 3) ? 3 : 0;
  return { down, hinted, wrong: false, key: hinted !== 0 ? hinted | CORNER_HINT : 0 };
}

/** The board as text: the numbers, with `-`, `|`, `\` and `/` for the drawn
 * lines. */
export function hubsText<C>(module: FillRenderModule<C>, b: FillBoard<C>): string {
  const hubs = hubsOf(module, b);
  const { w, h } = b;
  const line = (x: number, y: number, d: number): boolean =>
    spokeOf(hubs.spokes[y * w + x], d) === SPOKE_LINE;
  return gridText(w, h, (x, y) => String(hubs.numbers[y * w + x] || " "), {
    across: (x, y) => (line(x, y, 0) ? "-" : " "),
    between: {
      down: (x, y) => (line(x, y, 2) ? "|" : " "),
      middle: (x, y) => (line(x, y, 1) ? "\\" : line(x + 1, y, 3) ? "/" : " "),
    },
  });
}
