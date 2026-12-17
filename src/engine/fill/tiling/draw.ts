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

import { clamp } from "../../board/clamp.ts";
import {
  type Grid,
  type GridDot,
  gridComputeSize,
  gridFindIncenter,
} from "../../board/grid/index.ts";
import { boxedGridText } from "../../board/grid-text.ts";
import {
  clueDoneColor,
  INK,
  openEdgeColor,
  PENCIL_BODY,
  pencilColor,
  ruledEdgeColor,
} from "../../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, type StepMarks, stepMarks } from "../../contract/hint-words.ts";
import type {
  Color,
  DrawTextOptions,
  Point,
  Rect,
  Size,
} from "../../contract/types.ts";
import { n2cUpper } from "../../game-id/desc-alphabet.ts";
import type { DotCursor } from "../../input/dot-cursor.ts";
import { glyphFont, strokeScaledPolygon } from "../../render/draw.ts";
import { liveErrors } from "../../render/live-errors.ts";
import { drawPencilGlyph, pencilIndicatorBox } from "../../render/pencil-indicator.ts";
import { type RingClear, ringFits, textBox } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { loopSteps, WIN_NONE, walkLoop, winSlot } from "../../render/win-wave.ts";
import { rulesOf } from "../answer.ts";
import { type Clues, type FillBoard, listOf, spaceOf } from "../board.ts";
import { type FillDeal, type FillParams, kindsAt } from "../game-id.ts";
import { clueDrawn } from "../glyphs.ts";
import { ASKED_EDGE, CORNER, FACE, PAIR, SIDE } from "../marks.ts";
import { type FillPlay, type FillUi, isLineValue } from "../play.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillRenderModule } from "../render/setup.ts";
import type { FillFrame, FillRender } from "../render.ts";
import { tilingType } from "../tessellation.ts";
import {
  dotRadius,
  faintThickness,
  lineThickness,
  tilingBorder,
  tilingPoint,
} from "./geometry.ts";
import { lineRun } from "./input.ts";
import { cursorCorner } from "./notes.ts";
import {
  cornerBox,
  type Drawn,
  dotRingRadius,
  drawConnector,
  drawCorner,
  drawCornerRing,
  drawPairDrag,
  drawPairRing,
  type PairDrawn,
  pairRingFits,
  placePairs,
  signOptions,
} from "./notes-draw.ts";
import { tilingUi } from "./ui.ts";

const PREFERRED_TILE_SIZE = 32;

const COL_LINE = FIRST_GAME_SLOT;
const COL_OPEN = FIRST_GAME_SLOT + 1;
const COL_SATISFIED = FIRST_GAME_SLOT + 2;
const COL_RULED_OUT = FIRST_GAME_SLOT + 3;
const COL_PENCIL = FIRST_GAME_SLOT + 4;
/** The notes-mode indicator's pencil body. */
const COL_PENCIL_BODY = FIRST_GAME_SLOT + 5;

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
  out[COL_PENCIL] = pencilColor(background);
  out[COL_PENCIL_BODY] = PENCIL_BODY;
  return out;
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

/** How thick a hint's ring round an edge is. */
const ringThickness = (ts: number): number =>
  Math.max(2, Math.round(lineThickness(ts) * 0.8));

/** The point `t` of the way from `a` to `b`. */
const along = (a: Point, b: Point, t: number): Point => ({
  x: Math.round(a.x + (b.x - a.x) * t),
  y: Math.round(a.y + (b.y - a.y) * t),
});

/** Where the pill round the edge from `a` to `b` goes: along its middle half
 * or, where a number crowds that, slid along the edge, shortened or widened
 * a pixel or two until it keeps clear of every one. Each of these lies along
 * the edge alone, so names the same edge. */
function edgeRingBox(
  a: Point,
  b: Point,
  ts: number,
  texts: readonly Rect[],
  room: Rect,
): { box: Rect; clear: RingClear } {
  const thickness = ringThickness(ts);
  // Never so near the line that the stroke leaves no room for it inside.
  const pad = Math.max(Math.round(0.12 * ts), thickness + lineThickness(ts) + 1);
  const shape = (start: number, length: number, grow: number) => {
    const p = along(a, b, start);
    const q = along(a, b, start + length);
    const box = {
      x: Math.min(p.x, q.x) - pad - grow,
      y: Math.min(p.y, q.y) - pad - grow,
      w: Math.abs(p.x - q.x) + 2 * (pad + grow),
      h: Math.abs(p.y - q.y) + 2 * (pad + grow),
    };
    return { box, clear: { enclose: [], avoid: texts } };
  };
  for (let tenths = 5; tenths >= 3; tenths--) {
    const length = tenths / 10;
    const slack = (1 - length) / 2;
    for (let off = 0; off <= slack + 1e-9; off += 0.05)
      for (const start of off === 0 ? [slack] : [slack - off, slack + off])
        for (let grow = 0; grow <= 3; grow++) {
          const got = shape(start, length, grow);
          if (ringFits(got.box, got.clear, thickness, room) !== null) return got;
        }
  }
  // Nothing clears: `drawRing` says so.
  return shape(0.25, 0.5, 0);
}

