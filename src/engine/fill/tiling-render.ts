/**
 * How a board on a tiling (`tessellation.ts`) is drawn and printed, upstream
 * Loopy's: each edge a straight segment between its dots (a line, a faint one
 * ruled out, or one still open), each dot a disc, and each number at the
 * middle of its face. No tiling has drawing of its own: every difference
 * between them comes from the grid's geometry.
 *
 * Every frame repaints the whole canvas, since an antialiased slant drawn
 * over itself grows thicker.
 */

import {
  type Grid,
  type GridDot,
  gridComputeSize,
  gridFindIncenter,
} from "../board/grid/index.ts";
import { boxedGridText } from "../board/grid-text.ts";
import { clueDoneColor, INK, openEdgeColor, ruledEdgeColor } from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_ERROR,
  COL_FLASH,
  COL_FLASH_LEAD,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import type { Color, Point, Size } from "../contract/types.ts";
import { n2cUpper } from "../game-id/desc-alphabet.ts";
import { glyphFont } from "../render/draw.ts";
import { liveErrors } from "../render/live-errors.ts";
import { pencilIndicatorReach } from "../render/pencil-indicator.ts";
import { TileCache } from "../render/tile-cache.ts";
import { loopSteps, WIN_NONE, walkLoop, winSlot } from "../render/win-wave.ts";
import { rulesOf } from "./answer.ts";
import { type Clues, type FillBoard, listOf } from "./board.ts";
import { type FillDeal, type FillParams, kindsAt } from "./game-id.ts";
import { clueDrawn } from "./glyphs.ts";
import { type FillPlay, isLineValue } from "./play.ts";
import { bareDrawState, NO_MARGINS } from "./render/bare.ts";
import type { FillRenderModule } from "./render/setup.ts";
import type { FillRender } from "./render.ts";
import { tilingType } from "./tessellation.ts";

const PREFERRED_TILE_SIZE = 32;

const COL_LINE = FIRST_GAME_SLOT;
const COL_OPEN = FIRST_GAME_SLOT + 1;
const COL_SATISFIED = FIRST_GAME_SLOT + 2;
const COL_RULED_OUT = FIRST_GAME_SLOT + 3;

/** The colors an edge draws in, in paint order: a later one lies over. */
const PHASES = [
  COL_RULED_OUT,
  COL_OPEN,
  COL_LINE,
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_ERROR,
] as const;

function colors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_LINE] = INK;
  out[COL_OPEN] = openEdgeColor(background);
  out[COL_SATISFIED] = clueDoneColor(background);
  out[COL_RULED_OUT] = ruledEdgeColor(background);
  return out;
}

const clamp = (lo: number, v: number, hi: number): number =>
  Math.min(Math.max(lo, v), hi);

const dotRadius = (ts: number): number => clamp(1, (ts * 2.5) / 32, 3);
const lineThickness = (ts: number): number => clamp(1, (ts * 3) / 32, 3);
const faintThickness = (ts: number): number => clamp(0.5, ts / 24, 1.5);

/** The gutter round the board, wide enough for what is drawn on a dot or an
 * edge of the rim, in whole pixels so every coordinate is one. */
function tilingBorder(ts: number): number {
  const cursorDisc = clamp(4, 2 * dotRadius(ts) + 2, 9);
  const cornerNote = 0.45 * ts + 6;
  return Math.ceil(
    Math.max(dotRadius(ts), cursorDisc, cornerNote, pencilIndicatorReach(ts)),
  );
}

/** Where the grid's point `(x, y)` lies on the canvas. */
function tilingPoint(g: Grid, ts: number, x: number, y: number): Point {
  const border = tilingBorder(ts);
  return {
    x: Math.round(((x - g.lowestX) * ts) / g.tileSize) + border,
    y: Math.round(((y - g.lowestY) * ts) / g.tileSize) + border,
  };
}

/** The canvas of the params `p`, from the tiling's nominal extent: a trimmed
 * aperiodic patch can come out narrower than it. */
function canvasSize(deal: FillDeal, p: FillParams, ts: number): Size {
  const extent = gridComputeSize(tilingType(deal, p), p.w, p.h);
  const border = tilingBorder(ts);
  return {
    w: Math.floor((extent.xExtent * ts) / extent.tileSize) + 2 * border + 1,
    h: Math.floor((extent.yExtent * ts) / extent.tileSize) + 2 * border + 1,
  };
}

/** The number each face of a board shows, and how it stands. */
interface FaceClue {
  readonly face: number;
  readonly kind: string;
  readonly value: number;
  readonly broken: boolean;
  /** Whether every edge of the face is settled and the number holds. */
  readonly met: boolean;
}

