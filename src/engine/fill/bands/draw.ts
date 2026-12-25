/**
 * A board of rubber bands (`play.bands`): each line a strip with a dark edge,
 * painted from the lowest up, so that where two cross the one on top runs
 * whole over the other. A line not painted is hollow; a painted one is pale in
 * its color, since two pieces in two colors may yet be one band, and whole in it
 * once its band is closed. Each wears its color's symbol where it shows
 * plainest, so that no two are told apart by hue alone. A peg covers the ends of its lines, which
 * would show which goes on into which, and beside it no two of them overlap
 * (`stripOf`).
 *
 * Lines run anywhere across the board, so every frame is painted whole.
 */

import { between } from "../../board/plane.ts";
import { COL_CURSOR, COL_ERROR, COL_HINT_OUTLINE } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import { hatchPeriod } from "../../render/hatch.ts";
import { liveErrors } from "../../render/live-errors.ts";
import { NOTHING_TO_CLEAR } from "../../render/ring.ts";
import { drawSymbol } from "../../render/symbols.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { sweepRanks, WIN_NONE, winSlot } from "../../render/win-wave.ts";
import type { LaidLines } from "../../solve/describe-runtime.ts";
import { rulesOf } from "../answer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { FACE } from "../marks.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillFrame, FillRender } from "../render.ts";
import {
  closedBands,
  colorsOf,
  JOINED,
  layingOrder,
  linesOf,
  pairOf,
  spaceOfBands,
} from "./bands.ts";
import { type BandsLayout, bandsLayout, shownPoint, stripOf } from "./geometry.ts";
import { dragColors } from "./input.ts";
import {
  bandsPalette,
  COL_BAND,
  COL_BOARD,
  COL_EDGE,
  COL_HOLLOW,
  COL_OPEN,
  COL_PEG,
  COL_SYMBOL,
  placeOf,
} from "./palette.ts";

const PREFERRED_TILE_SIZE = 72;

/** What every part of one frame is painted from. */
interface BandsScene {
  readonly dr: GameDrawing;
  readonly on: BandsLayout;
  readonly l: LaidLines;
  readonly w: number;
  readonly ts: number;
  /** Each line's body and its edge, as palette slots, and how far the edge
   * reaches past the body, in pixels. */
  readonly body: readonly number[];
  readonly edge: readonly number[];
  readonly rim: readonly number[];
  /** How much wider than at rest each line is drawn, in pixels. */
  readonly swell: readonly number[];
  /** The line selected, which a halo runs round, -1 for none. */
  readonly selected: number;
}

/** How far the selected line's halo reaches past its edge, in pixels. */
const HALO = 4;

/** The lines from the lowest up, each its edge and then its body; an outlined
 * one's outline runs round its edge. */
function paintLines(s: BandsScene): void {
  const { dr, on, l, w } = s;
  for (const c of layingOrder(l) ?? []) {
    const half = (on.width + s.swell[c]) / 2;
    const strip = (reach: number, color: number) =>
      dr.drawPolygon(stripOf(on, l, w, c, reach), color, color);
    if (c === s.selected) strip(half + s.rim[c] + HALO, COL_CURSOR);
    if (s.rim[c] > 1) strip(half + s.rim[c], s.edge[c]);
    // A polygon's own outline is half a pixel past it.
    strip(half + 0.5, COL_EDGE);
    strip(half - 0.5, s.body[c]);
  }
}

/** The pegs that lines go to where `lined`, and else the rest. */
function paintPegs({ dr, on }: BandsScene, b: FillBoard, lined: boolean): void {
  const r = lined ? on.pegRadius : on.bareRadius;
  for (const [p, lines] of spaceOfBands(b).faceCells.entries())
    if (lines.length > 0 === lined) dr.drawCircle(on.peg(p), r, COL_PEG, COL_PEG);
}

/** Each painted line's symbol, on a disc of its color where it shows
 * plainest. */
function paintSymbols(s: BandsScene, worn: Uint8Array): void {
  const { dr, on, l, w, ts } = s;
  const r = Math.max(4, Math.round(ts * 0.12));
  for (const [c, k] of worn.entries()) {
    if (k === 0) continue;
    const at = shownPoint(on, l, w, c);
    dr.drawCircle(at, r, COL_BAND + placeOf(k), s.edge[c]);
    drawSymbol(dr, placeOf(k), at, r * 0.62, COL_SYMBOL + placeOf(k));
  }
}

/** The lines the board marks in error: those a check found wrongly painted, and
 * each two of one color whose band breaks a rule. */
