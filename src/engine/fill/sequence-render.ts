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
 *
 * Over the board goes what the input holds (`sequence-input.ts`): the square
 * held, the ends of the gaps round it, the numbers offered and half typed,
 * the lines the player drew, and at the open end of one the two numbers it
 * can take.
 */

import { mkhighlight } from "../color/color-mkhighlight.ts";
import { YELLOW_WASH } from "../color/colors.ts";
import {
  cellSurface,
  GOAL_WASH,
  GRID_DARK,
  givenSurface,
  highlightWash,
  INK,
  pencilColor,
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
import type { Color, DrawTextOptions, Point, Rect, Size } from "../contract/types.ts";
import { drawRectCorners, glyphFont, strokeScaledPolygon } from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { liveErrors } from "../render/live-errors.ts";
import { drawPathArrow, drawPathStart } from "../render/path-arrow.ts";
import { ringContentBox, textBox } from "../render/ring.ts";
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
import type { Clues, FillBoard } from "./board.ts";
import { bareDrawState, NO_MARGINS } from "./render/bare.ts";
import type { FillRenderModule } from "./render/setup.ts";
import type { FillDrawState, FillFrame, FillRender } from "./render.ts";
import {
  lineEnds,
  lineOffers,
  numberAt,
  PAST_END,
  positionsOf,
  type SequenceFacts,
  sequenceFacts,
} from "./sequence.ts";
import {
  HINT_HATCH,
  HINT_OUTLINE,
  HINT_RING,
  sequenceHintMarks,
} from "./sequence-hint-marks.ts";
import { sequenceUiOf, shownOn, targetSquares } from "./sequence-selection.ts";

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
/** The square held: a fill under its number, so the wash. */
export const SEQUENCE_HELD = FIRST_GAME_SLOT + 9;
/** A square the number held leads to, and the lane a number is dragged
 * along. */
export const SEQUENCE_TARGET = FIRST_GAME_SLOT + 10;
/** A number offered and not placed. */
export const SEQUENCE_OFFERED = FIRST_GAME_SLOT + 11;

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
  out[SEQUENCE_HELD] = highlightWash(background);
  out[SEQUENCE_TARGET] = GOAL_WASH;
  out[SEQUENCE_OFFERED] = pencilColor(background);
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
  readonly facts: SequenceFacts;
  readonly layout: SequenceLayout;
  /** Whether some step goes corner to corner of square tiles. */
  readonly diagonal: boolean;
}

// --- the corners of a path end ------------------------------------------

/** The box a hint's ring on the square centered at `center` goes round, the
 * room it may grow into, and its thickness. */
function ringFrame(center: Point, ts: number, hex: boolean) {
  return {
    box: centeredSquare(center, ts * HINT_MARK_SCALE),
    room: centeredSquare(center, hex ? ts * HEX_RING_ROOM : ts - 2),
    thickness: Math.max(2, Math.round(ts / 14)),
  };
}

/** The two numbers a line's open end can take, in the corners of the box a
 * ring on its square goes round: what comes before it up-left, and after it
 * down-right. */
function offerTexts(
  center: Point,
  ts: number,
  hex: boolean,
  offer: { readonly prev: number; readonly next: number } | null,
): { origin: Point; options: DrawTextOptions; text: string }[] {
  if (offer === null) return [];
  const { box, room, thickness } = ringFrame(center, ts, hex);
  const area = ringContentBox(box, thickness, room);
  // A third of the tile, or as large as the longer number fits across the
  // area with the two of them one above the other.
  const unit = textBox(
    { x: 0, y: 0 },
    glyphFont(1),
    String(Math.max(offer.prev, offer.next)),
  );
  const options = glyphFont(
    Math.floor(Math.min(ts / 3, area.w / unit.w, area.h / (2 * unit.h))),
  );
  const at = (n: number, end: 0 | 1) => {
    const text = String(n);
    const ink = textBox({ x: 0, y: 0 }, options, text);
    // Where the origin goes for the ink's corner to sit on the area's.
    return {
      origin: {
        x: area.x + end * area.w - ink.x - end * ink.w,
        y: area.y + end * area.h - ink.y - end * ink.h,
      },
      options,
      text,
    };
  };
  return [
    ...(offer.prev === PAST_END ? [] : [at(offer.prev, 0)]),
    ...(offer.next === PAST_END ? [] : [at(offer.next, 1)]),
  ];
}

// --- the frame ----------------------------------------------------------

/** A link between two squares: the path's, from a number's square to the
 * next's, or a line the player drew, which runs neither way. */
interface Link {
  readonly from: number;
  readonly to: number;
  readonly drawn?: true;
}

