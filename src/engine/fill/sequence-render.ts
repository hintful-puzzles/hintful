/**
 * How a board numbered along one path (`play.sequence`) is drawn (upstream's
 * unreleased ascent.c): each square its number, the lifted surface of a given
 * under one the puzzle fixed, and an arrow from each number to the next where
 * the next is beside it. Where the next is placed apart both are struck, and
 * a number placed twice is red.
 *
 * The squares are square, or hexagons where the deal's outline is sheared or
 * hexagonal (`deal.outline`). A square off the board is not drawn, a wall is
 * dark, and where the deal moves numbers out to the rim (`deal.move`) each is
 * drawn as an arrow pointing along its line.
 *
 * A square whose path may step corner to corner has its corners cut, so the
 * step has somewhere to cross.
 */

import { mkhighlight } from "../color/color-mkhighlight.ts";
import { YELLOW_WASH } from "../color/colors.ts";
import {
  cellSurface,
  GRID_DARK,
  givenSurface,
  INK,
  playerEntryColor,
  surfaceGrid,
} from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import { SQUARE, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect, Size } from "../contract/types.ts";
import { drawRectCorners, glyphFont, strokeScaledPolygon } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { liveErrors } from "../render/live-errors.ts";
import { drawPathArrow, drawPathStart } from "../render/path-arrow.ts";
import { textBox } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { WIN_NONE, winSlot } from "../render/win-wave.ts";
import {
  type OutlineOn,
  offOutline,
  outlineOn,
  outlineStore,
} from "../solve/describe-runtime/outline.ts";
import { hexShift } from "../solve/describe-runtime.ts";
import { rulesOf } from "./answer.ts";
import { type Clues, type FillBoard, listOf, spaceOf } from "./board.ts";
import { bareDrawState, NO_MARGINS } from "./render/bare.ts";
import type { FillRenderModule } from "./render/setup.ts";
import type { FillDrawState, FillFrame, FillRender } from "./render.ts";

const PREFERRED_TILE_SIZE = 48;

// --- color indices -----------------------------------------------------

/** The surface of a square the player fills. */
const SEQUENCE_CELL = FIRST_GAME_SLOT;
/** The lifted surface under a number the puzzle fixed. */
export const SEQUENCE_GIVEN = FIRST_GAME_SLOT + 1;
/** The line between two squares. */
const COL_GRID = FIRST_GAME_SLOT + 2;
/** Ink: a wall, and a number the puzzle fixed. */
export const SEQUENCE_INK = FIRST_GAME_SLOT + 3;
/** The number the player placed. */
export const SEQUENCE_ENTRY = FIRST_GAME_SLOT + 4;
/** The path the board draws between consecutive numbers: the strong gray,
 * which carries across a plain square and a lifted one in both schemes. */
export const SEQUENCE_PATH = FIRST_GAME_SLOT + 5;
export const SEQUENCE_ARROW = FIRST_GAME_SLOT + 6;
/** An arrow's number once it is on the board. */
export const SEQUENCE_DONE = FIRST_GAME_SLOT + 7;
/** The disc in the ring round the first number. */
const COL_START = FIRST_GAME_SLOT + 8;

function colors(defaultBackground: Color): Color[] {
  const { background, highlight, lowlight } = mkhighlight(defaultBackground);
  const out = rolePalette(background);
  out[SEQUENCE_CELL] = cellSurface(background);
  out[SEQUENCE_GIVEN] = givenSurface(background);
  out[COL_GRID] = surfaceGrid(background);
  out[SEQUENCE_INK] = INK;
  out[SEQUENCE_ENTRY] = playerEntryColor(background);
  out[SEQUENCE_PATH] = GRID_DARK;
  out[SEQUENCE_ARROW] = YELLOW_WASH;
  out[SEQUENCE_DONE] = lowlight;
  out[COL_START] = highlight;
  return out;
}

// --- geometry ----------------------------------------------------------

const hexRadius = (ts: number): number => ts / Math.sqrt(3);
const hexPitch = (ts: number): number => (ts * Math.sqrt(3)) / 2;