function faceClues<C extends Clues<C>>(
  module: FillRenderModule<C>,
  b: FillBoard<C>,
): FaceClue[] {
  const rules = rulesOf(module);
  const g = gridOf(b);
  // As the rules read them: once a loop closes, every open edge is none.
  const read = rules.grid(b);
  const { clues } = liveErrors(rules, b);
  const deal = module.deal as FillDeal;
  return kindsAt("faces", deal).flatMap((kind) => {
    const list = listOf(b.dealt, kind as keyof C);
    const wrong = clues.get(kind);
    return Array.from(list.at, (face, k): FaceClue => {
      const broken = wrong?.has(k) === true;
      return {
        face,
        kind,
        value: list.v[k],
        broken,
        met: !broken && g.faces[face].edges.every((e) => read[e?.index ?? -1] !== 0),
      };
    });
  });
}

function gridOf<C>(b: FillBoard<C>): Grid {
  if (b.tiling === undefined) throw new Error("fill: a board with no tiling");
  return b.tiling;
}

/** Each edge's step round the finished loop, from the dot nearest the
 * bottom-left corner and clockwise; -1 for an edge off it. */
function loopOrder(g: Grid, lined: (e: number) => boolean): Int32Array {
  const loop = g.edges.flatMap((_, e) => (lined(e) ? [e] : []));
  const walk = walkLoop(
    loop.map((e) => [g.edges[e].dot1.index, g.edges[e].dot2.index] as const),
  ).links.map((k) => loop[k]);
  const steps = loopSteps(
    walk.map((e) => {
      const { dot1, dot2 } = g.edges[e];
      return { x: (dot1.x + dot2.x) / 2, y: (dot1.y + dot2.y) / 2 };
    }),
  );
  const out = new Int32Array(g.numEdges).fill(-1);
  walk.forEach((e, n) => {
    out[e] = steps[n];
  });
  return out;
}

/** A red cross over an edge ruled out that the answer draws: a red line would
 * read as one drawn. */
function drawMistakenCross(dr: GameDrawing, a: Point, b: Point, ts: number): void {
  const x = (a.x + b.x) / 2;
  const y = (a.y + b.y) / 2;
  const r = Math.max(3, Math.round(ts / 6));
  const t = lineThickness(ts);
  dr.drawLine({ x: x - r, y: y - r }, { x: x + r, y: y + r }, COL_ERROR, t);
  dr.drawLine({ x: x - r, y: y + r }, { x: x + r, y: y - r }, COL_ERROR, t);
}

export function tilingRender<C extends Clues<C>>(
  module: FillRenderModule<C>,
  play: FillPlay,
): FillRender<C> {
  const rules = rulesOf(module);
  const deal = module.deal as FillDeal;
  return {
    ...NO_MARGINS,
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: tilingBorder,
    gap: () => 0,
    computeSize: (p, ts) => canvasSize(deal, p, ts),
    colors,
    newDrawState: (_, ts) => bareDrawState(ts, new TileCache(0)),
    numbersLeft: (b) => faceClues(module, b).filter((c) => !c.met).length,
    keySwatch: () => null,
    redraw: (dr, ds, frame) => {
      const { state: b, ui, flash, mistakes } = frame;
      const g = gridOf(b);
      const ts = ds.tileSize;
      const dot = (d: GridDot): Point => tilingPoint(g, ts, d.x, d.y);
      const ends = (e: number): [Point, Point] => [
        dot(g.edges[e].dot1),
        dot(g.edges[e].dot2),
      ];
      const lined = (e: number): boolean => isLineValue(play, b.values[e]);

      // The whole canvas as it was sized, which a trimmed patch falls short
      // of. A board's size settings are among what it was dealt.
      const sizes = b.dealt as unknown as Readonly<Record<string, number>>;
      const canvas = {
        x: 0,
        y: 0,
        ...canvasSize(deal, { w: b.w, h: b.h, diff: 0, sizes }, ts),
      };
      dr.drawRect(canvas, COL_BACKGROUND);

      const live = liveErrors(rules, b);
      const broken = Uint8Array.from(live.at);
      for (const [x, y] of live.pairs) broken[x] = broken[y] = 1;
      const wrong = new Set<number>();
      for (const m of mistakes ?? []) if (m.kind === "value") wrong.add(m.cell);
      const around = flash.winning ? loopOrder(g, lined) : null;

      const colorOf = (e: number): number => {
        if (broken[e] && lined(e)) return COL_ERROR;
        if (b.values[e] === 0) return COL_OPEN;
        if (!lined(e)) return COL_RULED_OUT;
        if (wrong.has(e)) return COL_ERROR;
        const tone =
          around !== null && around[e] >= 0 ? flash.win(around[e]) : WIN_NONE;
        return tone === WIN_NONE ? COL_LINE : winSlot(tone);
      };
      const phases = new Map<number, number[]>(PHASES.map((c) => [c, []]));
      for (let e = 0; e < g.numEdges; e++) phases.get(colorOf(e))?.push(e);

      for (const c of faceClues(module, b)) {
        const f = g.faces[c.face];
        gridFindIncenter(f);
        dr.drawText(
          tilingPoint(g, ts, f.ix, f.iy),
          glyphFont(Math.floor(ts / 2)),
          c.broken ? COL_ERROR : c.met ? COL_SATISFIED : COL_LINE,
          clueDrawn(deal, c.kind, c.value),
        );
      }

      for (const color of PHASES) {
        if (color === COL_RULED_OUT && ui.ruledOutShown === false) continue;
        // A lit edge is wider than a set one: at a line's width the flash
        // does not read as lit.
        const thickness =
          color === COL_RULED_OUT
            ? faintThickness(ts)
            : color === COL_FLASH || color === COL_FLASH_LEAD
              ? 2 * lineThickness(ts)
              : lineThickness(ts);
        for (const e of phases.get(color) ?? [])
          dr.drawLine(...ends(e), color, thickness);
      }

      // Drawn whether or not ruled-out edges are shown: a mistake is never
      // hidden by a preference.
      for (const e of wrong)
        if (b.values[e] !== 0 && !lined(e)) drawMistakenCross(dr, ...ends(e), ts);

      for (const d of g.dots) dr.drawCircle(dot(d), dotRadius(ts), COL_LINE, COL_LINE);
      dr.drawUpdate(canvas);
    },
  };
}

