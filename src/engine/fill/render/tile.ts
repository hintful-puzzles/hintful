/**
 * A fill board's tiles: each cell's words this frame, and the tile painted
 * from them by its layers. `drawTile` calls the layers in their paint order,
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
import { drawRuledOutCross, JOINED_OPEN } from "../../render/piece.ts";
import { wallHalf } from "../../render/region-walls.ts";
import { type Flash, sweepStep } from "../../render/win-wave.ts";
import {
  type Clues,
  type FillBoard,
  listOf,
  notesDealtFull,
  spaceOf,
} from "../board.ts";
import { partOf, strikesShown } from "../cycles.ts";
import { dividerSides } from "../dividers.ts";
import { topValue } from "../domain.ts";
import { isDone } from "../done.ts";
import { draggedCells } from "../order.ts";
import type { FillDrawState, FillFrame } from "../render.ts";
import { typedCells } from "../select.ts";
import type { CellLayout } from "./cell-text.ts";
import { paintAim } from "./layers/aims.ts";
import { alongOf } from "./layers/along.ts";
import { type Breach, breachKey, paintBreach } from "./layers/breaches.ts";
import { chainOrder, chainsOf } from "./layers/chains.ts";
import { paintDot } from "./layers/dots.ts";
import {
  coveredSide,
  edgeCursorBits,
  paintEdgeCursor,
  paintEdgeValues,
} from "./layers/edge-values.ts";
import { ballsOf, emptyIn, paintEmpty } from "./layers/empty.ts";
import { paintFeatures } from "./layers/features.ts";
import { finishedOf } from "./layers/finished.ts";
import { packJoints, paintJoints } from "./layers/joints.ts";
import { paintLattice } from "./layers/lattice.ts";
import type { TileFrame } from "./layers/layer.ts";
import { paintLinkHalves } from "./layers/links.ts";
import { paintBars, paintDiamonds } from "./layers/live-errors.ts";
import { loopOrder } from "./layers/loop-wave.ts";
import { noteKey, notesIn, paintNotes, paintStrike } from "./layers/notes.ts";
import {
  numberStates,
  paintNumber,
  paintNumberHint,
  shownClue,
} from "./layers/numbers.ts";
import { paintArmed, paintNumeral } from "./layers/numerals.ts";
import { labelsOf, paintPartClue } from "./layers/part-clues.ts";
import { joinsOf, paintPiece } from "./layers/piece.ts";
import { readWallsOf } from "./layers/read-walls.ts";
import {
  highlightOf,
  paintCornerCrosses,
  paintLeadingDiagonal,
  paintSurface,
} from "./layers/surface.ts";
import { packTies, paintTies } from "./layers/ties.ts";
import { tintsOf } from "./layers/tints.ts";
import { highlightsOf, washesOf } from "./layers/wash.ts";
import type { FillSetup } from "./setup.ts";
import { paintRaised, repainted } from "./three-d.ts";
import {
  ALONG_COLUMN,
  ALONG_ROW,
  ARMED,
  BALL_BARE,
  CURSOR,
  DIRS,
  DIVIDER_SHIFT,
  EDGE_VALUE_BITS,
  FEATURE_CURSOR_SHIFT,
  FINISHED,
  FIXED,
  JOIN_SHIFT,
  KEY_CURSOR,
  LABEL_DONE,
  MISTAKE,
  NOTES_MODE,
  NUMBER_UNDER,
  PICK_SHIFT,
  PICTURED,
  PREVIEWED,
  RAISED,
  type RaisedAt,
  READ_WALLS_SHIFT,
  SHAPE_OPEN,
  SQUARE_HELD,
  SQUARE_NONE,
  STRUCK_WHOLE,
  THREE_D,
  type TileWords,
  TONE_SHIFT,
  TRAPPED,
  WASH_HIDES,
} from "./tile-word.ts";

/** How long a piece placed or taken away grows or shrinks, in seconds; the
 * midend stretches it to a hint step's. */
export const PLACE_ANIM_TIME = 0.13;

/** The win flash's tone on square `i`, `null` for a dark one, which is no
 * part of the answer and stays dark: along `around`, the positions round a
 * loop or a numbered line, where the board has them, only whose squares light
 * and are asked about, since the positions asked are the route the highlight
 * travels; else by the sweep over the part `whole` it lies in. */