/** Where the squares of one board's store lie. */
export interface SequenceLayout {
  readonly hex: boolean;
  readonly size: Size;
  center(c: number): Point;
  /** The square under `p`, of those `drawn` keeps, `null` off them all. */
  cellAt(p: Point, drawn: (c: number) => boolean): number | null;
}

/** The layout at tile size `ts` of a store `w` by `h`, its outline `on`
 * (`null`: the whole rectangle) and `off` the squares off it. */
function layoutOf(
  on: OutlineOn | null,
  off: ReadonlySet<number>,
  w: number,
  h: number,
  ts: number,
): SequenceLayout {
  const hex = on !== null && on.shape !== "square";
  // A rim's arrows sit off the outline, so a rimmed board is its whole store.
  const extent = [...Array(w * h).keys()].filter((c) => on?.rim || !off.has(c));
  const column = (c: number): number =>
    (c % w) * ts + (hex ? hexShift(Math.floor(c / w), h, ts) : 0);
  const left = Math.min(...extent.map(column));
  const right = Math.max(...extent.map(column)) + ts;
  const center = (c: number): Point => ({
    x: column(c) - left + ts / 2,
    y: hex
      ? hexRadius(ts) + Math.floor(c / w) * hexPitch(ts)
      : Math.floor(c / w) * ts + ts / 2,
  });
  const height = hex ? Math.ceil(2 * hexRadius(ts) + (h - 1) * hexPitch(ts)) : h * ts;
  return {
    hex,
    size: { w: right - left + 1, h: height + 1 },
    center,
    cellAt(p, drawn) {
      // The nearest middle: a hexagon is the points nearer its own than any
      // other's, and so is a square.
      let best: number | null = null;
      let least = Number.POSITIVE_INFINITY;
      for (let c = 0; c < w * h; c++) {
        if (!drawn(c)) continue;
        const m = center(c);
        const d = hex
          ? Math.hypot(p.x - m.x, p.y - m.y)
          : Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y));
        if (d < least) [best, least] = [c, d];
      }
      return least <= (hex ? hexRadius(ts) : ts / 2) ? best : null;
    },
  };
}

/** The six corners of a pointy-top hexagon round `c`. */
function hexCorners(c: Point, ts: number): Point[] {
  const r = hexRadius(ts);
  const half = ts / 2;
  return [
    { x: c.x, y: c.y - r },
    { x: c.x + half, y: c.y - r / 2 },
    { x: c.x + half, y: c.y + r / 2 },
    { x: c.x, y: c.y + r },
    { x: c.x - half, y: c.y + r / 2 },
    { x: c.x - half, y: c.y - r / 2 },
  ];
}

/** Rects inside a pointy-top hexagon that between them cover most of it, so a
 * hatch drawn on them reaches no neighbor. */
function hexHatchRects(c: Point, ts: number): Rect[] {
  const r = hexRadius(ts);
  const steps = 4;
  const h = r / 2 / steps;
  const out: Rect[] = [{ x: c.x - ts / 2 + 1, y: c.y - r / 2, w: ts - 2, h: r }];
  for (let j = 0; j < steps; j++) {
    const w = ts * (1 - ((j + 1) * h) / (r / 2)) - 2;
    if (w <= 0) continue;
    out.push({ x: c.x - w / 2, y: c.y - r / 2 - (j + 1) * h, w, h });
    out.push({ x: c.x - w / 2, y: c.y + r / 2 + j * h, w, h });
  }
  return out;
}

/** The corners of the square of side `ts` with top left `p`, clockwise. */
function squareCorners(p: Point, ts: number): Point[] {
  return [
    p,
    { x: p.x + ts, y: p.y },
    { x: p.x + ts, y: p.y + ts },
    { x: p.x, y: p.y + ts },
  ];
}

/** How much of each corner a square loses where the path may step through
 * it. */
const cornerCut = (ts: number): number => Math.max(2, Math.round(ts * 0.13));

