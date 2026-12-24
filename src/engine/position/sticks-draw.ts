/**
 * A planning game's drawing where its description draws `sticks`: a pile of
 * sticks or ropes on a square, painted from the bottom up, each with a dark
 * edge, so that where two cross the one on top runs whole over the other, as
 * a real pile lies. Pieces that cross never share a color, so that
 * each can be followed through the pile; the colors are the board's start's,
 * and a piece keeps its color as others leave.
 *
 * Where the order is read at dots (`dots`), a crossing shows none: every
 * piece's edge is painted before any body, and where two bodies overlap the
 * overlap is painted in a color of its own. Each piece's two dots are painted
 * in its place in the pile, so a dot over a lower piece covers it, and a
 * higher piece is painted again over a dot under it.
 *
 * A stick that leaves slides out along its length, over the pile, the sticks
 * of a line one after another. A press held on a stick traces it whole over
 * the pile, so that a buried stick can be followed. The marks between sticks
 * are `wait-draw.ts`'s, their knots at each stick's middle.
 *
 * Any stick's leaving changes what shows of the others, so every frame is
 * painted whole.
 */

import { distance, lengthTo } from "../board/plane.ts";
import { mkhighlight } from "../color/color-mkhighlight.ts";
import { FREE } from "../color/colors.ts";
import { HELD, INK, pencilColor } from "../color/palette.ts";
import {
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, type MarkKind, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect, Size } from "../contract/types.ts";
import { extentOf } from "../points/points.ts";
import { drawRectCorners } from "../render/draw.ts";
import { connectGap, drawConnection } from "../render/path-arrow.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { spreadByNearness } from "../render/spread-colors.ts";
import { TileCache } from "../render/tile-cache.ts";
import {
  type Flash,
  sweepRanks,
  sweepStep,
  WIN_NONE,
  type WinTone,
  winSlot,
} from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { type OfRuleset, ofRuleset } from "./of-ruleset.ts";
import { paintCross } from "./path-art.ts";
import { leaveTime, leavingStep } from "./path-draw.ts";
import type { PositionDrawState } from "./render.ts";
import { pointLayers } from "./segments/sticks.ts";
import {
  crossingsBetween,
  crossingsOf,
  type DotLink,
  dotsOn,
  middleOf,
  pointAlong,
  STICKS_SIDE,
  type Stick,
  type StickEnds,
  sticksOf,
} from "./sticks.ts";
import {
  heldPiece,
  knotOutline,
  marksShown,
  pressedPiece,
  type WaitLine,
  waitLine,
} from "./wait-draw.ts";
import { WAIT, type Wait } from "./waits.ts";

/** A dot a step marks: the one of piece `of` that lies on piece `on`, each
 * by its place in the pile. */
export type DotMark = DotLink;

export const DOT: MarkKind<DotMark> = {
  name: "dot",
  key: ({ of, on }) => `${of}@${on}`,
};

/** The pile one board draws. */
export interface PileDraw {
  readonly ends: StickEnds;
  /** The layer that is not 0 on a stick still in the pile. */
  readonly present: string;
  /** How many units of the square's area, a tile each side, there are to a
   * stick. */
  readonly density: number;
  /** The layer that is 1 on the stick that lost the board. */
  readonly lost?: string;
  /** Whether the order is read at the pieces' dots, and not at their
   * crossings. */
  readonly dots?: boolean;
}

/** What a board of sticks draws, of which a ruleset may choose how many
 * points a piece runs through and how close the pile lies. */
export interface SticksDraw {
  readonly sticks: Omit<PileDraw, "density"> & {
    readonly through?: OfRuleset<number>;
    readonly density: OfRuleset<number>;
  };
}

/** The pile `draw` draws on a board of `sizes`. Pieces through two points
 * have no dots. */
export function pileDrawn(
  { sticks: { through, ...draw } }: SticksDraw,
  sizes: object,
): PileDraw {
  const ends = pointLayers({ sticks: draw.ends, through }, sizes);
  return {
    ...draw,
    ends,
    density: ofRuleset(draw.density, sizes),
    dots: draw.dots === true && ends.length > 4,
  };
}

/** How long a move takes to show: the sticks of a line leave one after
 * another. */
export const sticksMoveTime = leaveTime;

