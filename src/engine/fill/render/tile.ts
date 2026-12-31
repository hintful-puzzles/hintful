/**
 * A fill board's tiles, each painted by its layers from the cell's words this
 * frame (`tile-words.ts`). `drawTile` calls the layers in their paint order,
 * bottom to top, which is the one list of what lies over what.
 */

import { COL_CURSOR } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { HIGHLIGHT_NONE } from "../../mechanics/note-taking-cell.ts";
import {
  drawMistake,
  drawRectCorners,
  drawThickRectOutline,
  glyphFont,
} from "../../render/draw.ts";
import { wallHalf } from "../../render/region-walls.ts";
import { type FillBoard, notesDealtFull, spaceOf } from "../board.ts";
import { topValue } from "../domain.ts";
import type { FillDrawState } from "../render.ts";
import { paintHeld, paintLetter } from "../shaping/letters.ts";
import type { CellLayout } from "./cell-text.ts";
import { paintAim } from "./layers/aims.ts";
import { paintBreach } from "./layers/breaches.ts";
import { paintDot } from "./layers/dots.ts";
import { paintEdgeCursor, paintEdgeValues, paintOff } from "./layers/edge-values.ts";
import { emptyIn, paintEmpty } from "./layers/empty.ts";
import { paintFeatures } from "./layers/features.ts";
import { paintJoints } from "./layers/joints.ts";
import { paintLattice } from "./layers/lattice.ts";
import type { TileFrame } from "./layers/layer.ts";
import { paintLinkHalves } from "./layers/links.ts";
import { paintBars, paintDiamonds } from "./layers/live-errors.ts";
import { notesIn, paintNotes, paintStrike } from "./layers/notes.ts";
import { paintNumber, paintNumberHint } from "./layers/numbers.ts";
import { paintArmed, paintNumeral } from "./layers/numerals.ts";
import { paintPartClue } from "./layers/part-clues.ts";
import { paintPiece } from "./layers/piece.ts";
import {
  highlightOf,
  paintCornerCrosses,
  paintLeadingDiagonal,
  paintSurface,
} from "./layers/surface.ts";
import type { FillSetup } from "./setup.ts";
import { paintRaised, repainted } from "./three-d.ts";
import {
  ALONG_COLUMN,
  ALONG_ROW,
  ARMED,
  CURSOR,
  KEY_CURSOR,
  MISTAKE,
  NOTES_MODE,
  PICTURED,
  PREVIEWED,
  RAISED,
  type RaisedAt,
  STRUCK_WHOLE,
  type TileWords,
  TRAPPED,
  WASH_HIDES,
} from "./tile-word.ts";

/** What every tile of one frame is painted with. */
interface TilePass {
  readonly cx: FillSetup;
  readonly lay: CellLayout;
  readonly dr: GameDrawing;
  readonly ts: number;
  readonly crossed: boolean;
  readonly empty: number;
  readonly glyph: (v: number) => string;
  readonly lattice: boolean;
  /** The number of values, where each note has a place of its own, else 0. */
  readonly places: number;
  readonly labeled: boolean;
  /** What the extras draw in the tiles, each with its words. */
  readonly inTiles: FillDrawState["inTiles"];
}

/** One cell's tile: its words `t`, what the draw state marks on it, and the
 * raised values of the cells next door that reach into it, `spill`. */
interface TileCell {
  readonly at: readonly [number, number, number];
  /** Its index, by which the extras' words of it are read. */
  readonly i: number;
  readonly t: TileWords;
  /** The notes the hint's step strikes from it. */
  readonly struck: number;
  readonly ringed: number;
  readonly shaped: number;
  readonly joints: number;
  readonly chain: number;
  readonly spill: readonly RaisedAt[];
}

/** What the extras draw in tile `i`, `under` a mistake's outline or over it. */
function paintExtras(
  { cx, inTiles }: TilePass,
  i: number,
  frame: TileFrame,
  under: boolean,
): void {
  for (const [{ inTiles: own }, lane] of inTiles)
    if ((own?.under === true) === under) own?.paint(lane.packed[i], cx.pal, frame);
}

/** The color an extra gives tile `i`'s surface, `null` where none does. */
function bedOf({ cx, inTiles }: TilePass, i: number): number | null {
  for (const [drawn, lane] of inTiles) {
    const bed = drawn.inTiles?.bed?.(lane.packed[i], cx.pal) ?? null;
    if (bed !== null) return bed;
  }
  return null;
}