/** A square with `cut` off each corner, clockwise. */
function cutSquare(p: Point, ts: number, cut: number): Point[] {
  if (cut === 0) return squareCorners(p, ts);
  const { x, y } = p;
  const far = ts - cut;
  return [
    { x: x + cut, y },
    { x: x + far, y },
    { x: x + ts, y: y + cut },
    { x: x + ts, y: y + far },
    { x: x + far, y: y + ts },
    { x: x + cut, y: y + ts },
    { x, y: y + far },
    { x, y: y + cut },
  ];
}

/** The triangles {@link cutSquare} takes off. */
function cutCorners(p: Point, ts: number, cut: number): Point[][] {
  return squareCorners(p, ts).map((corner, k) => {
    const sx = k === 0 || k === 3 ? 1 : -1;
    const sy = k < 2 ? 1 : -1;
    return [
      corner,
      { x: corner.x + sx * cut, y: corner.y },
      { x: corner.x, y: corner.y + sy * cut },
    ];
  });
}

const STRAIGHT_ARROW = [0.45, 0, 0.35, 0.45, -0.45, 0.45, -0.45, -0.45, 0.35, -0.45];
const CORNER_ARROW = [-0.45, 0.3, -0.45, -0.45, 0.3, -0.45, 0.45, 0.45];

/** The arrow on rim square `c` of a store `w` by `h`, pointing into the
 * board: along its row, its column or, from a corner, its diagonal. */
function rimArrow(c: number, w: number, h: number, at: Point, ts: number): Point[] {
  const col = c % w;
  const row = Math.floor(c / w);
  const hdir = col ? -1 : 1;
  const vdir = row ? -1 : 1;
  const sideways = row > 0 && row < h - 1;
  const upright = col > 0 && col < w - 1;
  const shape = sideways || upright ? STRAIGHT_ARROW : CORNER_ARROW;
  const out: Point[] = [];
  for (let k = 0; k < shape.length; k += 2) {
    const [u, v] = [shape[k], shape[k + 1]];
    const [dx, dy] = sideways
      ? [u * hdir, v]
      : upright
        ? [v, u * vdir]
        : [u * hdir, v * vdir];
    out.push({ x: at.x + dx * ts + 1, y: at.y + dy * ts + 1 });
  }
  return out;
}

/** The radius of the disc a number on the path sits on: what it leaves to the
 * next number's disc is the engine's whole arrow (`drawPathArrow`). */
const numberDisc = (ts: number): number => Math.round(ts * 0.3);

/** How far out from a square's middle its hint marks sit, and the room a ring
 * has in a hexagon, as shares of the tile. */
const HINT_MARK_SCALE = 0.84;
const HEX_RING_ROOM = 0.9;

const centeredSquare = (c: Point, size: number): Rect => ({
  x: c.x - size / 2,
  y: c.y - size / 2,
  w: size,
  h: size,
});

// --- the board's facts --------------------------------------------------

/** What a board numbered along one path is drawn from, beside its values. */
interface Sequence {
  readonly layout: SequenceLayout;
  readonly walls: ReadonlySet<number>;
  /** The rim's arrows, each square to its clue's index. */
  readonly arrows: ReadonlyMap<number, number>;
  /** The squares drawn: those of the outline, and the arrows. */
  readonly drawn: (c: number) => boolean;
  /** The last number of the path. */
  readonly last: number;
  /** The squares the path may go to from each. */
  readonly steps: readonly (readonly number[])[];
  /** Whether some step goes corner to corner of square tiles. */
  readonly diagonal: boolean;
}

// --- the frame ----------------------------------------------------------

/** A link of the path, from a number's square to the next's. */
interface Link {
  readonly from: number;
  readonly to: number;
}

const HINT_RING = 1;
const HINT_OUTLINE = 2;
const HINT_HATCH = 4;

interface SequenceDrawState extends FillDrawState {
  readonly sequence: Sequence;
  /** Each square as last drawn. */
  readonly drawnKeys: string[];
}

export interface SequenceRender<C> extends FillRender<C> {
  /** The layout of board `b` at tile size `ts`. */
  layout(b: FillBoard<C>, ts: number): SequenceLayout;
}