const COL_AREA = FIRST_GAME_SLOT;
const COL_EDGE = FIRST_GAME_SLOT + 1;
/** The player's marks: the knots, and the arrows from them. */
const COL_WAIT = FIRST_GAME_SLOT + 2;
/** A stick picked, or dragged from, to be marked as waiting. */
const COL_HELD = FIRST_GAME_SLOT + 3;
/** The first of the sticks' colors, which tell apart sticks that cross and
 * mean nothing else. */
const COL_STICK = FIRST_GAME_SLOT + 4;

/** The dead space round the square is the board's background. */
export const sticksScheme = { board: COL_AREA };

export function sticksColors(defaultBackground: Color): Color[] {
  const { background, lowlight } = mkhighlight(defaultBackground);
  const out = rolePalette(lowlight);
  out[COL_AREA] = background;
  out[COL_EDGE] = INK;
  out[COL_WAIT] = pencilColor(background);
  out[COL_HELD] = HELD;
  for (const [k, color] of FREE.entries()) out[COL_STICK + k] = color;
  return out;
}

/** A board of sticks has no tiles to cache. */
export const newSticksDrawState = (_: Size, tileSize: number): PositionDrawState => ({
  tileSize,
  tiles: new TileCache(0),
});

/** Where a board of `n` sticks is drawn at `ts` a tile. */
export interface SticksLayout {
  /** The square's side, in tiles. */
  readonly extent: number;
  /** The margin round the square, in pixels. */
  readonly border: number;
  /** The square, in pixels. */
  readonly area: Rect;
  /** How wide a stick is drawn, in pixels. */
  readonly width: number;
  /** A dot's radius, in pixels. */
  readonly dot: number;
  /** The pixel a point of the square's units is drawn at. */
  pixel(p: Point): Point;
}

export function sticksLayout(
  { density, dots }: Pick<PileDraw, "density" | "dots">,
  n: number,
  ts: number,
): SticksLayout {
  const extent = extentOf(n, density);
  const border = Math.round(ts / 2);
  const side = extent * ts;
  const scale = side / STICKS_SIDE;
  return {
    extent,
    border,
    area: { x: border, y: border, w: side, h: side },
    // A rope is a string: thin, with no rim, as a pile of real ones looks.
    width:
      dots === true
        ? Math.max(2, Math.round(ts * 0.1))
        : Math.max(3, Math.round(ts * 0.16)),
    dot: Math.max(4, Math.round(ts * 0.2)),
    pixel: ({ x, y }) => ({ x: border + x * scale, y: border + y * scale }),
  };
}

/** The size of a board of `n` sticks drawn at `ts` a tile. */
export function sticksSize(draw: PileDraw, n: number, ts: number): Size {
  const { area, border } = sticksLayout(draw, n, ts);
  return { w: area.w + 2 * border, h: area.h + 2 * border };
}

/** Each stick's color below the set's size, by the board it starts as. */
const colored = new WeakMap<Layers, Int32Array>();

function colorsOf(start: Layers, ends: StickEnds): Int32Array {
  let color = colored.get(start);
  if (color === undefined) {
    const crossing = crossingsOf(sticksOf(start, ends));
    const near = crossing.map((others) => {
      const row = new Array<number>(crossing.length).fill(0);
      for (const j of others) row[j] = 1;
      return row;
    });
    color = spreadByNearness(near, FREE.length);
    colored.set(start, color);
  }
  return color;
}

/** The point of stick `i` that a mark on it names plainly: the middle of its
 * longest stretch that no other stick of `on` crosses, in units. A stick
 * below shows nothing of itself there, but a ring at the crossing would sit
 * on both. */
export function shownAt(
  sticks: readonly Stick[],
  on: ArrayLike<number>,
  i: number,
): Point {
  const s = sticks[i];
  const cuts = [0, 1];
  for (let j = 0; j < sticks.length; j++) {
    if (j === i || on[j] === 0) continue;
    for (const crossing of crossingsBetween(s, sticks[j])) cuts.push(crossing.along);
  }
  cuts.sort((a, b) => a - b);
  let best = 0;
  for (let k = 1; k < cuts.length - 1; k++)
    if (cuts[k + 1] - cuts[k] > cuts[best + 1] - cuts[best]) best = k;
  return pointAlong(s, (cuts[best] + cuts[best + 1]) / 2);
}