function wrongLines(
  rules: ReturnType<typeof rulesOf>,
  b: FillBoard,
  mistakes: FillFrame["mistakes"] = [],
): Set<number> {
  const out = new Set(mistakes.map((m) => m.cell));
  const sp = spaceOfBands(b);
  for (const es of [...liveErrors(rules, b).byRule.values()].flat())
    for (const e of es)
      if (b.values[e] === JOINED) for (const c of pairOf(sp, e)) out.add(c);
  return out;
}

/** The step's stripes on line `c`: squares of them along it, side by side. */
function paintStripes({ dr, on, l, ts }: BandsScene, c: number): void {
  const [p, q] = [on.peg(l.a[c]), on.peg(l.b[c])];
  const side = Math.round(on.width * 1.2);
  const [dx, dy] = [q.x - p.x, q.y - p.y];
  const n = Math.floor(Math.max(Math.abs(dx), Math.abs(dy)) / side);
  for (let k = 1; k < n; k++) {
    const at = between(p, q, k / n);
    const box = { x: Math.round(at.x - side / 2), y: Math.round(at.y - side / 2) };
    dr.drawHatch({ ...box, w: side, h: side }, hatchPeriod(ts));
  }
}

/** The step's rings, each round its line where it shows plainest, and its
 * outline round a peg. */
function paintMarks(s: BandsScene, marks: ReturnType<typeof stepMarks>): void {
  const { dr, on, l, w, ts } = s;
  const half = Math.round(ts * 0.18);
  for (const { x: c } of marks.of("ring", CELL)) {
    const at = shownPoint(on, l, w, c);
    const box = { x: at.x - half, y: at.y - half, w: 2 * half, h: 2 * half };
    dr.drawRing(box, NOTHING_TO_CLEAR, 3);
  }
  for (const { x: c } of marks.of("stripes", CELL)) paintStripes(s, c);
  for (const { x: p } of marks.of("outline", FACE))
    for (const d of [3, 4, 5])
      dr.drawCircle(on.peg(p), on.pegRadius + d, -1, COL_HINT_OUTLINE);
}

function redrawBands(
  rules: ReturnType<typeof rulesOf>,
  dr: GameDrawing,
  ts: number,
  frame: FillFrame,
): void {
  const { state: b, ui, flash, hint, mistakes } = frame;
  const on = bandsLayout(b, ts);
  const l = linesOf(b.dealt);
  const worn = dragColors(b, ui) ?? colorsOf(b);
  const wrong = wrongLines(rules, b, mistakes);
  const marks = stepMarks(hint);
  const outlined = new Set(marks.of("outline", CELL).map((p) => p.x));
  const rank = sweepRanks(
    l.a.map((_, c) => between(on.peg(l.a[c]), on.peg(l.b[c]), 0.5)),
  );
  const lines = [...worn.keys()];
  const closed = new Set(closedBands(spaceOfBands(b), worn).flat());
  const lit = lines.map((c) => flash.win(rank[c]));
  const bodyOf = (c: number): number => {
    if (lit[c] !== WIN_NONE) return winSlot(lit[c]);
    if (worn[c] === 0) return COL_HOLLOW;
    return (closed.has(c) ? COL_BAND : COL_OPEN) + placeOf(worn[c]);
  };
  const s: BandsScene = {
    dr,
    on,
    l,
    w: b.w,
    ts,
    body: lines.map(bodyOf),
    // A lit line swells, since a band may be painted in the flash's own color.
    swell: lines.map((c) => (lit[c] === WIN_NONE ? 0 : 4)),
    edge: lines.map((c) =>
      outlined.has(c) ? COL_HINT_OUTLINE : wrong.has(c) ? COL_ERROR : COL_EDGE,
    ),
    rim: lines.map((c) => (outlined.has(c) ? 5 : wrong.has(c) ? 4 : 1)),
    selected: ui.cursor.visible ? ui.cursor.x : -1,
  };
  const board = { x: 0, y: 0, ...on.size };
  dr.drawRect(board, COL_BOARD);
  paintPegs(s, b, false);
  paintLines(s);
  paintPegs(s, b, true);
  paintSymbols(s, worn);
  paintMarks(s, marks);
  dr.drawUpdate(board);
}

export function bandsRender(module: FillModule): FillRender {
  const rules = rulesOf(module);
  return {
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: () => 0,
    gap: () => 0,
    computeSize: (p, ts) => bandsLayout(p, ts).size,
    colors: bandsPalette,
    newDrawState: (_, tileSize) => bareDrawState(tileSize, new TileCache(0)),
    ...NO_MARGINS,
    keySwatch: () => null,
    redraw: (dr, ds, frame) => redrawBands(rules, dr, ds.tileSize, frame),
  };
}