export function sequenceRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
): SequenceRender<C> {
  const rules = rulesOf(module);
  const deal = module.deal;
  const arrowKind = deal?.move?.to as keyof C | undefined;

  const outlineFor = (
    sizes: Readonly<Record<string, number>>,
    variations: readonly string[],
  ): OutlineOn | null =>
    deal?.outline === undefined ? null : outlineOn(deal.outline, sizes, variations);
  const offFor = (on: OutlineOn | null, w: number, h: number): Set<number> =>
    new Set(on === null ? [] : offOutline(on, w, h));

  const facts = (b: FillBoard<C>, ts: number): Sequence => {
    const sp = spaceOf(module, b);
    const on = outlineFor(b.dealt as unknown as Record<string, number>, b.variations);
    const off = offFor(on, b.w, b.h);
    const wallKind = deal?.outline?.off as keyof C | undefined;
    // A description with no outline states its walls in the number kind's
    // complement alone, so every square is drawn.
    const walls = new Set(wallKind === undefined ? [] : listOf(b.dealt, wallKind).at);
    const arrowList = arrowKind === undefined ? undefined : listOf(b.dealt, arrowKind);
    const arrows = new Map(Array.from(arrowList?.at ?? [], (c, k) => [c, k]));
    if (module.tourSteps === undefined)
      throw new Error("play sequence: the deal samples no tour");
    const steps = module.tourSteps(sp, b.dealt);
    const layout = layoutOf(on, off, b.w, b.h, ts);
    return {
      layout,
      walls,
      arrows,
      drawn: (c) => !off.has(c) || arrows.has(c),
      last: sp.cells.filter((c) => !walls.has(c) && !arrows.has(c) && !off.has(c))
        .length,
      steps,
      diagonal:
        !layout.hex &&
        steps.some((to, c) =>
          to.some(
            (p) => p % b.w !== c % b.w && Math.floor(p / b.w) !== Math.floor(c / b.w),
          ),
        ),
    };
  };

  const redraw = (dr: GameDrawing, base: FillDrawState, frame: FillFrame<C>): void => {
    const ds = base as SequenceDrawState;
    const { state: board, ui, flash, hint, mistakes } = frame;
    const { layout, walls, arrows, drawn, last, steps, diagonal } = ds.sequence;
    const { hex } = layout;
    const { w, h, values } = board;
    const ts = ds.tileSize;
    const cut = diagonal ? cornerCut(ts) : 0;

    // Where each number is: its square, or -1 where it is on two.
    const at = new Map<number, number>();
    values.forEach((v, c) => {
      if (v === 0 || v > last || walls.has(c) || !drawn(c)) return;
      at.set(v, at.has(v) ? -1 : c);
    });
    const single = (v: number): number | null => {
      const c = at.get(v);
      return c === undefined || c < 0 ? null : c;
    };

    // Each square's part of the path: the links that reach into it, its own
    // and those crossing one of its corners.
    const through: Link[][] = Array.from({ length: w * h }, () => []);
    const apart = new Set<number>();
    for (let n = 1; n < last; n++) {
      const from = single(n);
      const to = single(n + 1);
      if (from === null || to === null) continue;
      if (!steps[from].includes(to)) {
        apart.add(from).add(to);
        continue;
      }
      const link = { from, to };
      through[from].push(link);
      through[to].push(link);
      const [x1, y1, x2, y2] = [
        from % w,
        Math.floor(from / w),
        to % w,
        Math.floor(to / w),
      ];
      if (!hex && x1 !== x2 && y1 !== y2) {
        through[y1 * w + x2].push(link);
        through[y2 * w + x1].push(link);
      }
    }

    const marks = stepMarks(hint);
    const hinted = new Uint8Array(w * h);
    for (const c of marks.of("ring", SQUARE)) hinted[c] |= HINT_RING;
    for (const c of marks.of("outline", SQUARE)) hinted[c] |= HINT_OUTLINE;
    for (const c of marks.of("stripes", SQUARE)) hinted[c] |= HINT_HATCH;

    const wrong = new Set(mistakes?.map((m) => m.cell));
    const offLine = new Set(
      arrowKind === undefined
        ? []
        : [...(liveErrors(rules, board).clues.get(arrowKind as string) ?? [])],
    );
    const cursor =
      ui.cursor.visible && ui.cursorFromKeyboard ? ui.cursor.y * w + ui.cursor.x : -1;

    const middle = (c: number): Point => {
      const m = layout.center(c);
      return { x: Math.round(m.x), y: Math.round(m.y) };
    };
    const thickness = Math.max(2, Math.round(ts / 7));

    /** What crosses the corner of square `c` toward (`sx`, `sy`), so that
     * each of the four squares round a corner leaves its pixel the same. */
    const cornerInk = (c: number, sx: number, sy: number): number => {
      const x = (c % w) + sx;
      const y = Math.floor(c / w) + sy;
      if (x < 0 || x >= w || y < 0 || y >= h) return COL_BACKGROUND;
      const across = y * w + x;
      const corners = [
        [c, across],
        [c + sx, c + sy * w],
      ];
      return corners.some(([p, q]) =>
        through[p].some(
          (l) => (l.from === p && l.to === q) || (l.from === q && l.to === p),
        ),
      )
        ? SEQUENCE_PATH
        : COL_BACKGROUND;
    };

    const paint = (c: number, color: number, v: number): void => {
      const center = middle(c);
      const corner = {
        x: Math.round(center.x - ts / 2),
        y: Math.round(center.y - ts / 2),
      };
      const arrow = arrows.get(c);
      const number = { origin: center, options: glyphFont(Math.trunc(ts / 2)) };

      const clip = hex
        ? {
            x: center.x - Math.ceil(ts / 2) - 1,
            y: center.y - Math.ceil(hexRadius(ts)) - 1,
            w: ts + 2,
            h: Math.ceil(2 * hexRadius(ts)) + 2,
          }
        : { x: corner.x, y: corner.y, w: ts + 1, h: ts + 1 };
      dr.clip(clip);
      dr.drawUpdate(clip);
      if (hex) dr.drawPolygon(hexCorners(center, ts), color, color);
      else
        dr.drawRect({ x: corner.x + 1, y: corner.y + 1, w: ts - 1, h: ts - 1 }, color);

      if (hinted[c] & HINT_HATCH)
        for (const rect of hex
          ? hexHatchRects(center, ts)
          : [{ x: corner.x + 1, y: corner.y + 1, w: ts - 1, h: ts - 1 }])
          dr.drawHatch(rect, hatchPeriod(ts));

      if (arrow === undefined && cut > 0)
        for (const tri of cutCorners(corner, ts, cut))
          dr.drawPolygon(tri, COL_BACKGROUND, COL_BACKGROUND);

      // The ring round a square a step fills, under the number so that it
      // never covers one.
      if (hinted[c] & HINT_RING)
        dr.drawRing(
          centeredSquare(center, ts * HINT_MARK_SCALE),
          {
            enclose: v > 0 ? [textBox(number.origin, number.options, String(v))] : [],
            avoid: [],
          },
          Math.max(2, Math.round(ts / 14)),
          {
            centered: true,
            room: centeredSquare(center, hex ? ts * HEX_RING_ROOM : ts - 2),
          },
        );

      if (arrow === undefined)
        dr.drawPolygon(
          hex ? hexCorners(center, ts) : cutSquare(corner, ts, cut),
          -1,
          COL_GRID,
        );
      // A corner's own pixel is in four squares' clips, so each leaves it
      // what the board says, not whichever was painted last.
      if (cut > 0)
        squareCorners(corner, ts).forEach((p, k) => {
          const sx = k === 1 || k === 2 ? 1 : -1;
          const sy = k >= 2 ? 1 : -1;
          dr.drawRect({ x: p.x, y: p.y, w: 1, h: 1 }, cornerInk(c, sx, sy));
        });

      // Over the grid line, which would cut an arrow in two.
      for (const { from, to } of through[c])
        drawPathArrow(dr, ts, middle(from), middle(to), SEQUENCE_PATH, numberDisc(ts));

      const onPath = through[c].some((l) => l.from === c || l.to === c);
      if (arrow !== undefined) {
        const held = listOf(board.dealt, arrowKind as keyof C).v[arrow];
        dr.drawPolygon(rimArrow(c, w, h, center, ts), SEQUENCE_ARROW, SEQUENCE_INK);
        dr.drawText(
          number.origin,
          number.options,
          offLine.has(arrow)
            ? COL_ERROR
            : single(held) !== null
              ? SEQUENCE_DONE
              : SEQUENCE_INK,
          String(held),
        );
      } else if (v > 0) {
        if (v === 1 && at.get(v) === c)
          drawPathStart(dr, ts, center, numberDisc(ts), SEQUENCE_PATH, COL_START);
        else if (onPath) dr.drawCircle(center, numberDisc(ts), color, color);
        dr.drawText(
          number.origin,
          number.options,
          board.fixed[c] ? SEQUENCE_INK : at.get(v) === -1 ? COL_ERROR : SEQUENCE_ENTRY,
          String(v),
        );
        if (apart.has(c)) {
          const m = ts / 10;
          dr.drawLine(
            { x: corner.x + m, y: corner.y + m },
            { x: corner.x + ts - m, y: corner.y + ts - m },
            COL_ERROR,
            Math.min(2, thickness),
          );
        }
      }

      if (wrong.has(c)) {
        const m = Math.trunc(ts * 0.12);
        dr.drawPolygon(
          squareCorners({ x: corner.x + m, y: corner.y + m }, ts - 2 * m),
          -1,
          COL_ERROR,
        );
      }
      if (hinted[c] & HINT_OUTLINE && !(hinted[c] & HINT_RING))
        strokeScaledPolygon(
          dr,
          hex
            ? hexCorners(center, ts)
            : cutSquare(corner, ts, arrow === undefined ? cut : 0),
          center,
          HINT_MARK_SCALE,
          COL_HINT_OUTLINE,
          Math.max(2, Math.round(ts / 20)),
        );
      if (cursor === c)
        drawRectCorners(dr, center.x, center.y, Math.trunc(ts * 0.4) - 1, COL_CURSOR);
      dr.unclip();
    };

    for (let c = 0; c < w * h; c++) {
      if (!drawn(c)) continue;
      const wall = walls.has(c) && !arrows.has(c);
      const v = wall || arrows.has(c) ? 0 : values[c];
      // The win flash runs the path: a square's position is its number.
      const tone = v > 0 ? flash.win(v) : WIN_NONE;
      const color = arrows.has(c)
        ? COL_BACKGROUND
        : wall
          ? SEQUENCE_INK
          : tone !== WIN_NONE
            ? winSlot(tone)
            : board.fixed[c]
              ? SEQUENCE_GIVEN
              : SEQUENCE_CELL;
      const arrow = arrows.get(c);
      const key = [
        color,
        v,
        hinted[c],
        cursor === c,
        wrong.has(c),
        apart.has(c),
        at.get(v),
        arrow === undefined
          ? ""
          : [
              offLine.has(arrow),
              single(listOf(board.dealt, arrowKind as keyof C).v[arrow]) !== null,
            ],
        through[c].map((l) => `${l.from}>${l.to}`),
        cut > 0
          ? [-1, 1].flatMap((sx) => [cornerInk(c, sx, -1), cornerInk(c, sx, 1)])
          : "",
      ].join("|");
      if (ds.drawnKeys[c] === key) continue;
      ds.drawnKeys[c] = key;
      paint(c, color, v);
    }
  };

  return {
    ...NO_MARGINS,
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: () => 0,
    gap: () => 0,
    computeSize(p, ts) {
      const on = outlineFor(p.sizes ?? {}, p.variations ?? []);
      const store = on === null ? p : outlineStore(on, p.w, p.h);
      const off = offFor(on, store.w, store.h);
      return layoutOf(on, off, store.w, store.h, ts).size;
    },
    colors,
    layout: (b, ts) => facts(b, ts).layout,
    newDrawState: (board, tileSize) => {
      const ds: SequenceDrawState = {
        ...bareDrawState(tileSize, new TileCache(0)),
        sequence: facts(board, tileSize),
        drawnKeys: [],
      };
      return ds;
    },
    keySwatch: () => null,
    redraw,
  };
}