/** The ring round an edge a step decides, with the edge drawn inside as it
 * must become: solid for a line, broken for one ruled out, so the two read
 * apart without their color. */
function drawEdgeRing(
  dr: GameDrawing,
  [a, b]: readonly [Point, Point],
  line: boolean,
  ts: number,
  texts: readonly Rect[],
  room: Rect,
): void {
  const thickness = lineThickness(ts);
  const { box, clear } = edgeRingBox(a, b, ts, texts, room);
  dr.drawRing(box, clear, ringThickness(ts), {
    room,
    inside: (ink) => {
      if (line) {
        dr.drawLine(a, b, ink, thickness);
        return;
      }
      for (let k = 0; k < 4; k++) {
        const t = 0.05 + k * 0.25;
        dr.drawLine(along(a, b, t), along(a, b, t + 0.15), ink, thickness);
      }
    },
  });
}

/** What a step reasons from, drawn under the edges and the numbers, which
 * stay legible over it: a band under each edge it cites, an outline inside
 * each face it counts, and a ring under each dot it names. */
function drawOutlines(dr: GameDrawing, g: Grid, ts: number, marks: StepMarks): void {
  const dot = (d: GridDot): Point => tilingPoint(g, ts, d.x, d.y);
  const band = Math.max(2, Math.round(2 * lineThickness(ts)));
  for (const { x: e } of [
    ...marks.of("outline", SIDE),
    ...marks.of("outline", ASKED_EDGE),
  ])
    dr.drawLine(dot(g.edges[e].dot1), dot(g.edges[e].dot2), COL_HINT_OUTLINE, band);
  for (const { x } of marks.of("outline", FACE)) {
    const f = g.faces[x];
    gridFindIncenter(f);
    strokeScaledPolygon(
      dr,
      f.dots.flatMap((d) => (d === null ? [] : [dot(d)])),
      tilingPoint(g, ts, f.ix, f.iy),
      0.8,
      COL_HINT_OUTLINE,
      Math.max(2, Math.round(lineThickness(ts) * 0.7)),
    );
  }
  const outer = dotRingRadius(ts);
  for (const { x } of marks.of("outline", CELL)) {
    const p = dot(g.dots[x]);
    dr.drawCircle(p, outer, COL_HINT_OUTLINE, COL_HINT_OUTLINE);
    dr.drawCircle(p, outer - ringThickness(ts), COL_BACKGROUND, COL_BACKGROUND);
  }
}

/** How thick an edge of `color` is drawn. A lit edge is wider than a set
 * one: at a line's width the flash does not read as lit. */
function phaseThickness(color: number, ts: number): number {
  if (color === COL_RULED_OUT) return faintThickness(ts);
  if (color === COL_FLASH || color === COL_FLASH_LEAD) return 2 * lineThickness(ts);
  return lineThickness(ts);
}

/** The mistakes a check found, by what each is on. */
function mistakesOn(mistakes: FillFrame<unknown>["mistakes"]): {
  readonly edges: Set<number>;
  readonly corners: Set<number>;
  readonly pairs: Set<number>;
} {
  const on = {
    edges: new Set<number>(),
    corners: new Set<number>(),
    pairs: new Set<number>(),
  };
  for (const m of mistakes ?? [])
    if (m.kind === "value") on.edges.add(m.cell);
    else if (m.kind === "corner") on.corners.add(m.cell);
    else if (m.kind === "pair") on.pairs.add(m.cell);
  return on;
}

/** Every edge, under the color it is drawn in: a line a rule breaks or a
 * check found wrong in the error color, and a winning loop's lines in the
 * flash's tone as it travels round. */