/** What a wall or an arrow shows of a number: none. */
const NOTHING = { n: 0, offered: false, mark: null } as const;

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
    const f = sequenceFacts(module, b);
    const on = outlineFor(b.dealt as unknown as Record<string, number>, b.variations);
    const layout = layoutOf(on, f.off, b.w, b.h, ts);
    return {
      facts: f,
      layout,
      diagonal:
        !layout.hex &&
        f.steps.some((to, c) =>
          to.some(
            (p) => p % b.w !== c % b.w && Math.floor(p / b.w) !== Math.floor(c / b.w),
          ),
        ),
    };
  };

  const redraw = (dr: GameDrawing, base: FillDrawState, frame: FillFrame<C>): void => {
    const ds = base as SequenceDrawState;
    const { state: board, ui, flash, hint, mistakes } = frame;
    const { layout, diagonal } = ds.sequence;
    const { walls, arrows, drawn, last, steps } = ds.sequence.facts;
    const { hex } = layout;
    const { w, h, values } = board;
    const ts = ds.tileSize;
    const cut = diagonal ? cornerCut(ts) : 0;

    const f = ds.sequence.facts;
    const at = positionsOf(values, f);
    const single = (v: number): number | null => (at[v] >= 0 ? at[v] : null);
    const joins = board.joins ?? new Set<number>();
    const offers = lineOffers(values, joins, f);
    const input = sequenceUiOf(ui);
    const shown = shownOn(module, board, ui);
    const targets = targetSquares(module, board, ui);

    // Each square's part of the path: the links that reach into it, its own
    // and those crossing one of its corners.
    const through: Link[][] = Array.from({ length: w * h }, () => []);
    const apart = new Set<number>();
    const carry = (link: Link): void => {
      const { from, to } = link;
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
    };
    for (const key of joins) {
      const [from, to] = lineEnds(w * h, key);
      carry({ from, to, drawn: true });
    }
    for (let n = 1; n < last; n++) {
      const from = single(n);
      const to = single(n + 1);
      if (from === null || to === null) continue;
      if (steps[from].includes(to)) carry({ from, to });
      else apart.add(from).add(to);
    }
    // A number half typed shows the arrows it would make, before it is placed.
    const typed = input.typingNumber;
    if (input.typingCell >= 0 && typed >= 1 && typed <= last && at[typed] === -1)
      for (const n of [typed - 1, typed + 1]) {
        const c = n >= 1 && n <= last ? single(n) : null;
        if (c === null || !steps[input.typingCell].includes(c)) continue;
        carry(
          n < typed
            ? { from: c, to: input.typingCell }
            : { from: input.typingCell, to: c },
        );
      }

    const { hinted, routed } = sequenceHintMarks(values, w * h, hint);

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
      const crossing = corners.flatMap(([p, q]) =>
        through[p].filter(
          (l) => (l.from === p && l.to === q) || (l.from === q && l.to === p),
        ),
      );
      if (crossing.length === 0) return COL_BACKGROUND;
      return crossing.some((l) => l.drawn) ? SEQUENCE_ENTRY : SEQUENCE_PATH;
    };

    const paint = (c: number, color: number, v: number): void => {
      const { offered, mark } = walls.has(c) || arrows.has(c) ? NOTHING : shown(c);
      const center = middle(c);
      // From the layout's own middle: from the rounded one, every square of
      // an odd tile would sit a pixel off, its last grid line past the board.
      const exact = layout.center(c);
      const corner = {
        x: Math.round(exact.x - ts / 2),
        y: Math.round(exact.y - ts / 2),
      };
      const arrow = arrows.get(c);
      const number = { origin: center, options: glyphFont(Math.trunc(ts / 2)) };
      // A square takes its two offers where it shows no number.
      const corners =
        v === 0 && arrow === undefined
          ? offerTexts(center, ts, hex, offers.get(c) ?? null)
          : [];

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
            enclose: [
              ...(v > 0 ? [textBox(number.origin, number.options, String(v))] : []),
              ...corners.map((t) => textBox(t.origin, t.options, t.text)),
            ],
            avoid: [],
          },
          ringFrame(center, ts, hex).thickness,
          {
            centered: true,
            room: ringFrame(center, ts, hex).room,
            // A route's line runs to the midpoint toward each neighbor on it,
            // so it stays inside the square and the neighbor draws the other
            // half.
            inside:
              routed[c].length === 0
                ? undefined
                : (ink) => {
                    for (const p of routed[c]) {
                      const to = middle(p);
                      dr.drawLine(
                        center,
                        { x: (center.x + to.x) / 2, y: (center.y + to.y) / 2 },
                        ink,
                        thickness,
                      );
                    }
                  },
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
      for (const { from, to, drawn: byPlayer } of through[c]) {
        const [a, b] = [middle(from), middle(to)];
        if (!byPlayer) drawPathArrow(dr, ts, a, b, SEQUENCE_PATH, numberDisc(ts));
        else if (!hex) dr.drawLine(a, b, SEQUENCE_ENTRY, thickness);
        // Each hexagon draws its own half, to stay inside itself.
        else
          dr.drawLine(
            middle(c),
            { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
            SEQUENCE_ENTRY,
            thickness,
          );
      }

      const onPath = through[c].some((l) => l.from === c || l.to === c);
      // A number offered for an empty square: an end of the path rings it.
      if (offered && values[c] === 0 && (v === 1 || v === last))
        dr.drawCircle(center, Math.trunc(ts / 3), color, SEQUENCE_DONE);
      else if (v > 1 && v < last && onPath)
        dr.drawCircle(center, numberDisc(ts), color, color);
      else if (v === 0 && onPath && through[c].some((l) => l.drawn))
        dr.drawCircle(center, Math.ceil(thickness / 2), SEQUENCE_ENTRY, SEQUENCE_ENTRY);
      if (mark === "line")
        dr.drawCircle(
          center,
          Math.round(ts * (v > 0 ? 0.28 : 0.22)),
          SEQUENCE_DONE,
          SEQUENCE_DONE,
        );
      else if (mark === "unline") {
        const m = ts / 4;
        for (const dx of [1, -1])
          dr.drawLine(
            { x: center.x - dx * m, y: center.y - m },
            { x: center.x + dx * m, y: center.y + m },
            SEQUENCE_DONE,
            thickness,
          );
      }
      for (const t of corners) dr.drawText(t.origin, t.options, SEQUENCE_INK, t.text);

      if (arrow !== undefined) {
        const held = arrow.n;
        dr.drawPolygon(rimArrow(c, w, h, center, ts), SEQUENCE_ARROW, SEQUENCE_INK);
        dr.drawText(
          number.origin,
          number.options,
          offLine.has(arrow.k)
            ? COL_ERROR
            : single(held) !== null
              ? SEQUENCE_DONE
              : SEQUENCE_INK,
          String(held),
        );
      } else if (v > 0) {
        if (v === 1 && at[v] === c)
          drawPathStart(dr, ts, center, numberDisc(ts), SEQUENCE_PATH, COL_START);
        dr.drawText(
          number.origin,
          number.options,
          board.fixed[c]
            ? SEQUENCE_INK
            : offered
              ? // On the lit lane it is where the drop lands, and a note's
                // color sinks into the wash.
                color === SEQUENCE_TARGET
                ? SEQUENCE_INK
                : SEQUENCE_OFFERED
              : at[v] === -2
                ? COL_ERROR
                : SEQUENCE_ENTRY,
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

    const keyboard = ui.cursor.visible && ui.cursorFromKeyboard === true;
    const hovered = ui.cursor.visible && !keyboard ? ui.cursor.y * w + ui.cursor.x : -1;
    for (let c = 0; c < w * h; c++) {
      if (!drawn(c)) continue;
      const wall = walls.has(c) && !arrows.has(c);
      const square = wall || arrows.has(c) ? NOTHING : shown(c);
      const v = square.n;
      // The win flash runs the path: a square's position is its number.
      const own = numberAt(values, f, c);
      const tone = own > 0 ? flash.win(own) : WIN_NONE;
      const color = arrows.has(c)
        ? COL_BACKGROUND
        : wall
          ? SEQUENCE_INK
          : tone !== WIN_NONE
            ? winSlot(tone)
            : input.guide.column === c % w || input.guide.row === Math.floor(c / w)
              ? SEQUENCE_TARGET
              : input.held === c || input.typingCell === c || hovered === c
                ? SEQUENCE_HELD
                : targets.has(c)
                  ? SEQUENCE_TARGET
                  : board.fixed[c]
                    ? SEQUENCE_GIVEN
                    : SEQUENCE_CELL;
      const arrow = arrows.get(c);
      const offer = offers.get(c);
      const key = [
        color,
        v,
        square.offered,
        square.mark,
        offer === undefined ? "" : [offer.prev, offer.next],
        hinted[c],
        routed[c],
        cursor === c,
        wrong.has(c),
        apart.has(c),
        at[own],
        arrow === undefined ? "" : [offLine.has(arrow.k), single(arrow.n) !== null],
        through[c].map((l) => `${l.from}>${l.to}${l.drawn ? "d" : ""}`),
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