function flashTone(
  flash: Flash,
  around: Int32Array | null,
  whole: readonly number[],
  w: number,
  i: number | null,
): number {
  if (i === null) return 0;
  if (around !== null) return around[i] >= 0 ? flash.win(around[i]) : 0;
  return flash.win(
    whole.reduce((s, c) => s + sweepStep(c % w, Math.floor(c / w)), 0) / whole.length,
  );
}

/** One more than the pick cell `i`'s number is, or 0. */
function pickOf<C extends Clues<C>>(
  { play }: FillSetup<C>,
  b: FillBoard<C>,
  ui: FillFrame<C>["ui"],
  i: number,
): number {
  if (play.picks === undefined || ui.picks === undefined) return 0;
  const n = listOf(b.dealt, play.picks as keyof C).valueAt[i];
  return n < 0 ? 0 : ui.picks.indexOf(n) + 1;
}

/** On a board whose squares are marked (`play.squares`), what square `i`
 * shows: a line, its mark's or one of its sides' in the edge word `ek`, else
 * its mark of none. */
function squareBits<C extends Clues<C>>(
  { play }: FillSetup<C>,
  b: FillBoard<C>,
  i: number,
  ek: number,
): number {
  if (b.squares === null) return 0;
  const mark = b.squares[i];
  if (mark === play.primary) return SQUARE_HELD;
  for (let d = 0; d < 4; d++)
    if (((ek >> (EDGE_VALUE_BITS * d)) & ((1 << EDGE_VALUE_BITS) - 1)) === play.primary)
      return SQUARE_HELD;
  return mark === play.secondary ? SQUARE_NONE : 0;
}

/** Each cell's words this frame, and whether its tile changed; `null` for
 * a cell the board does not draw. `words` are the errors', the mistakes'
 * and links', and the hint's. */