function edgePhases(
  g: Grid,
  live: ReturnType<typeof liveErrors>,
  values: ArrayLike<number>,
  lined: (e: number) => boolean,
  wrong: ReadonlySet<number>,
  flash: FillFrame<unknown>["flash"],
): Map<number, number[]> {
  const broken = Uint8Array.from(live.at);
  for (const [x, y] of live.pairs) broken[x] = broken[y] = 1;
  const around = flash.winning ? loopOrder(g, lined) : null;
  const colorOf = (e: number): number => {
    if (broken[e] && lined(e)) return COL_ERROR;
    if (values[e] === 0) return COL_OPEN;
    if (!lined(e)) return COL_RULED_OUT;
    if (wrong.has(e)) return COL_ERROR;
    const tone = around !== null && around[e] >= 0 ? flash.win(around[e]) : WIN_NONE;
    return tone === WIN_NONE ? COL_LINE : winSlot(tone);
  };
  const phases = new Map<number, number[]>(PHASES.map((c) => [c, []]));
  for (let e = 0; e < g.numEdges; e++) phases.get(colorOf(e))?.push(e);
  return phases;
}

/** The run of lines under the pointer, the edge the keyboard is at and the
 * edge notes mode has pinned, haloed under the edges so each edge's own color
 * reads on top. */
function drawHalos(
  dr: GameDrawing,
  g: Grid,
  ts: number,
  ui: FillFrame<unknown>["ui"],
  edges: {
    readonly ends: (e: number) => [Point, Point];
    readonly lined: (e: number) => boolean;
  },
  cursorEdge: number,
): void {
  const { ends, lined } = edges;
  const halo = 3 * lineThickness(ts);
  for (const e of lineRun(g, tilingUi.of(ui).hoverEdge, lined))
    dr.drawLine(...ends(e), COL_CURSOR, halo);
  if (cursorEdge >= 0) dr.drawLine(...ends(cursorEdge), COL_CURSOR, halo);
  const pin = ui.pencilMode === true ? (ui.pin ?? null) : null;
  if (pin !== null) dr.drawLine(...ends(pin), COL_PENCIL, halo);
}

/**
 * Where each pair's sign is drawn, the player's together with the one a step
 * places on the pair it rings. The signs are laid clear of `texts` and the
 * corner notes' bands; when the ringed sign's ring would not fit, they are
 * laid again with that one placed first.
 */
function layPairs(
  on: Drawn,
  b: FillBoard<unknown>,
  ringedPair: number | null,
  placedSign: number | null,
  texts: readonly Rect[],
  canvas: Rect,
): {
  readonly laid: PairDrawn[];
  readonly keys: number[];
  readonly ringed: number;
  readonly clearOfPair: Rect[];
} {
  const shownPairs = new Map(b.pairs ?? []);
  if (ringedPair !== null && placedSign !== null)
    shownPairs.set(ringedPair, placedSign);
  const keys = [...shownPairs.keys()].sort((x, y) => x - y);
  const ringed = keys.indexOf(ringedPair ?? -1);
  /** Every text but the sign of the pair ringed. */
  const besides = (signs: readonly PairDrawn[]): Rect[] => [
    ...texts,
    ...signs.flatMap((p, k) =>
      k === ringed ? [] : [textBox(p.at, signOptions(on.ts), p.sign)],
    ),
  ];
  const bands = [...(b.corners ?? [])].flatMap((mask, angle) =>
    mask === 0 ? [] : [cornerBox(on, angle)],
  );
  let laid = placePairs(on, shownPairs, texts, bands);
  if (
    ringed >= 0 &&
    !pairRingFits(on, laid[ringed], ringThickness(on.ts), besides(laid), canvas)
  )
    laid = placePairs(on, shownPairs, texts, bands, keys[ringed]);
  return { laid, keys, ringed, clearOfPair: besides(laid) };
}

/** Draw a frame's corner notes and the connectors of its pairs, and lay the
 * pairs' signs, which are written over the edges later: their boxes join
 * `texts`, which a ring keeps off. */
