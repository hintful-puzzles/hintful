/**
 * The hint pass: what a step's marks put in the tiles' hint words, and what
 * it draws over the tiles. A ring round each cell it decides, a link's two
 * cells one pill with the link inside, an edge's pill with its value inside,
 * an outline round the cells it reasons from, the line it counts along
 * striped, and the clue it counts with recolored. Its rings, the link rings
 * and the edge rings are sites (`sites/hint-rings.ts`, `sites/link-rings.ts`,
 * `sites/edge-rings.ts`), after the tiles.
 */

import { COL_HINT_OUTLINE } from "../../color/roles.ts";
import { CELL, NOTE, type StepMarks, stepMarks } from "../../contract/hint-words.ts";
import { need } from "../../contract/need.ts";
import type { Point, Rect } from "../../contract/types.ts";
import {
  type HintMarkStyle,
  type MarkCell,
  MarkOutlines,
} from "../../render/hint-mark.ts";
import { topFace } from "../../render/raised.ts";
import { wallHalf } from "../../render/region-walls.ts";
import { NOTHING_TO_CLEAR, type RingClear, textBox } from "../../render/ring.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import {
  elementAtPoint,
  pointOfElement,
  squareAtPoint,
  squaresOfEdge,
} from "../edge-target.ts";
import {
  AIM,
  ASKED_CELL,
  ASKED_EDGE,
  type AskedEdge,
  CENTER,
  type FillAim,
  type FillLink,
  LINK,
  SIDE,
} from "../marks.ts";
import type { FillFrame, GridDrawState } from "../render.ts";
import { marksSort } from "../solving.ts";
import type { CellLayout } from "./cell-text.ts";
import { numberText } from "./geometry.ts";
import { ballsOf, emptyIn } from "./layers/empty.ts";
import { featureTexts } from "./layers/features.ts";
import { notesIn } from "./layers/notes.ts";
import { clueBox, shownClue } from "./layers/numbers.ts";
import { labelsOf } from "./layers/part-clues.ts";
import { wallsAt } from "./layers/surface.ts";
import type { FillSetup } from "./setup.ts";
import {
  BALL,
  BLOCK_SHIFT,
  dirTo,
  HINT_AIM,
  HINT_CENTER,
  HINT_LINE,
  HINT_LINK_SHIFT,
  HINT_NUMBER,
  HINT_PRIMARY,
  HINT_SECONDARY,
  HINT_SIDE_SHIFT,
} from "./tile-word.ts";

/** What the hint pass gives the tiles and the sites after them. */
export interface HintPass {
  readonly marks: StepMarks;
  /** Cell `(x, y)`'s hint word. */
  hintWord(x: number, y: number): number;
  /** The striped line, rows then columns, where the stripes lie along one;
   * `-1` where they do not. */
  readonly stripedLine: number;
  /** The cells ringed apart from a link's pill, and the area outlined. */
  readonly unlinked: readonly MarkCell[];
  readonly area: readonly MarkCell[];
  readonly markStyle: HintMarkStyle;
  /** The links a step asks for, each with whether one pill goes round both
   * its cells. */
  readonly askedLinks: readonly FillLink[];
  whole(l: FillLink): boolean;
  /** The arrows a step asks for, where the marks are aimed at centers. */
  readonly askedAims: readonly FillAim[];
  /** On an answer on the edges, the edges a step asks a value of. */
  readonly askedEdges: readonly AskedEdge[];
  /** The squares a step asks an extra's mark of, with the mark. */
  readonly askedSquares: readonly (MarkCell & { readonly value: number })[];
  /** Where a step rings squares of both the answer's values, each with the one
   * it asks, whose piece its ring holds: with one ring for both, "this square"
   * points as much at the other's. Empty for a step of one value. */
  readonly askedPieces: readonly (MarkCell & { readonly value: number })[];
  /** The sides a step reasons from, by edge, where an extra's marks are drawn
   * across them (`DrawnExtra.outlinesSides`). */
  readonly ownSides: ReadonlySet<number>;
}

/** Whether value `v` is drawn as a piece: the player draws pictures, or it is
 * a value only the deal places, a piece whatever the preference. */
const isPiece = (cx: FillSetup, v: number, pictured: boolean) =>
  pictured || (cx.typed && cx.play.given?.[v] !== undefined);

/** The text cell `(x, y)` shows, for a hint's ring to keep inside it: on a
 * board of numbers its numeral, or its notes; else the number written on
 * it. Drawn as pictures (`pictured`), a value and a note are pieces, which
 * the ring goes round the cell over, as it does any piece. */