export function tileWordsOf<C extends Clues<C>>(
  cx: FillSetup<C>,
  lay: CellLayout,
  ds: FillDrawState,
  { state, prev, animTime, ui, flash, hint, mistakes }: FillFrame<C>,
  shown: FillBoard<C>,
  words: {
    readonly word: Int32Array;
    readonly lineWord: Int32Array;
    readonly edgeWord: Int32Array;
    readonly hintWord: (x: number, y: number) => number;
    /** The sides whose ties the hint reasons from. */
    readonly citedTies: ReadonlySet<number>;
    readonly breaches: ReadonlyMap<number, Breach>;
    readonly aimWord: Int32Array | null;
  },
): (TileWords | null)[] {
  const { w, h } = state;
  const cx0 = ui.cursor.visible ? ui.cursor.x : -1;
  const cy0 = ui.cursor.visible ? ui.cursor.y : -1;
  // A selection's every cell is highlighted as the cursor's, and so is the
  // line a header drag carries (`order.ts`).
  const shape = cx.play.select ?? null;
  const selected = new Set([
    // A gathered selection shows whether or not the cursor does.
    ...(ui.cursor.visible
      ? typedCells(shape, cy0 * w + cx0, ui.selected)
      : shape === "any"
        ? (ui.selected ?? [])
        : []),
    ...draggedCells(ui, w),
  ]);
  // Where the lines are drawn the cursor walks the squares, on any other
  // answer on the edges the half grid (`edge-target.ts`).
  const halfGrid = cx.onEdges && cx.play.trace === undefined;
  // On an answer on the edges a cell holds no value: its sides' are in its
  // edge word.
  const trapped = new Set(state.dead);
  const valueAt = (i: number): number =>
    cx.onEdges ? 0 : trapped.has(i) ? TRAPPED : shown.values[i];
  // A cell whose value just changed, while the engine drives timed redraws.
  const before = animTime > 0 && prev !== null && !cx.onEdges ? prev.values : null;
  const frac = Math.min(1, animTime / PLACE_ANIM_TIME);
  const states = numberStates(cx, shown);
  const joins = joinsOf(cx, shown);
  // A part a step rings or outlines shows its notes: a ring round one of its
  // squares would cross the glyph across both.
  const strikes = strikesShown(
    cx.module,
    shown,
    (c) => (words.hintWord(c % w, Math.floor(c / w)) & 0xff) !== 0,
  );
  const washes = washesOf(cx, shown, ui);
  const finished = finishedOf(cx.module, shown);
  const tints = tintsOf(cx.module, cx.play, shown);
  const readWalls = readWallsOf(cx.module, shown);
  // On a board of walls a numbered square is lifted as a given, telling the
  // clues from the rest; where every square holds a number there is nothing
  // to tell apart (Separate's letters), and none is.
  const lifted =
    cx.onEdges &&
    cx.rimWall !== 0 &&
    cx.numbers.reduce((n, kind) => n + listOf(shown.dealt, kind).at.length, 0) < w * h;
  const lifts =
    cx.play.lifted === undefined
      ? null
      : listOf(shown.dealt, cx.play.lifted as keyof C);
  const highlit = highlightsOf(cx, shown, ui);
  ds.highlit.clear();
  highlit.forEach((k, i) => {
    ds.highlit.add(i, k);
  });
  packTies(cx, ds.tied, shown, mistakes ?? [], words.citedTies, ui);
  packJoints(
    cx,
    ds.joints,
    shown,
    words.word,
    (c) => cx.play.highlights?.[highlit[c] - 1]?.paint === "faded",
  );
  const along = alongOf(cx, shown, ui, hint !== undefined);
  const labels = labelsOf(cx, state);
  const balls = ballsOf(cx, shown, emptyIn(cx, shown));
  const { parts } = ds;
  const pictured = cx.pictured(ui) ? PICTURED : 0;
  // The positions round a loop or along numbered lines, which the win flash
  // travels in place of the sweep.
  const around =
    flash.winning && cx.lineWave
      ? cx.numbered === null
        ? loopOrder(cx, shown)
        : chainOrder(cx, shown)
      : null;
  const chains = chainsOf(cx, shown);
  ds.chained.clear();
  chains?.words.forEach((word, i) => {
    ds.chained.add(i, word);
  });
  // On a board of features the cursor is on a slot.
  const slotted = cx.features !== null;
  /** The word of what cell `i` holds: its value, given, finished, cursor and
   * win-flash tone. */
  const keyWordAt = (
    x: number,
    y: number,
    i: number,
    v: number,
    given: boolean,
  ): number => {
    let k =
      words.word[i] | v | (given ? FIXED : 0) | (finished?.[i] === 1 ? FINISHED : 0);
    // On the half grid a square's middle is a point of its own.
    // On a board of features it is on a slot, and the edge word says which.
    if (
      !slotted &&
      (halfGrid ? cx0 === 2 * x + 1 && cy0 === 2 * y + 1 : selected.has(i))
    )
      k |= CURSOR | (ui.linkArmed || (ui.armed ?? null) !== null ? ARMED : 0);
    // A part played whole lights whole, at its middle (upstream Magnets'
    // domino), and so does a mark covering an edge's two squares.
    const side = cx.onEdges ? coveredSide(cx.pal, words.edgeWord[i]) : -1;
    const whole =
      side < 0
        ? partOf(cx.module, state, i)
        : [i, i + DIRS[side][0] + DIRS[side][1] * w];
    return (
      k |
      (flashTone(flash, around, whole, w, ds.dark?.[i] === 1 ? null : i) << TONE_SHIFT)
    );
  };
  /** The word of how cell `i`'s pieces and lines are drawn. */
  const lineWordAt = (
    x: number,
    y: number,
    i: number,
    v: number,
    n: number,
  ): number => {
    const label = labels.get(i) ?? null;
    let lk =
      words.lineWord[i] |
      (states.get(i) ?? 0) |
      ((joins[i] & 0xf) << JOIN_SHIFT) |
      (joins[i] & JOINED_OPEN ? SHAPE_OPEN : 0) |
      // An open square joins no piece, so its join bits are the strike's.
      (strikes[i] >= 0 ? STRUCK_WHOLE | (strikes[i] << JOIN_SHIFT) : 0) |
      washes[i] |
      along.line[i] |
      (along.preview[i] !== 0 ? PREVIEWED : 0) |
      balls[i] |
      pictured |
      (label !== null && isDone(state, label.kind, label.k) ? LABEL_DONE : 0) |
      (dividerSides(state, x, y) << DIVIDER_SHIFT);
    if (n >= 0 && v === cx.play.covers?.value) lk |= NUMBER_UNDER;
    if (lay.f.threeD) lk |= THREE_D | (v !== 0 ? RAISED : 0);
    return lk;
  };
  /** The notes cell `i` shows. A bare ball says its notes: every value but
   * the empty square; and a previewed value stands in place of the notes. */
  const noteWordAt = (i: number, k: number, lk: number): number => {
    const noted = noteKey(shown, i, (k & CURSOR) !== 0, ui);
    if (lk & PREVIEWED) return (noted & NOTES_MODE) | (1 << along.preview[i]);
    return lk & BALL_BARE ? noted & NOTES_MODE : noted;
  };
  /** The word of cell `i`'s tint, square mark, read walls, pick and key
   * cursor. */
  const tintWordAt = (x: number, y: number, i: number): number =>
    (tints?.[i] ?? 0) |
    squareBits(cx, shown, i, words.edgeWord[i]) |
    ((readWalls?.[i] ?? 0) << READ_WALLS_SHIFT) |
    (pickOf(cx, state, ui, i) << PICK_SHIFT) |
    (shape === "any" && ui.cursorFromKeyboard === true && cx0 === x && cy0 === y
      ? KEY_CURSOR
      : 0);
  /** The word of cell `i`'s edges, with the cursor on the half grid or a
   * feature's slot. */
  const edgeWordAt = (x: number, y: number, i: number): number =>
    words.edgeWord[i] |
    (halfGrid ? edgeCursorBits(ui.cursor, x, y) : 0) |
    (slotted && cx0 === x && cy0 === y
      ? ((ui.slot ?? 0) + 1) << FEATURE_CURSOR_SHIFT
      : 0);
  /** Cell `(x, y)`'s words this frame, and whether its tile changed. */
  const tileAt = (x: number, y: number): TileWords => {
    const i = y * w + x;
    const label = labels.get(i) ?? null;
    const v = valueAt(i);
    const clue = shownClue(cx, state, i, v, ui.hiddenShown);
    const n = clue?.n ?? -1;
    // On the edges `fixed` is an edge's: a square a number stands on, on a
    // board of walls, is the given, where on lines it is an island.
    const given = cx.onEdges
      ? (lifted && n >= 0) || (lifts !== null && lifts.valueAt[i] >= 0)
      : state.fixed[i] !== 0;
    const k = keyWordAt(x, y, i, v, given);
    const hk = words.hintWord(x, y);
    const lk = lineWordAt(x, y, i, v, n);
    const part =
      parts === null
        ? null
        : {
            walls: parts.walls[i],
            fill: parts.fills[i],
            inset: parts.inset?.[i] ?? -1,
            diagonal: parts.diagonal[i],
          };
    const nk = noteWordAt(i, k, lk);
    const tk = tintWordAt(x, y, i);
    const ak = words.aimWord?.[i] ?? 0;
    const ek = edgeWordAt(x, y, i);
    // A growing piece is no key's: its tile is drawn every frame.
    const grows = before !== null && before[i] !== v;
    if (grows) ds.tiles.forget(i);
    const breach = words.breaches.get(i) ?? null;
    const shows = breachKey(breach);
    if (ds.breaches[i] !== shows) {
      ds.breaches[i] = shows;
      ds.tiles.forget(i);
    }
    return {
      k,
      hk,
      lk,
      nk,
      ek,
      tk,
      ak,
      n,
      clue,
      part,
      label: label?.text ?? null,
      dark: ds.dark?.[i] === 1,
      breach,
      highlight: highlit[i] - 1,
      anim: grows ? { from: before[i], frac } : null,
      changed: grows || ds.tiles.changed(i, k, hk, lk, nk, ek, tk, ak),
    };
  };
  const tiles: (TileWords | null)[] = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (lay.m.drawn(state, x, y)) tiles[y * w + x] = tileAt(x, y);
  return tiles;
}