/** One cell's tile, its spill painted over it in turn. */
function drawTile(pass: TilePass, cell: TileCell): void {
  const { cx, lay, dr, ts, crossed, empty, glyph, lattice, places, labeled } = pass;
  const { at, i, t, struck, ringed, shaped, joints, chain, spill } = cell;
  const { pal, typed, play } = cx;
  const { k: word, hk: hintWord, lk: lineWord, nk: noteWord, part } = t;
  const [x, y] = at;
  const v = word & 0xff;
  // A board of numbers draws a value's piece where the player's preference
  // draws pictures, and its glyph otherwise; a value only the deal places
  // (Undead's mirrors) is always its piece.
  const pictured = (lineWord & PICTURED) !== 0;
  const pieceOf = (v: number) =>
    typed && !pictured && play.given?.[v] === undefined
      ? null
      : (pal.byValue.get(v) ?? null);
  const frame = tileFrameOf(
    cx,
    lay,
    { dr, ts, at, t, pieceOf },
    { struck, ringed, chain, lattice, bed: bedOf(pass, i) },
  );
  const { tx, ty, tile } = frame;

  dr.clip(tile);
  const framed = places > 0 && pictured && (word & CURSOR) !== 0;
  const highlight = cursorHighlight(cx, frame, framed);
  paintSurface(pal, frame, highlight);
  if (lattice) paintLattice(frame, lay.f.boardW, play.secondary);
  const alongInk = alongInkOf(pal, lineWord, highlight);
  if (crossed) paintCornerCrosses(frame, lay.f.boardW);
  if (play.leadingDiagonal === true && x === y) paintLeadingDiagonal(frame);
  paintPiece(cx, frame, t.anim);
  paintJoints(cx, joints, frame);
  paintHeld(shaped, pal.COL_TINT, pal.COL_PENCIL, frame);
  if (labeled) paintPieceLabel(frame, () => glyph(v));
  paintPartClue(pal.COL_DONE, frame);
  const raised = (lineWord & RAISED) !== 0;
  if (cx.features !== null) paintFeatures(cx.features, pal.COL_ENTRY, frame);
  else if (raised)
    paintRaised(cx, lay.f.top, dr, tile, { word, hintWord, noteWord }, glyph);
  else if (typed && v !== empty && frame.piece === null)
    paintNumeral(alongInk ?? pal.COL_ENTRY, glyph, frame);
  paintEmpty(pal.COL_ENTRY, empty, frame);
  paintNoteLayer(pass, frame, alongInk, pictured ? pieceOf : null);
  paintBreach(frame);
  if (play.dotted === true) paintDot(pal, frame);
  paintBars(frame);
  paintLinkHalves(frame);
  paintAim(pal.COL_DRAG, frame);
  paintEdgeValues(pal, frame, play);
  paintDiamonds(frame);
  paintNumberLayer(cx, frame, shaped);
  paintExtras(pass, i, frame, true);
  if (word & MISTAKE && !raised) drawMistake(dr, ts, tx, ty);
  paintExtras(pass, i, frame, false);
  paintCursors(cx, frame, framed);

  for (const s of spill) paintRaised(cx, lay.f.top, dr, s.tile, s, glyph);
  dr.unclip();
  // A wall, a part's or an extra's, lies over the grid line the tile owns.
  dr.drawUpdate(
    part === null && !cx.ruled && !lattice
      ? { x: tx + 1, y: ty + 1, w: ts - 1, h: ts - 1 }
      : tile,
  );
}

/** The tile of a square off the board: the ground, and the cursor where it
 * rests on the square's rim. */
function drawOffTile(
  { cx, lay, dr, ts }: TilePass,
  { at, t }: Pick<TileCell, "at" | "t">,
  off: Uint8Array,
): void {
  const none = { struck: 0, ringed: 0, chain: 0, lattice: false, bed: null };
  const frame = tileFrameOf(cx, lay, { dr, ts, at, t, pieceOf: () => null }, none);
  dr.clip(frame.tile);
  paintOff(frame, off);
  paintCursors(cx, frame, false);
  dr.unclip();
  dr.drawUpdate(frame.tile);
}

/** What cell `at`'s layers paint from: its words `t`, its place on the canvas
 * and the piece `pieceOf` draws its value as. */