/** The color a flash's `tone` paints in, or `null` where it paints none. */
const litSlot = (tone: WinTone): number | null =>
  tone === WIN_NONE ? null : winSlot(tone);

/** Piece `s` slid `by` units the way from its first end to its second where
 * `forward`, and else the other way. */
function slid(s: Stick, by: number, forward: boolean): Stick {
  const { a, b } = s;
  const len = distance(a, b);
  const k = ((forward ? 1 : -1) * by) / len;
  const dx = k * (b.x - a.x);
  const dy = k * (b.y - a.y);
  const move = (p: Point): Point => ({ x: p.x + dx, y: p.y + dy });
  const points = s.points.map(move);
  return { points, a: points[0], b: points[points.length - 1], line: s.line.map(move) };
}

/** Whether a stick leaving goes toward its second end: the one nearer an
 * edge of the square, so it is out of sight soonest. */
function outForward({ a, b }: Stick): boolean {
  const edge = (p: Point) => Math.min(p.x, p.y, STICKS_SIDE - p.x, STICKS_SIDE - p.y);
  return edge(b) <= edge(a);
}

/** What every stick of one frame is painted from. */
interface SticksScene {
  readonly layout: SticksLayout;
  readonly ts: number;
  readonly sticks: readonly Stick[];
  /** Whether each stick is at rest in the pile. */
  readonly resting: readonly boolean[];
  readonly color: Int32Array;
  readonly lostAt: number;
  /** Whether the order is read at the dots. */
  readonly dots: boolean;
}

/** The line along piece `s`, `width` wide in `color`. */
function stroke(
  dr: GameDrawing,
  layout: SticksLayout,
  s: Stick,
  color: number,
  width: number,
): void {
  const at = s.line.map((p) => layout.pixel(p));
  for (let k = 1; k < at.length; k++) dr.drawLine(at[k - 1], at[k], color, width);
}

/** How far a piece's edge reaches past its body, an outlined piece's
 * farther. */
const rimOf = (outlined: boolean): number => (outlined ? 3 : 1);

/** Piece `i`'s edge, in `edge`. */
function paintEdge(
  dr: GameDrawing,
  { layout, sticks }: SticksScene,
  i: number,
  edge: number,
  outlined: boolean,
): void {
  stroke(dr, layout, sticks[i], edge, layout.width + 2 * rimOf(outlined));
}

/** Piece `i`'s body in `body`, and its dots where the order is read at them. */
function paintBody(dr: GameDrawing, scene: SticksScene, i: number, body: number): void {
  const { layout, sticks } = scene;
  stroke(dr, layout, sticks[i], body, layout.width);
  if (!scene.dots) return;
  for (const end of [sticks[i].a, sticks[i].b])
    dr.drawCircle(layout.pixel(end), layout.dot, body, COL_EDGE);
}

/** Stick `i` painted where it lies in the pile: its edge in `edge` and its
 * body in `body`, lying over the sticks below as a real one does. An
 * outlined stick's edge is wider. */
function paintStick(
  dr: GameDrawing,
  scene: SticksScene,
  i: number,
  body: number,
  edge: number,
  outlined: boolean,
): void {
  paintEdge(dr, scene, i, edge, outlined);
  paintBody(dr, scene, i, body);
}

/** A thin line along the whole of stick `s`, over the pile. */
function trace(dr: GameDrawing, layout: SticksLayout, s: Stick, color: number): void {
  stroke(dr, layout, s, color, Math.max(2, Math.round(layout.width / 3)));
}

/** How long an arrow is drawn, at least, in tiles. */
const LEAST_ARROW = 0.35;

/** The arrow of a mark from the knot `at` to piece `s`: to the piece's
 * nearest point, or where the knot lies too close to it for an arrow, to the
 * nearest that leaves room for one, since a mark always shows what it waits
 * for. */
export function arrowTo(
  { layout, ts }: Pick<SticksScene, "layout" | "ts">,
  name: string,
  at: Point,
  s: Stick,
  color: number,
): WaitLine | null {
  const knot = knotOutline(ts, at);
  const { width } = layout;
  const points = s.line.map((p) => layout.pixel(p));
  const nearest = waitLine(name, ts, knot, { stroke: { points, width } }, color);
  if (nearest !== null) return nearest;
  const room = knot.disc.r + width / 2 + 2 * connectGap(ts) + LEAST_ARROW * ts;
  const [tip] = Array.from({ length: 101 }, (_, k) =>
    layout.pixel(pointAlong(s, k / 100)),
  )
    .filter((p) => distance(at, p) >= room)
    .sort((p, q) => distance(at, p) - distance(at, q));
  return tip === undefined
    ? null
    : waitLine(name, ts, knot, { disc: { at: tip, r: width / 2 } }, color);
}