/** Cell `at`'s tile from its words `t`, with `struck` the notes the hint's
 * step strikes from it, and the raised values of the cells next door that
 * reach into it, `spill`, painted over it in turn. */
function drawTile<C extends Clues<C>>(
  cx: FillSetup<C>,
  lay: CellLayout,
  dr: GameDrawing,
  ts: number,
  at: readonly [number, number, number],
  t: TileWords,
  struck: number,
  ringed: number,
  tied: number,
  joints: number,
  chain: number,
  spill: readonly RaisedAt[],
  crossed: boolean,
  empty: number,
  glyph: (v: number) => string,
  lattice: boolean,
  places: number,
  labeled: boolean,
): void {
  const { pal, typed, play } = cx;
  const { k: word, hk: hintWord, lk: lineWord, nk: noteWord, ek: edgeWord, part } = t;
  const [x, y, h] = at;
  const v = word & 0xff;
  const tx = lay.cellX(x, y, h, ts);
  const ty = lay.coord(y, ts);
  const tile = { x: tx, y: ty, w: ts, h: ts };
  // A board of numbers draws a value's piece where the player's preference
  // draws pictures, and its glyph otherwise; a value only the deal places
  // (Undead's mirrors) is always its piece.
  const pictured = (lineWord & PICTURED) !== 0;
  const pieceOf = (v: number) =>
    typed && !pictured && play.given?.[v] === undefined
      ? null
      : (pal.byValue.get(v) ?? null);
  const frame: TileFrame = {
    dr,
    ts,
    at,
    tx,
    ty,
    tile,
    word,
    hintWord,
    lineWord,
    noteWord,
    edgeWord,
    tint: t.tk,
    aim: t.ak,
    n: t.n,
    clue: t.clue,
    part,
    struck,
    ringed,
    label: t.label,
    dark: t.dark,
    breach: t.breach,
    highlight: t.highlight,
    faded: play.highlights?.[t.highlight]?.paint === "faded",
    piece: v === 0 || lineWord & WASH_HIDES ? null : pieceOf(v),
    lay,
    litLines: cx.lineWave,
    chain,
    lattice,
    ground: groundOf(cx, v),
  };

  dr.clip(tile);
  // The notes' triangle would be under a disc too: where only corners wash
  // the cursor, it washes the whole square, and the pencil says the mode.
  // Where each note is a block in a place of its own, the notes' triangle
  // would read as one more: the cursor there is a frame.
  const framed = places > 0 && pictured && (word & CURSOR) !== 0;
  const highlight = framed
    ? HIGHLIGHT_NONE
    : highlightOf(pal.washesCursor, word, typed ? noteWord : 0);
  paintSurface(pal, frame, highlight);
  if (lattice) paintLattice(frame, lay.f.boardW, play.secondary);
  // A site's wash is a strong fill, which the ink on it is paper against;
  // the selection's own wash is not.
  const alongInk =
    lineWord & (ALONG_ROW | ALONG_COLUMN) && highlight === HIGHLIGHT_NONE
      ? pal.COL_ALONG_INK
      : null;
  if (crossed) paintCornerCrosses(frame, lay.f.boardW);
  if (play.leadingDiagonal === true && x === y) paintLeadingDiagonal(frame);
  paintPiece(cx, frame, t.anim);
  paintJoints(cx, joints, frame);
  const ink = frame.piece?.painter.label;
  if (labeled && frame.piece !== null && ink !== undefined)
    dr.drawText(
      { x: tx + (ts >> 1), y: ty + (ts >> 1) },
      glyphFont(Math.floor(ts / 2)),
      frame.piece.slot[ink],
      glyph(v),
    );
  paintPartClue(pal.COL_DONE, frame);
  const raised = (lineWord & RAISED) !== 0;
  if (cx.features !== null) paintFeatures(cx.features, pal.COL_ENTRY, frame);
  else if (raised)
    paintRaised(cx, lay.f.top, dr, tile, { word, hintWord, noteWord }, glyph);
  else if (typed && v !== empty && frame.piece === null)
    paintNumeral(alongInk ?? pal.COL_ENTRY, glyph, frame);
  paintEmpty(pal.COL_ENTRY, empty, frame);
  paintNoteLayer(
    cx,
    frame,
    alongInk,
    glyph,
    pictured ? pieceOf : null,
    places,
    labeled,
  );
  paintBreach(frame);
  if (play.dotted === true) paintDot(pal, frame);
  paintBars(frame);
  paintLinkHalves(frame);
  paintAim(pal.COL_DRAG, frame);
  paintEdgeValues(pal, frame, play);
  paintDiamonds(frame);
  // Lines run in to an island, and none to a number a domino covers.
  const island = cx.onEdges && cx.rimWall === 0 && play.alone === undefined;
  paintNumber(pal, frame, island, cx.numbered !== null && t.clue !== null);
  paintNumberHint(pal, frame);
  if (t.tk & SQUARE_NONE) drawRuledOutCross(dr, tile, pal.COL_SQUARE + 1);
  if (word & MISTAKE && !raised) drawMistake(dr, ts, tx, ty);
  paintTies(tied, pal.COL_PENCIL, frame);
  paintCursors(cx, frame, framed);

  for (const s of spill) paintRaised(cx, lay.f.top, dr, s.tile, s, glyph);
  dr.unclip();
  // A wall, a part's or a divider's, lies over the grid line the tile owns.
  dr.drawUpdate(
    part === null && play.dividers !== true && !lattice
      ? { x: tx + 1, y: ty + 1, w: ts - 1, h: ts - 1 }
      : tile,
  );
}