function cellText(
  cx: FillSetup,
  lay: CellLayout,
  b: FillBoard,
  ds: GridDrawState,
  [x, y]: readonly [number, number],
  pictured: boolean,
): RingClear {
  const { w, h } = b;
  if (x < 0 || y < 0 || x >= w || y >= h) return NOTHING_TO_CLEAR;
  const ts = ds.tileSize;
  const at = y * w + x;
  const walls = wallsAt(cx, ds, b, x, y);
  const tile: [number, number] = [lay.cellX(x, y, h, ts), lay.coord(y, ts)];
  // A part's clue is kept outside the ring, which goes round what the
  // cell holds below it.
  const label = cx.labeledOn(b) ? (labelsOf(cx, b).get(at) ?? null) : null;
  const avoid: Rect[] = [];
  if (label !== null) {
    const t = lay.labelText(ts, [x, y, h], walls, label.text);
    avoid.push(textBox(t.origin, t.options, label.text));
  }
  const enclosing = (enclose: RingClear["enclose"]): RingClear => ({
    enclose,
    avoid,
  });
  // A square of features draws its notes and its value as letters in its
  // slots: the ring goes round every slot's letter, drawn or not, so it is
  // one size whatever the square holds.
  const features = cx.features;
  if (features !== null)
    return enclosing(
      featureTexts(
        lay.featureSlots(ts, [x, y, h], walls, features.names.length),
        lay.markBand(ts, [x, y, h], walls),
      ).map(({ origin, options }, k) => textBox(origin, options, features.names[k])),
    );
  const v = b.values[at];
  const glyph = cx.glyphOf(b);
  if (lay.f.threeD && v !== 0) {
    const face = topFace({ x: tile[0], y: tile[1], w: ts, h: ts }, v, lay.f.top);
    const t = numberText(ts, face.x, face.y);
    return enclosing([textBox(t.origin, t.options, glyph(v))]);
  }
  if (v !== 0 && isPiece(cx, v, pictured)) return enclosing([]);
  if (cx.typed && v !== 0) {
    const t = lay.valueText(ts, [x, y, h], walls, ...tile);
    return enclosing([textBox(t.origin, t.options, glyph(v))]);
  }
  const noted = notesIn(b.pencil?.[at] ?? 0);
  if (pictured && noted.length > 0) return enclosing([]);
  if (noted.length > 0)
    return enclosing(
      lay
        .noteSlots(
          ts,
          [x, y, h],
          walls,
          noted.length,
          (ballsOf(cx, b, emptyIn(cx, b))[at] & BALL) !== 0,
        )
        .map(({ origin, options }, j) => textBox(origin, options, glyph(noted[j]))),
    );
  const clue = shownClue(cx, b, at, v, true);
  if (clue === null) return avoid.length === 0 ? NOTHING_TO_CLEAR : enclosing([]);
  return enclosing([clueBox(lay, ts, [x, y, h], walls, tile, clue)]);
}

/**
 * On an answer on the edges whose walls divide the board into regions, the
 * rectangles of squares a step decides whole: once its edges `asked` are
 * placed on `b`, every edge inside one is none and every side of it on the
 * board a wall, and every edge the step asks that touches it is one of
 * those, two at least, so a step that asks one edge of a region otherwise
 * decided is still ringed edge by edge. Each with its squares and the edges
 * it takes.
 */
