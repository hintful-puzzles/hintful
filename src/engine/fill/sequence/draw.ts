/**
 * How a board numbered along one path (`play.sequence`) is drawn (upstream's
 * unreleased ascent.c): each square its number, the lifted surface of a given
 * under one the puzzle fixed, and an arrow from each number to the next where
 * the next is beside it. Where the next is placed apart both are struck, and
 * a number placed twice is red. A link the board is dealt is a bar between its
 * two squares, under their numbers and the arrows, red where the two numbers
 * do not follow each other.
 *
 * The squares are square, or hexagons where the deal's outline is sheared or
 * hexagonal (`deal.outline`). A square off the board is not drawn, a wall is
 * dark, and where the deal moves numbers out to the rim (`deal.move`) each is
 * drawn as an arrow pointing along its line.
 *
 * A square whose path may step corner to corner has its corners cut, so the
 * step has somewhere to cross.
 *
 * Over the board goes what the input holds (`input.ts`): the square
 * held, the ends of the gaps round it, the numbers offered and half typed,
 * the lines the player drew, and at the open end of one the two numbers it
 * can take.
 */

import { mkhighlight } from "../../color/color-mkhighlight.ts";
import { PURPLE, YELLOW_WASH } from "../../color/colors.ts";
import {
  cellSurface,
  GIVEN_SURFACE,
  GOAL_WASH,
  GRID_DARK,
  highlightWash,
  INK,
  PLAYER_ENTRY,
  pencilColor,
  surfaceGrid,
} from "../../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Color, DrawTextOptions, Point } from "../../contract/types.ts";
import { drawRectCorners, glyphFont, strokeScaledPolygon } from "../../render/draw.ts";
import { hatchPeriod } from "../../render/hatch.ts";
import { liveErrors } from "../../render/live-errors.ts";
import {
  connect,
  drawPathStart,
  type Outline,
  pathStartOutline,
} from "../../render/path-arrow.ts";
import { textBox } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { WIN_NONE, winSlot } from "../../render/win-wave.ts";
import {
  type OutlineOn,
  offOutline,
  outlineOn,
  outlineStore,
} from "../../solve/describe-runtime/outline.ts";
import { rulesOf } from "../answer.ts";
import type { ClueKind, FillBoard } from "../board.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillRenderModule } from "../render/setup.ts";
import type { FillDrawState, FillFrame, FillRender } from "../render.ts";
import {
  centeredSquare,
  cornerCut,
  cutCorners,
  cutSquare,
  HINT_MARK_SCALE,
  hexCorners,
  hexHatchRects,
  hexRadius,
  layoutOf,
  numberDisc,
  offerTexts,
  rimArrow,
  ringFrame,
  type SequenceLayout,
  squareCorners,
} from "./geometry.ts";
import {
  HINT_HATCH,
  HINT_OUTLINE,
  HINT_RING,
  sequenceHintMarks,
} from "./hint-marks.ts";
import {
  type SequenceUi,
  type Shown,
  sequenceUiOf,
  shownOn,
  targetSquares,
} from "./selection.ts";
import {
  joinSlot,
  lineEnds,
  lineOffers,
  numberAt,
  positionsOf,
  type SequenceFacts,
  sequenceFacts,
} from "./sequence.ts";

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
/** The disc in the ring round the first number: the board's own color, a step
 * off both a plain square and a given's. */
const COL_START = FIRST_GAME_SLOT + 8;
/** The square held: a fill under its number, so the wash. */
export const SEQUENCE_HELD = FIRST_GAME_SLOT + 9;
/** A square the number held leads to, and the lane a number is dragged
 * along. */
export const SEQUENCE_TARGET = FIRST_GAME_SLOT + 10;
/** A link the puzzle dealt. */
export const SEQUENCE_LINK = FIRST_GAME_SLOT + 12;
/** A number offered and not placed. */
export const SEQUENCE_OFFERED = FIRST_GAME_SLOT + 11;