/** What the ground of a board that opens its cells shows under cell value
 * `v`, or `null` on any other board. */
function groundOf<C extends Clues<C>>(
  cx: FillSetup<C>,
  v: number,
): TileFrame["ground"] {
  if (cx.opening === null) return null;
  if (v === TRAPPED) return "trapped";
  return v === cx.opening.opens ? "open" : "covered";
}

/** Over a cell's value, its notes: a held record's value previewed where they
 * would be, the strike a hint makes on a struck part, or the notes. The empty
 * square's note is its glyph, an X (upstream Salad's); a square's features
 * are its notes, drawn with its value. */
function paintNoteLayer<C extends Clues<C>>(
  cx: FillSetup<C>,
  frame: TileFrame,
  alongInk: number | null,
  glyph: (v: number) => string,
  pieceOf: Parameters<typeof paintNotes>[4],
  places: number,
  labeled: boolean,
): void {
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
    paintNotes(
      alongInk ?? pal.COL_PENCIL,
      pal.COL_HINT_STRIKE,
      glyph,
      frame,
      pieceOf,
      places,
      labeled,
    );
}

/** The cursor: the surface's highlight or its corners (`washesCursor`), a
 * frame where each note has a place, the edge's, and the key's; a board of
 * numbers adds a `?` where a key armed it. */