function decidedRectangles(
  cx: FillSetup,
  b: FillBoard,
  asked: readonly AskedEdge[],
): { cells: MarkCell[]; edges: AskedEdge[] }[] {
  // Only where the walls divide the board into regions (`closed`): a loop's
  // rectangle of lines is no region.
  const { edges: values, module } = cx;
  if (asked.length < 2 || values === null || module.oneRegion === undefined) return [];
  const { primary: wall, secondary: none } = values;
  const sp = spaceOf(module, b);
  const { w, h } = b;
  const byPoint = new Map(asked.map((e) => [`${e.x},${e.y}`, e]));
  /** The value at half-grid point `(px, py)` once the step is placed. */
  const after = (px: number, py: number): number =>
    byPoint.get(`${px},${py}`)?.value ?? b.values[elementAtPoint(sp, { x: px, y: py })];
  const out: { cells: MarkCell[]; edges: AskedEdge[] }[] = [];
  for (const group of touchedGroups(sp, b, asked, (pt) => after(pt.x, pt.y) === none)) {
    const xs = group.map((c) => c % w);
    const ys = group.map((c) => Math.floor(c / w));
    const [x0, x1, y0, y1] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    const { inside, sides } = rectangleEdges(x0, x1, y0, y1, w, h);
    const at = (k: string) => k.split(",").map(Number) as [number, number];
    const own = new Set([...inside, ...sides]);
    const edges = asked.filter((e) => own.has(`${e.x},${e.y}`));
    const whole =
      (x1 - x0 + 1) * (y1 - y0 + 1) === group.length &&
      inside.every((k) => after(...at(k)) === none) &&
      sides.every((k) => after(...at(k)) === wall) &&
      edges.length >= 2 &&
      asked.every((e) => {
        const [p, q] = squaresOfEdge(e);
        const touches = [p, q].some(
          (s) => s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1,
        );
        return !touches || own.has(`${e.x},${e.y}`);
      });
    if (!whole) continue;
    const cells: MarkCell[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push({ x, y });
    out.push({ cells, edges });
  }
  return out;
}

/** The squares the edges open (`open`, at an edge's half-grid point) join,
 * grouped, of those an edge of `asked` touches. */
function touchedGroups(
  sp: GridSpace,
  b: { w: number; h: number },
  asked: readonly AskedEdge[],
  open: (pt: Point) => boolean,
): Iterable<number[]> {
  const { w, h } = b;
  const parent = Int32Array.from({ length: w * h }, (_, i) => i);
  const root = (c: number): number => {
    while (parent[c] !== c) c = parent[c] = parent[parent[c]];
    return c;
  };
  for (const e of sp.edges) {
    const pt = pointOfElement(sp, e);
    if (!open(pt)) continue;
    const [p, q] = squaresOfEdge(pt).map((s) => s.y * w + s.x);
    parent[root(p)] = root(q);
  }
  const touched = new Set(
    asked.flatMap((e) => squaresOfEdge(e).map((s) => root(s.y * w + s.x))),
  );
  const all = [...Array(w * h).keys()];
  const groups = new Map<number, number[]>();
  for (const c of all)
    if (touched.has(root(c))) groups.set(root(c), [...(groups.get(root(c)) ?? []), c]);
  return groups.values();
}

/** Each edge of the rectangle of squares from `(x0, y0)` to `(x1, y1)` on a
 * `w` by `h` board, by its half-grid point, inside it or a side of it on the
 * board. */
function rectangleEdges(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  w: number,
  h: number,
): { inside: string[]; sides: string[] } {
  const inside: string[] = [];
  const sides: string[] = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (x < x1) inside.push(`${2 * x + 2},${2 * y + 1}`);
      if (y < y1) inside.push(`${2 * x + 1},${2 * y + 2}`);
    }
  for (let x = x0; x <= x1; x++) {
    if (y0 > 0) sides.push(`${2 * x + 1},${2 * y0}`);
    if (y1 < h - 1) sides.push(`${2 * x + 1},${2 * y1 + 2}`);
  }
  for (let y = y0; y <= y1; y++) {
    if (x0 > 0) sides.push(`${2 * x0},${2 * y + 1}`);
    if (x1 < w - 1) sides.push(`${2 * x1 + 2},${2 * y + 1}`);
  }
  return { inside, sides };
}

/** The line the stripes are the whole of, rows first and then columns past
 * `h`, or -1: a line of one cell is a row. Stripes on part of a row (a
 * sightline's squares) are no line, and the row's clues are not theirs. */
function stripedLineOf(stripes: readonly MarkCell[], w: number, h: number): number {
  if (stripes.length === 0) return -1;
  const across = new Set(stripes.map((p) => p.x)).size;
  const down = new Set(stripes.map((p) => p.y)).size;
  if (down === 1 && across === w) return stripes[0].y;
  if (across === 1 && down === h) return h + stripes[0].x;
  return -1;
}

/** The notes the step strikes, where the board keeps notes, and those it
 * rings, where it rings them. */
function markNotes(
  cx: FillSetup,
  ds: GridDrawState,
  marks: ReturnType<typeof stepMarks>,
  w: number,
): void {
  if (cx.notes)
    ds.struck.pack(
      marks,
      (x, y) => y * w + x,
      (m) => 1 << m.n,
    );
  if (cx.ringsNotes) {
    ds.ringedNotes.clear();
    for (const m of marks.of("ring", NOTE))
      ds.ringedNotes.struck[m.y * w + m.x] |= 1 << m.n;
  }
}