/** The arrow of each mark shown between sticks at rest. */
function waitArrows(
  scene: SticksScene,
  after: ArrayLike<number>,
  shown: ReturnType<typeof marksShown>,
): readonly WaitLine[] {
  const { layout, sticks, resting } = scene;
  const lines = new Map<string, WaitLine>();
  const at = (piece: number): number | null =>
    piece >= 1 && piece <= sticks.length && resting[piece - 1] ? piece - 1 : null;
  for (const [color, marks] of shown)
    for (const m of marks) {
      const from = at(m.wait);
      const to = at(m.on);
      if (from === null || to === null) continue;
      const knot = layout.pixel(shownAt(sticks, after, from));
      const name = WAIT.key(m);
      const line = arrowTo(scene, name, knot, sticks[to], color);
      if (line === null) lines.delete(name);
      else lines.set(name, line);
    }
  return [...lines.values()];
}

/** The win flash over the empty square, a tile at a time along the sweep. */
function paintFlash(
  dr: GameDrawing,
  { layout, ts }: SticksScene,
  win: (step: number) => WinTone,
): void {
  for (let y = 0; y < layout.extent; y++)
    for (let x = 0; x < layout.extent; x++) {
      const lit = litSlot(win(sweepStep(x, y)));
      if (lit === null) continue;
      dr.drawRect(
        { x: layout.area.x + x * ts, y: layout.area.y + y * ts, w: ts, h: ts },
        lit,
      );
    }
}

/** The scene of one frame of the board of sticks `draw`: the sticks as the
 * step of a line it shows leaves them, which of them are in the pile before
 * and after it, and how far it is. */
function sceneOf<P extends Layers, B, M>(
  draw: PileDraw,
  ts: number,
  frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
) {
  const { prev, state } = frame;
  const layout = sticksLayout(draw, state.board.w * state.board.h, ts);
  const { was, now, progress } = leavingStep(prev, state, frame.dir, frame.animTime);
  const sticks = sticksOf(now, draw.ends);
  const before = was[draw.present];
  const after = now[draw.present];
  const scene: SticksScene = {
    layout,
    ts,
    sticks,
    resting: sticks.map((_, i) => before[i] !== 0 && after[i] !== 0),
    color: colorsOf(state.start, draw.ends),
    lostAt: draw.lost === undefined ? -1 : now[draw.lost].indexOf(1),
    dots: draw.dots === true,
  };
  return { scene, before, after, progress };
}

/** The sticks at rest, from the bottom of the pile up, each lit by the flash
 * at its place in the sweep, and else in the color what it is says. An
 * outlined stick that has left keeps its outline, round where it lay. */
function paintPile(
  dr: GameDrawing,
  scene: SticksScene,
  flash: Flash,
  outlined: ReadonlySet<number>,
  held: number | null,
): void {
  const { layout, sticks } = scene;
  const rank = sweepRanks(sticks.map((s) => layout.pixel(middleOf(s))));
  for (const [i, rests] of scene.resting.entries())
    if (!rests && outlined.has(i)) {
      stroke(dr, layout, sticks[i], COL_HINT_OUTLINE, layout.width + 4);
      stroke(dr, layout, sticks[i], COL_AREA, layout.width);
    }
  const bodyOf = (i: number): number => {
    const said =
      i === scene.lostAt
        ? COL_ERROR
        : held === i + 1
          ? COL_HELD
          : COL_STICK + scene.color[i];
    return litSlot(flash.win(rank[i])) ?? said;
  };
  const edgeOf = (i: number) => (outlined.has(i) ? COL_HINT_OUTLINE : COL_EDGE);
  const resting = [...scene.resting.keys()].filter((i) => scene.resting[i]);
  if (!scene.dots) {
    for (const i of resting)
      paintStick(dr, scene, i, bodyOf(i), edgeOf(i), outlined.has(i));
    return;
  }
  // An outline is the only rim a rope has.
  for (const i of resting)
    if (outlined.has(i)) paintEdge(dr, scene, i, COL_HINT_OUTLINE, true);
  for (const i of resting) paintBody(dr, scene, i, bodyOf(i));
  paintJoints(dr, scene, resting, bodyOf);
  coverDots(dr, scene, resting, (j) =>
    stroke(dr, layout, sticks[j], bodyOf(j), layout.width),
  );
}