function drawFrameNotes<C extends Clues<C>>(
  dr: GameDrawing,
  on: Drawn,
  b: FillBoard<C>,
  {
    marks,
    wrongs,
    placedSign,
    texts,
    canvas,
  }: {
    marks: StepMarks;
    wrongs: ReturnType<typeof mistakesOn>;
    /** The sign of the pair note the step places, if it places one. */
    placedSign: number | null;
    texts: Rect[];
    canvas: Rect;
  },
) {
  // A note the step reasons from is redrawn in the evidence color.
  const citedCorners = new Set(marks.of("outline", CORNER).map((p) => p.x));
  const citedPairs = new Set(marks.of("outline", PAIR).map((p) => p.x));
  const noteColor = (wrongNote: boolean, cited: boolean): number =>
    wrongNote ? COL_ERROR : cited ? COL_HINT_OUTLINE : COL_PENCIL;
  b.corners?.forEach((mask, angle) => {
    if (mask !== 0)
      drawCorner(
        dr,
        on,
        angle,
        mask,
        noteColor(wrongs.corners.has(angle), citedCorners.has(angle)),
      );
  });
  const ringedPair = marks.of("ring", PAIR)[0]?.x ?? null;
  const { laid, keys, ringed, clearOfPair } = layPairs(
    on,
    b,
    ringedPair,
    placedSign,
    texts,
    canvas,
  );
  const pairColor = (k: number): number =>
    noteColor(wrongs.pairs.has(keys[k]), citedPairs.has(keys[k]));
  laid.forEach((p, k) => {
    texts.push(textBox(p.at, signOptions(on.ts), p.sign));
    if (keys[k] !== ringedPair) drawConnector(dr, on, p, pairColor(k));
  });
  return { laid, keys, ringed, clearOfPair, ringedPair, pairColor };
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
      const scene = tilingScene(module, deal, play, dr, ds.tileSize, frame.state);
      const under = drawUnderNotes(scene, frame, rules);
      drawOverNotes(scene, frame, play, under);
      dr.drawUpdate(scene.canvas);
    },
  };
}

/** What a frame of a board on a tiling is drawn on: its grid, its canvas and
 * where its dots and edges lie there. */
function tilingScene<C extends Clues<C>>(
  module: FillRenderModule<C>,
  deal: FillDeal,
  play: FillPlay,
  dr: GameDrawing,
  ts: number,
  b: FillBoard<C>,
) {
  const g = gridOf(b);
  const dot = (d: GridDot): Point => tilingPoint(g, ts, d.x, d.y);
  // The whole canvas as it was sized, which a trimmed patch falls short of. A
  // board's size settings are among what it was dealt.
  const sizes = b.dealt as unknown as Readonly<Record<string, number>>;
  const size = canvasSize(deal, { w: b.w, h: b.h, diff: 0, sizes }, ts);
  return {
    dr,
    g,
    ts,
    dot,
    ends: (e: number): [Point, Point] => [dot(g.edges[e].dot1), dot(g.edges[e].dot2)],
    lined: (e: number): boolean => isLineValue(play, b.values[e]),
    canvas: { x: 0, y: 0, ...size },
    // Every number the frame shows, which a ring and a pair's sign keep off.
    numbers: faceClues(module, b).map((c) => {
      const f = g.faces[c.face];
      gridFindIncenter(f);
      const at = tilingPoint(g, ts, f.ix, f.iy);
      return { ...c, at, text: clueDrawn(deal, c.kind, c.value) };
    }),
    on: { g, sp: spaceOf(module, b), ts } as Drawn,
  };
}

type TilingScene = ReturnType<typeof tilingScene>;

/** Draws the frame up to its notes: the canvas, the halos, the outlines and
 * the notes. Returns what the rest of the frame is drawn by. */
function drawUnderNotes<C extends Clues<C>>(
  scene: TilingScene,
  frame: FillFrame<C>,
  rules: ReturnType<typeof rulesOf<C>>,
) {
  const { dr, g, ts, ends, lined, canvas } = scene;
  const { state: b, ui, flash, mistakes } = frame;
  dr.drawRect(canvas, COL_BACKGROUND);
  const wrongs = mistakesOn(mistakes);
  const phases = edgePhases(
    g,
    liveErrors(rules, b),
    b.values,
    lined,
    wrongs.edges,
    flash,
  );
  // The run of lines under the pointer and the edge the keyboard is at,
  // haloed under the edges so each edge's own color reads on top.
  const cursor = ui.cursor.visible ? tilingUi.of(ui).dotCursor : null;
  drawHalos(dr, g, ts, ui, { ends, lined }, cursor?.edge ?? -1);
  const marks = stepMarks(frame.hint);
  drawOutlines(dr, g, ts, marks);
  const options: DrawTextOptions = glyphFont(Math.floor(ts / 2));
  const texts: Rect[] = scene.numbers.map((c) => textBox(c.at, options, c.text));
  // The note a step places is drawn in its ring, off its move, where the
  // words ring it; a pair's sign is placed along with the player's.
  const move = frame.hint?.move;
  const placing = move !== undefined && !("type" in move) ? move : null;
  const notes = drawFrameNotes(dr, scene.on, b, {
    marks,
    wrongs,
    placedSign: placing?.pair?.[1] ?? null,
    texts,
    canvas,
  });
  return { wrong: wrongs.edges, phases, cursor, marks, options, texts, placing, notes };
}