function paintCursors<C extends Clues<C>>(
  cx: FillSetup<C>,
  frame: TileFrame,
  framed: boolean,
): void {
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
    drawThickRectOutline(dr, tx, ty, ts, ts, Math.max(2, ts >> 4), COL_CURSOR);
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

/** Each tile that changed, with the raised values next door over it. */
export function paintTiles<C extends Clues<C>>(
  cx: FillSetup<C>,
  lay: CellLayout,
  dr: GameDrawing,
  ds: FillDrawState,
  b: FillBoard<C>,
  tiles: readonly (TileWords | null)[],
  raisedInto: (x: number, y: number) => readonly RaisedAt[],
  lattice: boolean,
  labeled: boolean,
): void {
  const ts = ds.tileSize;
  const { w, h } = b;
  const repaint = repainted(lay.f.threeD, w, h, tiles);
  const cross = cx.play.cornerCrosses;
  const crossed = cross !== undefined && b.variations.includes(cross);
  const empty = emptyIn(cx, b);
  const glyph = cx.glyphOf(b);
  // A board that deals its notes full keeps each value's note in one place.
  const places = notesDealtFull(cx.module)
    ? topValue(cx.module, spaceOf(cx.module, b), b.dealt)
    : 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const t = tiles[i];
      if (t === null || !repaint[i]) continue;
      drawTile(
        cx,
        lay,
        dr,
        ts,
        [x, y, h],
        t,
        ds.struck.struck[i],
        ds.ringedNotes.struck[i],
        ds.tied.packed[i],
        ds.joints.packed[i],
        ds.chained.packed[i],
        raisedInto(x, y),
        crossed,
        empty,
        glyph,
        lattice,
        places,
        labeled,
      );
    }
}