function colors(defaultBackground: Color): Color[] {
  const { background, lowlight } = mkhighlight(defaultBackground);
  const out = rolePalette(background);
  out[SEQUENCE_CELL] = cellSurface(background);
  out[SEQUENCE_GIVEN] = GIVEN_SURFACE;
  out[COL_GRID] = surfaceGrid(background);
  out[SEQUENCE_INK] = INK;
  out[SEQUENCE_ENTRY] = PLAYER_ENTRY;
  out[SEQUENCE_PATH] = GRID_DARK;
  out[SEQUENCE_ARROW] = YELLOW_WASH;
  out[SEQUENCE_DONE] = lowlight;
  out[COL_START] = background;
  out[SEQUENCE_HELD] = highlightWash(background);
  out[SEQUENCE_TARGET] = GOAL_WASH;
  out[SEQUENCE_OFFERED] = pencilColor(background);
  out[SEQUENCE_LINK] = PURPLE;
  return out;
}

// --- the board's facts --------------------------------------------------

/** What a board numbered along one path is drawn from, beside its values. */
interface Sequence {
  readonly facts: SequenceFacts;
  readonly layout: SequenceLayout;
  /** Whether some step goes corner to corner of square tiles. */
  readonly diagonal: boolean;
}

// --- the frame ----------------------------------------------------------

/** A link between two squares: the path's, from a number's square to the
 * next's, or a line the player drew, which runs neither way. */
interface Link {
  readonly from: number;
  readonly to: number;
  readonly drawn?: true;
}

/** A dealt link, and the color of its bar. */
interface Bar {
  readonly from: number;
  readonly to: number;
  readonly ink: number;
}

/** What a wall or an arrow shows of a number: none. */
const NOTHING = { n: 0, offered: false, mark: null } as const;

interface SequenceDrawState extends FillDrawState {
  readonly sequence: Sequence;
  /** Each square as last drawn. */
  readonly drawnKeys: string[];
}

export interface SequenceRender extends FillRender {
  /** The layout of board `b` at tile size `ts`. */
  layout(b: FillBoard, ts: number): SequenceLayout;
}

/** What one frame of a sequence board draws from, worked out once for
 * every square. */
interface SequenceScene {
  readonly dr: GameDrawing;
  readonly board: FillBoard;
  readonly f: SequenceFacts;
  readonly layout: SequenceLayout;
  readonly ts: number;
  /** How far a square's corners are cut, 0 where no step runs diagonally. */
  readonly cut: number;
  /** A drawn line's thickness. */
  readonly thickness: number;
  readonly at: ArrayLike<number>;
  readonly offers: ReturnType<typeof lineOffers>;
  readonly shown: ReturnType<typeof shownOn>;
  /** Each square's part of the path (`pathThrough`). */
  readonly through: readonly (readonly Link[])[];
  /** The squares of two numbers in sequence that are not beside each other. */
  readonly apart: ReadonlySet<number>;
  readonly hinted: Uint8Array;
  readonly routed: readonly (readonly number[])[];
  /** Each square's part of the dealt links (`dealtLinks`). */
  readonly dealt: readonly (readonly Bar[])[];
  /** The squares a check found wrong. */
  readonly wrong: ReadonlySet<number>;
  /** The arrows whose number lies off their line. */
  readonly offLine: ReadonlySet<number>;
  /** The keyboard cursor's square, -1 where it is hidden. */
  readonly cursor: number;
}

/** The squares a step between `from` and `to` is drawn over: its two, and on
 * square tiles the two whose corners it crosses. */
function touching(w: number, hex: boolean, from: number, to: number): number[] {
  const [x1, y1] = [from % w, Math.floor(from / w)];
  const [x2, y2] = [to % w, Math.floor(to / w)];
  return !hex && x1 !== x2 && y1 !== y2
    ? [from, to, y1 * w + x2, y2 * w + x1]
    : [from, to];
}

/**
 * Each square's part of the path: the links that reach into it, its own and
 * those crossing one of its corners. The lines the player drew, each number
 * to the next where they are beside each other, and a number half typed's
 * arrows to the numbers either side, before it is placed. `apart` holds the
 * squares of two numbers in sequence that are not beside each other.
 */
