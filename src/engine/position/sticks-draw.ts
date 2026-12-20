/**
 * A planning game's drawing where its description draws `sticks`: a pile of
 * straight sticks on a square, painted from the bottom up, each with a dark
 * edge, so that where two cross the one on top runs whole over the other, as
 * a real pile lies. Sticks that cross never share a color, so that
 * each can be followed through the pile; the colors are the board's start's,
 * and a stick keeps its color as others leave.
 *
 * A stick that leaves slides out along its length, over the pile, the sticks
 * of a line one after another. A press held on a stick traces it whole over
 * the pile, so that a buried stick can be followed. The marks between sticks
 * are `wait-draw.ts`'s, their knots at each stick's middle.
 *
 * Any stick's leaving changes what shows of the others, so every frame is
 * painted whole.
 */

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
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect, Size } from "../contract/types.ts";
import { extentOf } from "../points/points.ts";
import { drawRectCorners } from "../render/draw.ts";
import { drawConnection } from "../render/path-arrow.ts";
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
import { paintCross } from "./path-art.ts";
import { leaveTime, leavingStep } from "./path-draw.ts";
import type { PositionDrawState } from "./render.ts";
import {
  crossingOf,
  crossingsOf,
  middleOf,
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

/** What a board of sticks draws. */
export interface SticksDraw {
  readonly sticks: {
    readonly ends: StickEnds;
    /** The layer that is not 0 on a stick still in the pile. */
    readonly present: string;
    /** How many units of the square's area, a tile each side, there are to a
     * stick. */
    readonly density: number;
    /** The layer that is 1 on the stick that lost the board. */
    readonly lost?: string;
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
  /** The pixel a point of the square's units is drawn at. */
  pixel(p: Point): Point;
}

export function sticksLayout(
  { density }: SticksDraw["sticks"],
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
    width: Math.max(3, Math.round(ts * 0.16)),
    pixel: ({ x, y }) => ({ x: border + x * scale, y: border + y * scale }),
  };
}

/** The size of a board of `n` sticks drawn at `ts` a tile. */
export function sticksSize(draw: SticksDraw, n: number, ts: number): Size {
  const { area, border } = sticksLayout(draw.sticks, n, ts);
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
    const crossing = crossingOf(s, sticks[j]);
    if (crossing !== null) cuts.push(crossing.along);
  }
  cuts.sort((a, b) => a - b);
  let best = 0;
  for (let k = 1; k < cuts.length - 1; k++)
    if (cuts[k + 1] - cuts[k] > cuts[best + 1] - cuts[best]) best = k;
  const t = (cuts[best] + cuts[best + 1]) / 2;
  return { x: s.a.x + t * (s.b.x - s.a.x), y: s.a.y + t * (s.b.y - s.a.y) };
}

/** The color a flash's `tone` paints in, or `null` where it paints none. */
const litSlot = (tone: WinTone): number | null =>
  tone === WIN_NONE ? null : winSlot(tone);

/** Stick `s` slid `by` units along its length, from its first end toward its
 * second where `forward`, and else the other way. */
function slid({ a, b }: Stick, by: number, forward: boolean): Stick {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const k = ((forward ? 1 : -1) * by) / len;
  const dx = k * (b.x - a.x);
  const dy = k * (b.y - a.y);
  return { a: { x: a.x + dx, y: a.y + dy }, b: { x: b.x + dx, y: b.y + dy } };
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
}

/** Stick `i` painted where it lies in the pile: its edge in `edge` and its
 * body in `body`, lying straight over the sticks below as a real one does.
 * An outlined stick's edge is wider. */
function paintStick(
  dr: GameDrawing,
  { layout, sticks }: SticksScene,
  i: number,
  body: number,
  edge: number,
  outlined: boolean,
): void {
  const { width } = layout;
  const a = layout.pixel(sticks[i].a);
  const b = layout.pixel(sticks[i].b);
  const rim = outlined ? 3 : 1;
  dr.drawLine(a, b, edge, width + 2 * rim);
  dr.drawLine(a, b, body, width);
}

/** A thin line along the whole of stick `s`, over the pile. */
function trace(dr: GameDrawing, layout: SticksLayout, s: Stick, color: number): void {
  const thin = Math.max(2, Math.round(layout.width / 3));
  dr.drawLine(layout.pixel(s.a), layout.pixel(s.b), color, thin);
}

/** The arrow of each mark shown between sticks at rest. */
function waitArrows(
  scene: SticksScene,
  after: ArrayLike<number>,
  shown: ReturnType<typeof marksShown>,
): readonly WaitLine[] {
  const { layout, ts, sticks, resting } = scene;
  const lines = new Map<string, WaitLine>();
  const at = (piece: number): number | null =>
    piece >= 1 && piece <= sticks.length && resting[piece - 1] ? piece - 1 : null;
  for (const [color, marks] of shown)
    for (const m of marks) {
      const from = at(m.wait);
      const to = at(m.on);
      if (from === null || to === null) continue;
      const knot = knotOutline(ts, layout.pixel(shownAt(sticks, after, from)));
      const stick = {
        stroke: {
          points: [layout.pixel(sticks[to].a), layout.pixel(sticks[to].b)],
          width: layout.width,
        },
      };
      const name = WAIT.key(m);
      const line = waitLine(name, ts, knot, stick, color);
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
  draw: SticksDraw["sticks"],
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
  for (const [i, rests] of scene.resting.entries()) {
    if (!rests) {
      if (outlined.has(i)) {
        const a = layout.pixel(sticks[i].a);
        const b = layout.pixel(sticks[i].b);
        dr.drawLine(a, b, COL_HINT_OUTLINE, layout.width + 4);
        dr.drawLine(a, b, COL_AREA, layout.width);
      }
      continue;
    }
    const said =
      i === scene.lostAt
        ? COL_ERROR
        : held === i + 1
          ? COL_HELD
          : COL_STICK + scene.color[i];
    const edge = outlined.has(i) ? COL_HINT_OUTLINE : COL_EDGE;
    const body = litSlot(flash.win(rank[i])) ?? said;
    paintStick(dr, scene, i, body, edge, outlined.has(i));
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
    const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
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
  { sticks: draw }: SticksDraw,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
): void {
  const { state, ui, flash, hint, mistakes = [] } = frame;
  // A dead end's outline shows where no hint does.
  const marked = hint ?? frame.deadEnd;
  const { scene, before, after, progress } = sceneOf(draw, ds.tileSize, frame);
  const n = state.board.w * state.board.h;
  const board = { x: 0, y: 0, ...sticksSize({ sticks: draw }, n, ds.tileSize) };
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
  dr.drawUpdate(board);
}