/** Each resting piece painted again, by `paint`, over the dots of lower
 * pieces on it: a piece over a lower piece's dot covers it. */
function coverDots(
  dr: GameDrawing,
  { layout, sticks, resting: rests }: SticksScene,
  resting: readonly number[],
  paint: (j: number) => void,
): void {
  const on = dotsOn(sticks);
  for (const j of resting)
    for (const { of, at } of on[j]) {
      if (of > j || !rests[of]) continue;
      const p = layout.pixel(at);
      const r = layout.dot + 2;
      dr.clip({
        x: Math.floor(p.x - r),
        y: Math.floor(p.y - r),
        w: 2 * r + 2,
        h: 2 * r + 2,
      });
      paint(j);
      dr.unclip();
    }
}

/** The dots a step names, each outlined twice over. */
function paintDotted(
  dr: GameDrawing,
  { layout, sticks }: SticksScene,
  dotted: readonly DotMark[],
): void {
  const on = dotsOn(sticks);
  for (const { of, on: under } of dotted) {
    const at = on[under]?.find((d) => d.of === of)?.at;
    if (at === undefined) continue;
    const p = layout.pixel(at);
    const r = layout.dot + 3;
    dr.drawCircle(p, r, -1, COL_HINT_OUTLINE);
    dr.drawCircle(p, r + 1, -1, COL_HINT_OUTLINE);
  }
}

/** Where two resting pieces' bodies overlap, each piece's color runs in from
 * its own two sides to the middle, so that neither shows as lying over the
 * other. */
function paintJoints(
  dr: GameDrawing,
  scene: SticksScene,
  resting: readonly number[],
  bodyOf: (i: number) => number,
): void {
  const { layout, sticks } = scene;
  const half = layout.width / 2;
  for (const [k, i] of resting.entries())
    for (const j of resting.slice(k + 1))
      for (const { at, way, wayOther, sine } of crossingsBetween(
        sticks[i],
        sticks[j],
      )) {
        const p = layout.pixel(at);
        // Where a dot lies on a piece the two meet at it, which is no crossing.
        const ends = [sticks[i].a, sticks[i].b, sticks[j].a, sticks[j].b];
        if (ends.some((e) => distance(at, e) < 1)) continue;
        const reach = (half + 0.5) / Math.max(sine, 0.2);
        const u = { x: way.x * reach, y: way.y * reach };
        const v = { x: wayOther.x * reach, y: wayOther.y * reach };
        const corner = (su: number, sv: number): Point => ({
          x: p.x + su * u.x + sv * v.x,
          y: p.y + su * u.y + sv * v.y,
        });
        // Piece i runs along u, so it enters by the sides at u's two ends.
        for (const [su, sv, of] of [
          [1, 0, i],
          [-1, 0, i],
          [0, 1, j],
          [0, -1, j],
        ] as const) {
          const color = bodyOf(of);
          const side =
            su === 0
              ? [corner(-1, sv), corner(1, sv)]
              : [corner(su, -1), corner(su, 1)];
          dr.drawPolygon([p, ...side], color, color);
        }
      }
}

/** Each stick on its way, lifted off the pile over every stick left and slid
 * out of sight past the board's edge, `progress` of the way. */
function paintLeaving(
  dr: GameDrawing,
  scene: SticksScene,
  before: ArrayLike<number>,
  after: ArrayLike<number>,
  progress: number,
): void {
  const { sticks } = scene;
  const { area, border } = scene.layout;
  dr.clip({ x: 0, y: 0, w: area.w + 2 * border, h: area.h + 2 * border });
  for (const [i, s] of sticks.entries()) {
    if ((before[i] === 0) === (after[i] === 0)) continue;
    const share = after[i] === 0 ? progress : 1 - progress;
    // A curve reaches no farther from its first end than its length.
    const len = lengthTo(s.line);
    const out = slid(s, share * (STICKS_SIDE + len), outForward(s));
    const moved = { ...scene, sticks: sticks.map((t, k) => (k === i ? out : t)) };
    paintStick(dr, moved, i, COL_STICK + scene.color[i], COL_EDGE, false);
  }
  dr.unclip();
}