/** The numbers a step reasons from, `named`, circled in `hintWord`, and the
 * block each counts outlined whole. */
function markNamedNumbers(
  cx: FillSetup,
  lay: CellLayout,
  state: FillBoard,
  named: readonly MarkCell[],
  hintWord: Int32Array,
): void {
  const { w } = state;
  const sp = spaceOf(cx.module, state);
  for (const c of named) {
    const at = c.y * w + c.x;
    const { kind } = need(cx.numberAt(state, at), "the number a hint names");
    hintWord[at] |= HINT_NUMBER;
    // On an answer on the edges a number counts edges, not cells: the
    // circle round it is all its mark.
    if (cx.edges !== null) continue;
    // A hexagon's corners are no cells a number counts on the board.
    const cells = (cx.clueCells[kind] ?? (() => []))(sp, at).filter((d) =>
      lay.m.drawn(state, d % w, Math.floor(d / w)),
    );
    const block = new MarkOutlines(
      [],
      cells.map((d) => ({ x: d % w, y: Math.floor(d / w) })),
      lay.m.sides,
    );
    for (const d of cells)
      hintWord[d] |= block.evidenceSides(d % w, Math.floor(d / w)) << BLOCK_SHIFT;
  }
}

/** The edges and the clues at centers a step reasons from, drawn in the
 * outline's color, the line on its tiles and the halo after them; on a board
 * of ties (`tying`) its sides are ties, drawn apart. */
function markOutlinedSides(
  cx: FillSetup,
  state: FillBoard,
  marks: ReturnType<typeof stepMarks>,
  own: boolean,
  hintWord: Int32Array,
): void {
  const { w } = state;
  if (!own && marksSort(cx.module, "edge"))
    for (const e of marks.of("outline", SIDE)) {
      const [a, b] = squaresOfEdge(e);
      const d = dirTo(w, a.y * w + a.x, b.y * w + b.x);
      hintWord[a.y * w + a.x] |= 1 << (HINT_SIDE_SHIFT + d);
      hintWord[b.y * w + b.x] |= 1 << (HINT_SIDE_SHIFT + ((d + 2) % 4));
    }
  const outlinedCenters = marksSort(cx.module, "center")
    ? marks.of("outline", CENTER)
    : [];
  if (outlinedCenters.length > 0) {
    const sp = spaceOf(cx.module, state);
    for (const { x, y } of outlinedCenters)
      for (const c of sp.centerCells[(y - 1) * (2 * w - 1) + x - 1])
        hintWord[c] |= HINT_CENTER;
  }
}

/** The edges `all` a step asks for, those that are a square's mark
 * apart, each ringed as its square. */
function splitAsked<P extends Point & { value: number }>(w: number, all: readonly P[]) {
  return {
    askedSquares: all.flatMap((e) =>
      squareAtPoint(w, e) < 0
        ? []
        : [{ x: (e.x - 1) / 2, y: (e.y - 1) / 2, value: e.value }],
    ),
    asked: all.filter((e) => squareAtPoint(w, e) < 0),
  };
}

/** Marks the links and the lone edges a step rings, on the tiles at both
 * their ends. */
function markRungLinks(
  w: number,
  askedLinks: readonly FillLink[],
  askedEdges: readonly Point[],
  hintWord: Int32Array,
): void {
  const rung = [
    ...askedLinks,
    ...askedEdges.map((e) => {
      const ends = squaresOfEdge(e);
      return { cell: ends[0].y * w + ends[0].x, to: ends[1].y * w + ends[1].x };
    }),
  ];
  for (const l of rung) {
    const d = dirTo(w, l.cell, l.to);
    hintWord[l.cell] |= 1 << (HINT_LINK_SHIFT + d);
    hintWord[l.to] |= 1 << (HINT_LINK_SHIFT + ((d + 2) % 4));
  }
}

/** Square `(x, y)`'s box within the walls drawn on its edges: an outline runs
 * beside a wall and not over it, since the wall may be what the step reasons
 * from. */
function insideWalls(
  { module, rimWall }: FillSetup,
  shown: FillBoard,
  { x, y }: MarkCell,
  box: Rect,
): Rect {
  const { w, h } = shown;
  const sp = spaceOf(module, shown);
  const g = 1 + wallHalf(box.w);
  /** What the wall toward `(dx, dy)` takes of the box. */
  const taken = (dx: number, dy: number): number => {
    const [nx, ny] = [x + dx, y + dy];
    const off = nx < 0 || ny < 0 || nx >= w || ny >= h;
    return off || shown.values[sp.edgeOf(y * w + x, ny * w + nx)] === rimWall ? g : 0;
  };
  const [top, right, bottom, left] = [
    taken(0, -1),
    taken(1, 0),
    taken(0, 1),
    taken(-1, 0),
  ];
  return {
    x: box.x + left,
    y: box.y + top,
    w: box.w - left - right,
    h: box.h - top - bottom,
  };
}