function tileFrameOf(
  cx: FillSetup,
  lay: CellLayout,
  cell: {
    readonly dr: GameDrawing;
    readonly ts: number;
    readonly at: readonly [number, number, number];
    readonly t: TileWords;
    readonly pieceOf: (v: number) => TileFrame["piece"];
  },
  marks: Pick<TileFrame, "struck" | "ringed" | "chain" | "lattice" | "bed">,
): TileFrame {
  const { dr, ts, at, t } = cell;
  const [x, y, h] = at;
  const tx = lay.cellX(x, y, h, ts);
  const ty = lay.coord(y, ts);
  const v = t.k & 0xff;
  return {
    dr,
    ts,
    at,
    tx,
    ty,
    tile: { x: tx, y: ty, w: ts, h: ts },
    word: t.k,
    hintWord: t.hk,
    lineWord: t.lk,
    noteWord: t.nk,
    edgeWord: t.ek,
    tint: t.tk,
    aim: t.ak,
    n: t.n,
    clue: t.clue,
    part: t.part,
    ...marks,
    label: t.label,
    dark: t.dark,
    breach: t.breach,
    highlight: t.highlight,
    faded: cx.pal.cellWashes[t.highlight]?.faded === true,
    piece: v === 0 || t.lk & WASH_HIDES ? null : cell.pieceOf(v),
    lay,
    litLines: cx.lineWave,
    ground: groundOf(cx, v),
  };
}

/** A cell's number, or the letter penciled where it has none. */
function paintNumberLayer(cx: FillSetup, frame: TileFrame, shaped: number): void {
  const { pal, play } = cx;
  // Lines run in to an island, and none to a number a domino covers.
  const island = cx.onEdges && cx.rimWall === 0 && play.alone === undefined;
  paintNumber(pal, frame, island, cx.numbered !== null && frame.clue !== null);
  paintNumberHint(pal, frame);
  paintLetter(shaped, pal.COL_PENCIL, frame);
}

/** `text` over the middle of a tile's piece, where its painter writes one. */
function paintPieceLabel(frame: TileFrame, text: () => string): void {
  const { dr, ts, tx, ty, piece } = frame;
  const ink = piece?.painter.label;
  if (piece === null || ink === undefined) return;
  dr.drawText(
    { x: tx + (ts >> 1), y: ty + (ts >> 1) },
    glyphFont(Math.floor(ts / 2)),
    piece.slot[ink],
    text(),
  );
}

/** How a tile's surface shows the cursor, `framed` where a frame says it is
 * there. The notes' triangle would be under a disc too: where only corners
 * wash the cursor, it washes the whole square, and the pencil says the mode.
 * Where each note is a block in a place of its own, the notes' triangle would
 * read as one more: the cursor there is a frame. */
function cursorHighlight(
  cx: FillSetup,
  frame: TileFrame,
  framed: boolean,
): ReturnType<typeof highlightOf> {
  return framed
    ? HIGHLIGHT_NONE
    : highlightOf(cx.pal.washesCursor, frame.word, cx.typed ? frame.noteWord : 0);
}

/** The ink of what a cell holds along the cursor's row or column, `null` where
 * it is the cell's own. A site's wash is a strong fill, which the ink on it is
 * paper against; the selection's own wash is not. */
function alongInkOf(
  pal: FillSetup["pal"],
  lineWord: number,
  highlight: ReturnType<typeof highlightOf>,
): number | null {
  return lineWord & (ALONG_ROW | ALONG_COLUMN) && highlight === HIGHLIGHT_NONE
    ? pal.COL_ALONG_INK
    : null;
}

/** What the ground of a board that opens its cells shows under cell value
 * `v`, or `null` on any other board. */
function groundOf(cx: FillSetup, v: number): TileFrame["ground"] {
  if (cx.opening === null) return null;
  if (v === TRAPPED) return "trapped";
  return v === cx.opening.opens ? "open" : "covered";
}

/** Over a cell's value, its notes: a held record's value previewed where they
 * would be, the strike a hint makes on a struck part, or the notes. The empty
 * square's note is its glyph, an X (upstream Salad's); a square's features
 * are its notes, drawn with its value. */