function pathThrough(
  f: SequenceFacts,
  hex: boolean,
  at: ArrayLike<number>,
  joins: ReadonlySet<number>,
  input: SequenceUi,
): { through: Link[][]; apart: Set<number> } {
  const { w, h, last, steps } = f;
  const single = (v: number): number | null => (at[v] >= 0 ? at[v] : null);
  const through: Link[][] = Array.from({ length: w * h }, () => []);
  const apart = new Set<number>();
  const carry = (link: Link): void => {
    for (const c of touching(w, hex, link.from, link.to)) through[c].push(link);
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
  if (input.typingCell < 0 || typed < 1 || typed > last || at[typed] !== -1)
    return { through, apart };
  for (const n of [typed - 1, typed + 1]) {
    const c = n >= 1 && n <= last ? single(n) : null;
    if (c === null || !steps[input.typingCell].includes(c)) continue;
    carry(
      n < typed ? { from: c, to: input.typingCell } : { from: input.typingCell, to: c },
    );
  }
  return { through, apart };
}

/** The middle of square `c`, rounded to a pixel. */
const middleOf = ({ layout }: SequenceScene, c: number): Point => {
  const m = layout.center(c);
  return { x: Math.round(m.x), y: Math.round(m.y) };
};

/** The outline of square `c`'s number on the path: its disc, or the ring
 * round the first. */
const numberOutline = (scene: SequenceScene, c: number): Outline => {
  const at = middleOf(scene, c);
  const r = numberDisc(scene.ts);
  return scene.at[1] === c ? pathStartOutline(scene.ts, at, r) : { disc: { at, r } };
};

/** The number on square `v`'s square, `null` where it is not placed once. */
const singleAt = ({ at }: SequenceScene, v: number): number | null =>
  at[v] >= 0 ? at[v] : null;

/** What crosses the corner of square `c` toward (`sx`, `sy`), so that
 * each of the four squares round a corner leaves its pixel the same. */
function cornerInk(
  { f, through, dealt }: SequenceScene,
  c: number,
  sx: number,
  sy: number,
): number {
  const { w, h } = f;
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
  const bar = corners
    .flatMap(([p, q]) =>
      dealt[p].filter(
        (l) => (l.from === p && l.to === q) || (l.from === q && l.to === p),
      ),
    )
    .at(0);
  if (crossing.length === 0) return bar?.ink ?? COL_BACKGROUND;
  return crossing.some((l) => l.drawn) ? SEQUENCE_ENTRY : SEQUENCE_PATH;
}

/** Each square's part of the dealt links, by square: its own, and those
 * crossing one of its corners. */
function dealtLinks(
  f: SequenceFacts,
  hex: boolean,
  values: ArrayLike<number>,
  asked: ReadonlySet<number>,
): Bar[][] {
  const out: Bar[][] = Array.from({ length: f.w * f.h }, () => []);
  for (const [e, [from, to]] of f.links) {
    const [m, n] = [numberAt(values, f, from), numberAt(values, f, to)];
    const broken = m > 0 && n > 0 && Math.abs(m - n) !== 1;
    const ink = broken ? COL_ERROR : asked.has(e) ? COL_HINT_OUTLINE : SEQUENCE_LINK;
    for (const c of touching(f.w, hex, from, to)) out[c].push({ from, to, ink });
  }
  return out;
}

/** Everything square `c` is drawn from, so that it is redrawn only when one
 * of them changes. */
function squareKey(
  scene: SequenceScene,
  c: number,
  color: number,
  square: Shown,
): string {
  const { f, at, offers, hinted, routed, cursor, wrong, apart, offLine, through, cut } =
    scene;
  const own = numberAt(scene.board.values, f, c);
  const arrow = f.arrows.get(c);
  const offer = offers.get(c);
  return [
    color,
    square.n,
    square.offered,
    square.mark,
    offer === undefined ? "" : [offer.prev, offer.next],
    hinted[c],
    routed[c],
    cursor === c,
    wrong.has(c),
    apart.has(c),
    at[own],
    arrow === undefined
      ? ""
      : [offLine.has(arrow.k), singleAt(scene, arrow.n) !== null],
    scene.dealt[c].map((l) => l.ink),
    through[c].map((l) => `${l.from}>${l.to}${l.drawn ? "d" : ""}`),
    cut > 0
      ? [-1, 1].flatMap((sx) => [
          cornerInk(scene, c, sx, -1),
          cornerInk(scene, c, sx, 1),
        ])
      : "",
  ].join("|");
}

/** A dealt link's thickness: wider than a line the player draws, which shows
 * along its middle. */
const linkThickness = (ts: number): number => Math.max(4, Math.round(ts / 4));

/** One square's place on the canvas. */
interface SquareAt {
  readonly c: number;
  readonly center: Point;
  /** The square's top left, from the layout's own middle: from the rounded
   * one, every square of an odd tile would sit a pixel off, its last grid
   * line past the board. */
  readonly corner: Point;
}

/** The corners of the hexagon `sq`, each on a whole pixel worked out from the
 * layout's own middle: two hexagons that share an edge then draw it alike,
 * whichever is painted last. */
const cornersOf = ({ layout, ts }: SequenceScene, { c }: SquareAt): Point[] =>
  hexCorners(layout.center(c), ts).map(({ x, y }) => ({
    // Off the half pixel, where two sums of one corner would round apart.
    x: Math.round(x + 1e-6),
    y: Math.round(y + 1e-6),
  }));

/** The square's ground, hatch and cut corners, inside its own clip. */
function paintGround(scene: SequenceScene, sq: SquareAt, color: number): void {
  const { dr, ts, layout, hinted, cut, f } = scene;
  const { c, center, corner } = sq;
  const { hex } = layout;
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
  const inner = { x: corner.x + 1, y: corner.y + 1, w: ts - 1, h: ts - 1 };
  if (hex) dr.drawPolygon(cornersOf(scene, sq), color, color);
  else dr.drawRect(inner, color);
  if (hinted[c] & HINT_HATCH)
    for (const rect of hex ? hexHatchRects(center, ts) : [inner])
      dr.drawHatch(rect, hatchPeriod(ts));
  if (!f.arrows.has(c) && cut > 0)
    for (const tri of cutCorners(corner, ts, cut))
      dr.drawPolygon(tri, COL_BACKGROUND, COL_BACKGROUND);
}

/** The ring round a square a step fills, under the number so that it never
 * covers one, with a route's line inside it. */
function paintHintRing(
  scene: SequenceScene,
  sq: SquareAt,
  number: { readonly origin: Point; readonly options: DrawTextOptions },
  v: number,
  corners: readonly { origin: Point; options: DrawTextOptions; text: string }[],
): void {
  const { dr, ts, layout, routed, thickness } = scene;
  const { c, center } = sq;
  const frame = ringFrame(center, ts, layout.hex);
  dr.drawRing(
    centeredSquare(center, ts * HINT_MARK_SCALE),
    {
      enclose: [
        ...(v > 0 ? [textBox(number.origin, number.options, String(v))] : []),
        ...corners.map((t) => textBox(t.origin, t.options, t.text)),
      ],
      avoid: [],
    },
    frame.thickness,
    {
      centered: true,
      room: frame.room,
      // A route's line runs to the midpoint toward each neighbor on it, so
      // it stays inside the square and the neighbor draws the other half.
      inside:
        routed[c].length === 0
          ? undefined
          : (ink) => {
              for (const p of routed[c]) {
                const to = middleOf(scene, p);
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
}

/** A straight line through square `c` from the middle of `from` to that of
 * `to`: of a hexagon its own half, to stay inside it. */
function drawAcross(
  scene: SequenceScene,
  { center }: SquareAt,
  { from, to }: { readonly from: number; readonly to: number },
  ink: number,
  thickness: number,
): void {
  const [a, b] = [middleOf(scene, from), middleOf(scene, to)];
  if (scene.layout.hex)
    scene.dr.drawLine(
      center,
      { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      ink,
      thickness,
    );
  else scene.dr.drawLine(a, b, ink, thickness);
}

/** The dealt links through the square. */
function paintBars(scene: SequenceScene, sq: SquareAt): void {
  const { dr, ts, dealt } = scene;
  const { c, center } = sq;
  for (const bar of dealt[c]) {
    drawAcross(scene, sq, bar, bar.ink, linkThickness(ts));
    if (bar.from === c || bar.to === c)
      dr.drawCircle(center, linkThickness(ts) / 2, bar.ink, bar.ink);
  }
}

/** The grid line round the square, its corner pixels, and the links through
 * it over them, which a grid line would cut in two. */
function paintLinks(scene: SequenceScene, sq: SquareAt): void {
  const { dr, ts, layout, cut, through, thickness, f } = scene;
  const { c, corner } = sq;
  const { hex } = layout;
  if (!f.arrows.has(c))
    dr.drawPolygon(
      hex ? cornersOf(scene, sq) : cutSquare(corner, ts, cut),
      -1,
      COL_GRID,
    );
  // A corner's own pixel is in four squares' clips, so each leaves it what
  // the board says, not whichever was painted last.
  if (cut > 0)
    squareCorners(corner, ts).forEach((p, k) => {
      const sx = k === 1 || k === 2 ? 1 : -1;
      const sy = k >= 2 ? 1 : -1;
      dr.drawRect({ x: p.x, y: p.y, w: 1, h: 1 }, cornerInk(scene, c, sx, sy));
    });
  paintBars(scene, sq);
  for (const link of through[c])
    if (link.drawn) drawAcross(scene, sq, link, SEQUENCE_ENTRY, thickness);
    else
      connect(
        dr,
        ts,
        numberOutline(scene, link.from),
        numberOutline(scene, link.to),
        SEQUENCE_PATH,
      );
}

/** The disc a number sits on along the path, the ring round an end offered
 * to an empty square, and the mark a keyboard line would make. */
function paintDiscs(
  scene: SequenceScene,
  sq: SquareAt,
  color: number,
  v: number,
  square: Shown,
): void {
  const { dr, ts, through, thickness, board, f } = scene;
  const { c, center } = sq;
  const ends = (l: { from: number; to: number }) => l.from === c || l.to === c;
  const linked = scene.dealt[c].some(ends);
  const onPath = through[c].some(ends);
  // A number offered for an empty square: an end of the path rings it.
  if (square.offered && board.values[c] === 0 && (v === 1 || v === f.last))
    dr.drawCircle(center, Math.trunc(ts / 3), color, SEQUENCE_DONE);
  else if (v > 1 && ((v < f.last && onPath) || linked))
    dr.drawCircle(center, numberDisc(ts), color, color);
  else if (v === 0 && onPath && through[c].some((l) => l.drawn))
    dr.drawCircle(center, Math.ceil(thickness / 2), SEQUENCE_ENTRY, SEQUENCE_ENTRY);
  if (square.mark === "line")
    dr.drawCircle(
      center,
      Math.round(ts * (v > 0 ? 0.28 : 0.22)),
      SEQUENCE_DONE,
      SEQUENCE_DONE,
    );
  else if (square.mark === "unline") {
    const m = ts / 4;
    for (const dx of [1, -1])
      dr.drawLine(
        { x: center.x - dx * m, y: center.y - m },
        { x: center.x + dx * m, y: center.y + m },
        SEQUENCE_DONE,
        thickness,
      );
  }
}

/** The ink of number `v` on square `c`: a given's, an offer's (on the lit
 * lane it is where the drop lands, and a note's color sinks into the wash),
 * one placed twice, or the player's. */
function numberInk(
  { board, at }: SequenceScene,
  c: number,
  v: number,
  offered: boolean,
  color: number,
): number {
  if (board.fixed[c]) return SEQUENCE_INK;
  if (offered) return color === SEQUENCE_TARGET ? SEQUENCE_INK : SEQUENCE_OFFERED;
  return at[v] === -2 ? COL_ERROR : SEQUENCE_ENTRY;
}

/** A rim arrow and its number, or the square's number, struck through where
 * it is apart from the number before or after it. */
function paintNumber(
  scene: SequenceScene,
  sq: SquareAt,
  number: { readonly origin: Point; readonly options: DrawTextOptions },
  v: number,
  ink: number,
): void {
  const { dr, ts, f, at, offLine, apart, thickness } = scene;
  const { c, center, corner } = sq;
  const arrow = f.arrows.get(c);
  if (arrow !== undefined) {
    const held = arrow.n;
    dr.drawPolygon(rimArrow(c, f.w, f.h, center, ts), SEQUENCE_ARROW, SEQUENCE_INK);
    const arrowInk = offLine.has(arrow.k)
      ? COL_ERROR
      : singleAt(scene, held) !== null
        ? SEQUENCE_DONE
        : SEQUENCE_INK;
    dr.drawText(number.origin, number.options, arrowInk, String(held));
    return;
  }
  if (v === 0) return;
  if (v === 1 && at[v] === c)
    drawPathStart(dr, ts, center, numberDisc(ts), SEQUENCE_PATH, COL_START);
  dr.drawText(number.origin, number.options, ink, String(v));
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

/** A check's mistake, a step's outline and the keyboard cursor, over
 * everything else. */
function paintOverlays(scene: SequenceScene, sq: SquareAt): void {
  const { dr, ts, layout, wrong, hinted, cursor, cut, f } = scene;
  const { c, center, corner } = sq;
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
      layout.hex
        ? hexCorners(center, ts)
        : cutSquare(corner, ts, f.arrows.has(c) ? 0 : cut),
      center,
      HINT_MARK_SCALE,
      COL_HINT_OUTLINE,
      Math.max(2, Math.round(ts / 20)),
    );
  if (cursor === c)
    drawRectCorners(dr, center.x, center.y, Math.trunc(ts * 0.4) - 1, COL_CURSOR);
}

/** Square `c`, painted whole inside its clip on ground `color`, showing
 * number `v`. */
function paintSquare(scene: SequenceScene, c: number, color: number, v: number): void {
  const { dr, ts, layout, f, hinted, offers } = scene;
  const square = f.walls.has(c) || f.arrows.has(c) ? NOTHING : scene.shown(c);
  const center = middleOf(scene, c);
  const exact = layout.center(c);
  const sq: SquareAt = {
    c,
    center,
    corner: { x: Math.round(exact.x - ts / 2), y: Math.round(exact.y - ts / 2) },
  };
  const number = { origin: center, options: glyphFont(Math.trunc(ts / 2)) };
  // A square takes its two offers where it shows no number.
  const corners =
    v === 0 && !f.arrows.has(c)
      ? offerTexts(center, ts, layout.hex, offers.get(c) ?? null)
      : [];
  paintGround(scene, sq, color);
  if (hinted[c] & HINT_RING) paintHintRing(scene, sq, number, v, corners);
  paintLinks(scene, sq);
  paintDiscs(scene, sq, color, v, square);
  for (const t of corners) dr.drawText(t.origin, t.options, SEQUENCE_INK, t.text);
  paintNumber(scene, sq, number, v, numberInk(scene, c, v, square.offered, color));
  paintOverlays(scene, sq);
  dr.unclip();
}

/** What a frame's squares are painted from. */
function sceneOf(
  dr: GameDrawing,
  ds: SequenceDrawState,
  { state: board, ui, hint, mistakes }: FillFrame,
  game: {
    readonly module: FillRenderModule;
    readonly rules: ReturnType<typeof rulesOf>;
    readonly arrowKind: ClueKind | null;
  },
): SequenceScene {
  const { layout, diagonal, facts: f } = ds.sequence;
  const { w, h, values } = board;
  const ts = ds.tileSize;
  const joins = joinSlot.of(board);
  const at = positionsOf(values, f);
  const { through, apart } = pathThrough(f, layout.hex, at, joins, sequenceUiOf(ui));
  const { hinted, routed, links } = sequenceHintMarks(values, w * h, hint);
  const offLine =
    game.arrowKind === null
      ? []
      : [...(liveErrors(game.rules, board).clues.get(game.arrowKind as string) ?? [])];
  return {
    ...{ dr, board, f, layout, ts, at, through, apart, hinted, routed },
    dealt: dealtLinks(f, layout.hex, values, links),
    cut: diagonal ? cornerCut(ts) : 0,
    thickness: Math.max(2, Math.round(ts / 7)),
    offers: lineOffers(values, joins, f),
    shown: shownOn(game.module, board, ui),
    wrong: new Set(mistakes?.map((m) => m.cell)),
    offLine: new Set(offLine),
    cursor:
      ui.cursor.visible && ui.cursorFromKeyboard ? ui.cursor.y * w + ui.cursor.x : -1,
  };
}

/** Each square's ground this frame: the win flash runs the path, a square's
 * position its number; then the lane an arrow is dragged along, what is held,
 * and where a number may go. */
function groundFor(
  module: FillRenderModule,
  { state: board, ui, flash }: FillFrame,
  f: Sequence["facts"],
): (c: number, wall: boolean) => number {
  const { w, values } = board;
  const input = sequenceUiOf(ui);
  const targets = targetSquares(module, board, ui);
  const keyboard = ui.cursor.visible && ui.cursorFromKeyboard === true;
  const hovered = ui.cursor.visible && !keyboard ? ui.cursor.y * w + ui.cursor.x : -1;
  return (c, wall) => {
    const own = numberAt(values, f, c);
    const tone = own > 0 ? flash.win(own) : WIN_NONE;
    if (f.arrows.has(c)) return COL_BACKGROUND;
    if (wall) return SEQUENCE_INK;
    if (tone !== WIN_NONE) return winSlot(tone);
    if (input.guide.column === c % w || input.guide.row === Math.floor(c / w))
      return SEQUENCE_TARGET;
    if (input.held === c || input.typingCell === c || hovered === c)
      return SEQUENCE_HELD;
    if (targets.has(c)) return SEQUENCE_TARGET;
    return board.fixed[c] ? SEQUENCE_GIVEN : SEQUENCE_CELL;
  };
}

/** Every square whose picture changed since `drawnKeys` was filled in. */
function paintStale(
  scene: SequenceScene,
  drawnKeys: string[],
  groundOf: ReturnType<typeof groundFor>,
): void {
  const { f, layout, through } = scene;
  const painted = new Set<number>();
  for (let c = 0; c < f.w * f.h; c++) {
    if (!f.drawn(c)) continue;
    const wall = f.walls.has(c) && !f.arrows.has(c);
    const square = wall || f.arrows.has(c) ? NOTHING : scene.shown(c);
    const color = groundOf(c, wall);
    const key = squareKey(scene, c, color, square);
    // Two hexagons' clips overlap, and each draws the arrow they share whole:
    // the later lies over the earlier, so it is painted again after it.
    const over =
      layout.hex && through[c].some((l) => painted.has(l.from) || painted.has(l.to));
    if (drawnKeys[c] === key && !over) continue;
    drawnKeys[c] = key;
    painted.add(c);
    paintSquare(scene, c, color, square.n);
  }
}

export function sequenceRender(module: FillRenderModule): SequenceRender {
  const rules = rulesOf(module);
  const deal = module.deal;
  const arrowKind = deal?.move?.to as ClueKind | undefined;

  const outlineFor = (
    sizes: Readonly<Record<string, number>>,
    variations: readonly string[],
  ): OutlineOn | null =>
    deal?.outline === undefined ? null : outlineOn(deal.outline, sizes, variations);
  const offFor = (on: OutlineOn | null, w: number, h: number): Set<number> =>
    new Set(on === null ? [] : offOutline(on, w, h));

  const facts = (b: FillBoard, ts: number): Sequence => {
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

  const redraw = (dr: GameDrawing, base: FillDrawState, frame: FillFrame): void => {
    const ds = base as SequenceDrawState;
    const scene = sceneOf(dr, ds, frame, {
      module,
      rules,
      arrowKind: arrowKind ?? null,
    });
    paintStale(scene, ds.drawnKeys, groundFor(module, frame, ds.sequence.facts));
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