/** How a step's marks `marks` are drawn over the cells: its rings round
 * `targets`, those of one rectangle of `regions` joined. */
function hintMarkStyle(
  cx: FillSetup,
  lay: CellLayout,
  ds: GridDrawState,
  { state, ui, shown }: { state: FillBoard; ui: FillFrame["ui"]; shown: FillBoard },
  step: {
    marks: ReturnType<typeof stepMarks>;
    targets: readonly MarkCell[];
    regions: readonly { cells: readonly MarkCell[] }[];
  },
): HintMarkStyle {
  const { w, h } = state;
  const pictured = cx.pictured(ui);
  // A ring round a raised value goes round its top, where its numeral is.
  const ringedAt = new Set(step.targets.map((c) => c.y * w + c.x));
  const regionOf = new Map(
    step.regions.flatMap((r, k) => r.cells.map((c) => [c.y * w + c.x, k] as const)),
  );
  const joinTargets = (a: MarkCell, b: MarkCell) =>
    regionOf.get(a.y * w + a.x) !== undefined &&
    regionOf.get(a.y * w + a.x) === regionOf.get(b.y * w + b.x);
  const cellBand = (x: number, y: number) =>
    lay.markBand(ds.tileSize, [x, y, h], wallsAt(cx, ds, state, x, y));
  return {
    band: (x, y) => {
      const band = cellBand(x, y);
      const v = shown.values[y * w + x];
      return lay.f.threeD && v !== 0 && ringedAt.has(y * w + x)
        ? { ...band, box: topFace(band.box, v, lay.f.top) }
        : band;
    },
    ...(cx.rimWall === 0
      ? {}
      : {
          outlineBand: (x, y) => {
            const band = cellBand(x, y);
            return { ...band, box: insideWalls(cx, shown, { x, y }, band.box) };
          },
        }),
    // A ring keeps its cell's number inside it and its neighbors' outside;
    // the line clues lie past any ring's reach.
    text: (x, y) => cellText(cx, lay, state, ds, [x, y], pictured),
    words: step.marks,
    evidenceColor: COL_HINT_OUTLINE,
    ...lay.m.sides,
    ...(step.regions.length === 0 ? {} : { joinTargets }),
  };
}

/** The squares `ringed` with the value each is asked to be, where the step
 * asks both of the answer's. */
function piecesAsked(
  { play, edges }: FillSetup,
  ringed: readonly (MarkCell & { readonly value?: number })[],
): (MarkCell & { value: number })[] {
  const asked = ringed.flatMap(({ x, y, value }) =>
    value === undefined ? [] : [{ x, y, value }],
  );
  const both = [play.primary, play.secondary].every((v) =>
    asked.some((q) => q.value === v),
  );
  return both && edges === null ? asked : [];
}

const inReadingOrder = (cells: readonly MarkCell[]): MarkCell[] =>
  [...cells].sort((a, b) => a.y - b.y || a.x - b.x);

/** Whether a mark lies on a square. A clue at a slot is outlined in its margin,
 * and a record of a clue at the board ringed or outlined where the list draws
 * it: neither lies on a tile. */
const onBoard = ({ w, h }: { w: number; h: number }, c: MarkCell): boolean =>
  c.x >= 0 && c.y >= 0 && c.x < w && c.y < h;

/** What a step rings: its targets, in reading order, the rectangles it decides
 * whole among them, and apart from those the edges, the squares' marks and the
 * pieces it asks for. */
function ringedBy(
  cx: FillSetup,
  shown: FillBoard,
  marks: ReturnType<typeof stepMarks>,
) {
  // A step that decides a rectangle of squares whole, every edge inside it
  // open and every side a wall, rings the rectangle, not edge by edge.
  const all = cx.edges !== null ? marks.of("ring", ASKED_EDGE) : [];
  const { askedSquares, asked } = splitAsked(shown.w, all);
  const regions = decidedRectangles(cx, shown, asked);
  const inRegion = new Set(regions.flatMap((r) => r.edges));
  const askedEdges = asked.filter((e) => !inRegion.has(e));
  const ringedCells = marks.of("ring", ASKED_CELL).filter((c) => onBoard(shown, c));
  const askedPieces = piecesAsked(cx, ringedCells);
  const targets = inReadingOrder([
    ...ringedCells,
    ...regions.flatMap((r) => r.cells),
    ...askedSquares,
  ]);
  return { targets, regions, askedEdges, askedSquares, askedPieces };
}