/** What the player points at, over the pile: the stick a press is held on,
 * traced, the cursor's stick, traced with corners clear of every crossing, and
 * the cross on the stick that snagged. */
function paintPointed(
  dr: GameDrawing,
  scene: SticksScene,
  after: ArrayLike<number>,
  ui: PositionUi,
): void {
  const { layout, sticks, ts } = scene;
  const pressed = pressedPiece(ui);
  if (pressed !== null && scene.resting[pressed - 1] === true)
    trace(dr, layout, sticks[pressed - 1], COL_HELD);
  const { cursor } = ui;
  if (cursor?.visible === true && scene.resting[cursor.x] === true) {
    trace(dr, layout, sticks[cursor.x], COL_CURSOR);
    const spot = layout.pixel(shownAt(sticks, after, cursor.x));
    const r = Math.round(ts / 3);
    drawRectCorners(dr, spot.x, spot.y, r, COL_CURSOR, Math.max(2, ts >> 4));
  }
  if (scene.lostAt >= 0 && scene.resting[scene.lostAt])
    paintCross(dr, ts, layout.pixel(shownAt(sticks, after, scene.lostAt)));
}

/** The marks between sticks, the knots on the sticks that wait and the
 * arrows, and the hint's rings. A ring sits on its stick clear of every
 * crossing, with the stick's line inside it, so that a ring that still
 * reaches another stick names one. */
function paintMarks(
  dr: GameDrawing,
  scene: SticksScene,
  after: ArrayLike<number>,
  waits: readonly Wait[],
  shown: ReturnType<typeof marksShown>,
  ringed: ReadonlySet<number>,
): void {
  const { layout, sticks, ts } = scene;
  for (const w of new Set(waits.map((m) => m.wait))) {
    if (!scene.resting[w - 1]) continue;
    const { disc } = knotOutline(ts, layout.pixel(shownAt(sticks, after, w - 1)));
    dr.drawCircle(disc.at, disc.r, COL_WAIT, COL_AREA);
  }
  for (const { segment, color } of waitArrows(scene, after, shown))
    drawConnection(dr, ts, segment, color);
  for (const i of ringed) {
    if (!scene.resting[i]) continue;
    const spot = layout.pixel(shownAt(sticks, after, i));
    const half = Math.max(layout.width, Math.round(ts * 0.35));
    dr.drawRing(
      { x: spot.x - half, y: spot.y - half, w: 2 * half, h: 2 * half },
      NOTHING_TO_CLEAR,
      2,
      { inside: (ink) => trace(dr, layout, sticks[i], ink) },
    );
  }
}

/** Paint the board of sticks `draw` describes. */
export function redrawSticks<P extends Layers, B, M>(
  sticks: SticksDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
): void {
  const { state, ui, flash, hint, mistakes = [] } = frame;
  const draw = pileDrawn(sticks, state.board.dealt as object);
  // A dead end's outline shows where no hint does.
  const marked = hint ?? frame.deadEnd;
  const { scene, before, after, progress } = sceneOf(draw, ds.tileSize, frame);
  const n = state.board.w * state.board.h;
  const board = { x: 0, y: 0, ...sticksSize(draw, n, ds.tileSize) };
  dr.drawRect(board, COL_AREA);
  if (flash.winning) paintFlash(dr, scene, (step) => flash.win(step));
  const marks = stepMarks(marked);
  const cells = (role: "ring" | "outline") =>
    new Set(marks.of(role, CELL).map((p) => p.x));
  paintPile(dr, scene, flash, cells("outline"), heldPiece(ui));
  paintLeaving(dr, scene, before, after, progress);
  paintPointed(dr, scene, after, ui);
  const colors = { wait: COL_WAIT, held: COL_HELD };
  const shown = marksShown(state.waits, mistakes, marked, ui, colors);
  paintMarks(dr, scene, after, state.waits, shown, cells("ring"));
  if (scene.dots) paintDotted(dr, scene, marks.of("outline", DOT));
  dr.drawUpdate(board);
}