function paintNoteLayer(
  pass: TilePass,
  frame: TileFrame,
  alongInk: number | null,
  pieceOf: Parameters<typeof paintNotes>[3]["pieceOf"],
): void {
  const { cx, glyph, places, labeled } = pass;
  const { pal, play } = cx;
  const { word, lineWord, noteWord, struck } = frame;
  if (lineWord & PREVIEWED)
    paintNumeral(pal.COL_PREVIEW, glyph, {
      ...frame,
      word: word | notesIn(noteWord)[0],
    });
  else if (lineWord & STRUCK_WHOLE && struck === 0 && typeof play.click === "object")
    paintStrike(pal.COL_STRIKE, play.click.strike?.glyph ?? "?", frame);
  else if (cx.features === null)
    paintNotes(alongInk ?? pal.COL_PENCIL, pal.COL_HINT_STRIKE, frame, {
      glyph,
      pieceOf,
      places,
      labeled,
    });
}

/** The cursor: the surface's highlight or its corners (`washesCursor`), a
 * frame where each note has a place, the edge's, and the key's; a board of
 * numbers adds a `?` where a key armed it. */
function paintCursors(cx: FillSetup, frame: TileFrame, framed: boolean): void {
  const { pal, typed } = cx;
  const { dr, ts, tx, ty, word, noteWord, part } = frame;
  if (word & CURSOR && word & ARMED && typed)
    paintArmed(noteWord & NOTES_MODE ? pal.COL_PENCIL : pal.COL_ENTRY, frame);
  if (word & CURSOR && !pal.washesCursor)
    drawRectCorners(
      dr,
      tx + Math.floor(ts / 2),
      ty + Math.floor(ts / 2),
      // Inside a wall, which a corner on the box's edge would paint over.
      Math.floor(ts / 2) - 3 - (part === null ? 0 : wallHalf(ts)),
      COL_CURSOR,
      word & ARMED ? Math.max(3, ts >> 3) : Math.max(2, ts >> 4),
    );
  if (framed)
    drawThickRectOutline(
      dr,
      { x: tx, y: ty, w: ts, h: ts },
      Math.max(2, ts >> 4),
      COL_CURSOR,
    );
  paintEdgeCursor(frame);
  if (frame.tint & KEY_CURSOR)
    drawRectCorners(
      dr,
      tx + Math.floor(ts / 2),
      ty + Math.floor(ts / 2),
      Math.floor(ts / 2) - 3,
      COL_CURSOR,
      Math.max(2, ts >> 4),
    );
}

/** What every tile of board `b`'s frame is painted with. */
function tilePassOf(
  cx: FillSetup,
  lay: CellLayout,
  dr: GameDrawing,
  ds: FillDrawState,
  b: FillBoard,
  shown: Pick<TilePass, "lattice" | "labeled">,
): TilePass {
  const cross = cx.play.cornerCrosses;
  return {
    cx,
    lay,
    dr,
    ts: ds.tileSize,
    crossed: cross !== undefined && b.variations.includes(cross),
    empty: emptyIn(cx, b),
    glyph: cx.glyphOf(b),
    // A board that deals its notes full keeps each value's note in one place.
    places: notesDealtFull(cx.module)
      ? topValue(cx.module, spaceOf(cx.module, b), b.dealt)
      : 0,
    inTiles: ds.inTiles,
    ...shown,
  };
}

/** Each tile that changed, with the raised values next door over it. */
export function paintTiles(
  cx: FillSetup,
  lay: CellLayout,
  dr: GameDrawing,
  ds: FillDrawState,
  b: FillBoard,
  shown: {
    readonly tiles: readonly (TileWords | null)[];
    readonly raisedInto: (x: number, y: number) => readonly RaisedAt[];
    readonly lattice: boolean;
    readonly labeled: boolean;
  },
): void {
  const { tiles, raisedInto, lattice, labeled } = shown;
  const { w, h } = b;
  const repaint = repainted(lay.f.threeD, w, h, tiles);
  const pass = tilePassOf(cx, lay, dr, ds, b, { lattice, labeled });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const t = tiles[i];
      if (t === null || !repaint[i]) continue;
      if (ds.off?.[i] === 1) {
        drawOffTile(pass, { at: [x, y, h], t }, ds.off);
        continue;
      }
      drawTile(pass, {
        at: [x, y, h],
        i,
        t,
        struck: ds.struck.struck[i],
        ringed: ds.ringedNotes.struck[i],
        shaped: ds.shaped.packed[i],
        joints: ds.joints.packed[i],
        chain: ds.chained.packed[i],
        spill: raisedInto(x, y),
      });
    }
}