/** Marks the squares a step stripes, and those whose rings hold a piece. */
function markLineAndPieces(
  { play }: FillSetup,
  w: number,
  stripes: readonly MarkCell[],
  askedPieces: HintPass["askedPieces"],
  hintWord: Int32Array,
): void {
  for (const p of stripes) hintWord[p.y * w + p.x] |= HINT_LINE;
  for (const { x, y, value } of askedPieces)
    hintWord[y * w + x] |= value === play.primary ? HINT_PRIMARY : HINT_SECONDARY;
}

/** The arrows a step asks for, each marked on its square. */
function markAims(
  { aimClues }: FillSetup,
  marks: StepMarks,
  hintWord: Int32Array,
): readonly FillAim[] {
  const aims = aimClues === null ? [] : marks.of("ring", AIM);
  for (const { cell } of aims) hintWord[cell] |= HINT_AIM;
  return aims;
}

/** The hint pass over frame `frame`, its board as the drag would leave it
 * `shown`. */
export function hintPass(
  cx: FillSetup,
  lay: CellLayout,
  ds: GridDrawState,
  { state, hint, deadEnd, ui }: FillFrame,
  shown: FillBoard,
): HintPass {
  const { clueCells, linkClues } = cx;
  const { w, h } = state;
  // A refusal over a dead end marks its cause as a step marks its premise.
  const marks = stepMarks(hint ?? deadEnd);
  markNotes(cx, ds, marks, w);
  const onGrid = (c: MarkCell): boolean => onBoard(state, c);
  const { targets, regions, ...asked } = ringedBy(cx, shown, marks);
  // An outlined number is the number the step reasons from: it is circled,
  // and its block outlined whole, apart from the rest of the area. A plain
  // number has no block, and outlined is a square of the area like any
  // other: the step names the one it counts from by its term.
  const outlined = inReadingOrder(marks.of("outline", CELL).filter(onGrid));
  const blocked = (c: { x: number; y: number }): boolean => {
    const kind = cx.numberAt(state, c.y * w + c.x)?.kind;
    return kind !== undefined && clueCells[kind] !== undefined;
  };
  const named = outlined.filter(blocked);
  const area = outlined.filter((c) => !blocked(c));
  // A game without links has no step that rings one.
  const askedLinks = linkClues === null ? [] : marks.of("ring", LINK);
  const hintWord = new Int32Array(w * h);
  markRungLinks(w, askedLinks, asked.askedEdges, hintWord);
  if (named.length > 0) markNamedNumbers(cx, lay, state, named, hintWord);
  const markStyle = hintMarkStyle(
    cx,
    lay,
    ds,
    { state, ui, shown },
    {
      marks,
      targets,
      regions,
    },
  );
  const outlines = new MarkOutlines(targets, area, markStyle);
  const ringed = new Set(targets.map((c) => c.y * w + c.x));
  const whole = (l: FillLink): boolean => ringed.has(l.cell) && ringed.has(l.to);
  const inPill = new Set(askedLinks.filter(whole).flatMap((l) => [l.cell, l.to]));
  const unlinked = targets.filter((c) => !inPill.has(c.y * w + c.x));
  // A side a step reasons from is an extra's mark, which that draws, or else
  // an edge, a line on its tiles.
  const own = cx.extras.some(({ drawn }) => drawn.outlinesSides === true);
  const ownSides = new Set(
    own
      ? marks
          .of("outline", SIDE)
          .map((p) => elementAtPoint(spaceOf(cx.module, state), p))
      : [],
  );
  markOutlinedSides(cx, state, marks, own, hintWord);
  const stripes = marks.of("stripes", CELL).filter(onGrid);
  markLineAndPieces(cx, w, stripes, asked.askedPieces, hintWord);
  return {
    marks,
    hintWord: (x, y) => hintWord[y * w + x] | outlines.packed(x, y),
    stripedLine: stripedLineOf(stripes, w, h),
    unlinked,
    area,
    markStyle,
    askedLinks,
    whole,
    askedAims: markAims(cx, marks, hintWord),
    ...asked,
    ownSides,
  };
}