/** Draws the frame from its notes up: the numbers, the edges, the rings, the
 * signs and the dots. */
function drawOverNotes<C extends Clues<C>>(
  scene: TilingScene,
  frame: FillFrame<C>,
  play: FillPlay,
  under: ReturnType<typeof drawUnderNotes<C>>,
): void {
  const { dr, ts, ends, canvas, on } = scene;
  const { state: b, ui } = frame;
  const { cursor, marks, texts, placing } = under;
  const { laid, keys, ringed, clearOfPair, ringedPair, pairColor } = under.notes;
  drawNotePreviews(dr, on, ui, cursor);
  for (const c of scene.numbers) {
    const color = c.broken ? COL_ERROR : c.met ? COL_SATISFIED : COL_LINE;
    dr.drawText(c.at, under.options, color, c.text);
  }
  drawPhases(dr, under.phases, ends, ts, tilingUi.of(ui).ruledOutShown);
  // Drawn whether or not ruled-out edges are shown: a mistake is never hidden
  // by a preference.
  for (const e of under.wrong)
    if (b.values[e] !== 0 && !scene.lined(e)) drawMistakenCross(dr, ...ends(e), ts);
  // Over the edges, so what each ring holds reads on top of the edge's own
  // line.
  for (const { x: e, value } of marks.of("ring", ASKED_EDGE))
    drawEdgeRing(dr, ends(e), isLineValue(play, value), ts, texts, canvas);
  drawCornerRings(dr, on, marks, placing?.corner?.[1] ?? null, texts, canvas);
  if (ringed >= 0)
    drawPairRing(dr, on, laid[ringed], ringThickness(ts), clearOfPair, canvas);
  // Over every edge and ring, so a sign is never crossed out.
  laid.forEach((p, k) => {
    if (keys[k] !== ringedPair)
      dr.drawText(p.at, signOptions(ts), pairColor(k), p.sign);
  });
  drawDots(dr, scene.g, ts, cursor, scene.dot);
  // Drawn each frame: the frame has just painted over it.
  if (ui.pencilMode === true) {
    const box = pencilIndicatorBox(canvas, ts);
    drawPencilGlyph(dr, box.x, box.y, box.size, COL_PENCIL_BODY, COL_LINE);
  }
}

/** Each phase's edges in its color, in the order of {@link PHASES}; the
 * ruled-out ones only where `ruledOut` shows them. */
function drawPhases(
  dr: GameDrawing,
  phases: ReadonlyMap<number, readonly number[]>,
  ends: (e: number) => [Point, Point],
  ts: number,
  ruledOut: boolean,
): void {
  for (const color of PHASES) {
    if (color === COL_RULED_OUT && !ruledOut) continue;
    const thickness = phaseThickness(color, ts);
    for (const e of phases.get(color) ?? []) dr.drawLine(...ends(e), color, thickness);
  }
}

/** Notes mode's previews: the corner Enter would note, and the pair a drag is
 * drawing out. */
function drawNotePreviews(
  dr: GameDrawing,
  on: Drawn,
  ui: FillUi,
  cursor: DotCursor | null,
): void {
  if (ui.pencilMode === true && cursor !== null) {
    const angle = cursorCorner(on.sp, cursor);
    if (angle !== null) drawCorner(dr, on, angle, 0, COL_CURSOR);
  }
  const drag = tilingUi.of(ui).noteDrag;
  if (drag?.dragged === true && drag.from !== null)
    drawPairDrag(dr, on, drag.from, drag.at, COL_PENCIL);
}

/** The rings of a corner note the step places, `mask` its sides. */
function drawCornerRings(
  dr: GameDrawing,
  on: Drawn,
  marks: StepMarks,
  mask: number | null,
  texts: readonly Rect[],
  canvas: Rect,
): void {
  if (mask === null) return;
  for (const { x: angle } of marks.of("ring", CORNER))
    drawCornerRing(dr, on, { angle, mask }, ringThickness(on.ts), texts, canvas);
}

/** The dots, the cursor's under its own and larger than one. */
function drawDots(
  dr: GameDrawing,
  g: Grid,
  ts: number,
  cursor: DotCursor | null,
  dot: (d: GridDot) => Point,
): void {
  if (cursor !== null) {
    const r = clamp(2 * dotRadius(ts) + 2, 4, 9);
    dr.drawCircle(dot(g.dots[cursor.dot]), r, COL_CURSOR, COL_CURSOR);
  }
  for (const d of g.dots) dr.drawCircle(dot(d), dotRadius(ts), COL_LINE, COL_LINE);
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