/** Whether a tiling is the square lattice: four-sided faces, every edge
 * across or down and of one length. */
function isSquareLattice(g: Grid): boolean {
  const length = Math.abs(
    g.edges[0].dot1.x - g.edges[0].dot2.x + (g.edges[0].dot1.y - g.edges[0].dot2.y),
  );
  return (
    g.faces.every((f) => f.order === 4) &&
    g.edges.every(({ dot1, dot2 }) => {
      const dx = Math.abs(dot1.x - dot2.x);
      const dy = Math.abs(dot1.y - dot2.y);
      return (dx === 0 && dy === length) || (dy === 0 && dx === length);
    })
  );
}

/** The board as text, on the square lattice alone: no other tiling lays out
 * in characters. A boxed grid, as every board of edges prints. */
export function tilingText<C extends Clues<C>>(
  module: FillRenderModule<C>,
  play: FillPlay,
  b: FillBoard<C>,
): string | null {
  const g = gridOf(b);
  if (!isSquareLattice(g)) return null;
  const corners = (f: number): GridDot[] =>
    g.faces[f].dots.flatMap((d) => (d === null ? [] : [d]));
  const [first, , across] = corners(0);
  const side = Math.abs(first.x - across.x);
  const col = (x: number): number => Math.round((x - g.lowestX) / side);
  const row = (y: number): number => Math.round((y - g.lowestY) / side);
  const w = col(g.highestX);
  const h = row(g.highestY);
  // Each edge by the square it lies along the top or the left of.
  const top = new Map<number, number>();
  const left = new Map<number, number>();
  g.edges.forEach(({ dot1, dot2 }, e) => {
    const at = row(Math.min(dot1.y, dot2.y)) * (w + 1) + col(Math.min(dot1.x, dot2.x));
    (dot1.y === dot2.y ? top : left).set(at, e);
  });
  const numbers = new Map<number, string>();
  const deal = module.deal as FillDeal;
  for (const kind of kindsAt("faces", deal)) {
    const list = listOf(b.dealt, kind as keyof C);
    list.at.forEach((face, k) => {
      const xs = corners(face).map((d) => d.x);
      const ys = corners(face).map((d) => d.y);
      numbers.set(
        row(Math.min(...ys)) * (w + 1) + col(Math.min(...xs)),
        n2cUpper(list.v[k]),
      );
    });
  }
  /** Edge `e` as text: `line` along it, `x` where ruled out. */
  const painted = (e: number | null, line: string, none: string): string => {
    const v = e === null ? 0 : b.values[e];
    return v === 0 ? none.replace("x", " ") : isLineValue(play, v) ? line : none;
  };
  return boxedGridText(w, h, {
    corner: "+",
    top: (x, y) => painted(top.get(y * (w + 1) + x) ?? null, "---", " x "),
    left: (x, y) => painted(left.get(y * (w + 1) + x) ?? null, "|", "x"),
    cell: (x, y) => ` ${numbers.get(y * (w + 1) + x) ?? " "} `,
  });
}
