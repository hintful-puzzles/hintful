/**
 * A fill board's palette: the board's own slots, each painter's, and the
 * slots a board fills only where it has what they color (`palette-slots.ts`
 * places those). A slot a board does not use takes no number, so a palette
 * has no hole.
 */

import {
  BLACK,
  BLUE_BOLD,
  FREE,
  FREE_TEXT,
  GRAY_WASH,
  GREEN,
  ORANGE_BOLD,
  REGION_LINES,
  WHITE,
  YELLOW_WASH,
} from "../../color/colors.ts";
import {
  CLEAR,
  CLEAR_MARK,
  cellSurface,
  clueDoneColor,
  DRAG_ADD,
  DRAG_REMOVE,
  darkRegion,
  ERROR_TEXT,
  ERROR_WASH,
  fadedPiece,
  GIVEN_SURFACE,
  GOAL,
  GOAL_WASH,
  GRID_DARK,
  HELD_SQUARE,
  HINT_STRIKE,
  highlightWash,
  INK,
  PAPER,
  PENCIL_BODY,
  PLAYER_ENTRY,
  pencilColor,
  previewInk,
  REGION_DONE,
  RULED_OUT,
  regionHighlightWash,
  SHADED,
  surfaceGrid,
  wallFill,
} from "../../color/palette.ts";
import { COL_BACKGROUND, FIRST_GAME_SLOT, rolePalette } from "../../color/roles.ts";
import type { Color } from "../../contract/types.ts";
import { CHAIN_COLORS } from "../../mechanics/line-chains.ts";
import type { PencilIndicatorStyle } from "../../render/pencil-indicator.ts";
import type { EdgeValuePainter } from "../../render/pieces/edge-value.ts";
import { PAINTERS, type Painter, type PainterName } from "../../render/pieces/index.ts";
import type { ExtraColors } from "../extra.ts";
import { type FillPlay, lights } from "../play.ts";
import { edgePaintOf, edgeTextOf } from "../text-format.ts";
import {
  COUNT_INKS,
  markSlots,
  pieceSlots,
  REGION_SURFACES,
  tintFills,
} from "./palette-slots.ts";
import { TRAPPED } from "./tile-word.ts";

// The board's own slots; each painter's follow.
export const COL_GRID = FIRST_GAME_SLOT;
/** The surface of a cell not yet decided. */
export const COL_CELL = FIRST_GAME_SLOT + 1;
/** The clues, and a link: the player's own notation is drawn in the clues'
 * ink. */
export const COL_INK = FIRST_GAME_SLOT + 2;
export const COL_ERRTEXT = FIRST_GAME_SLOT + 3;
/** A line's fixed label, quieter than its clue. */
export const COL_LABEL = FIRST_GAME_SLOT + 4;
const FIRST_PAINTER_SLOT = FIRST_GAME_SLOT + 5;

/** A value's painter and the slot of each of its colors. */
export type Placed<P = Painter> = {
  readonly painter: P;
  readonly slot: readonly number[];
};

/** The slot of value `v`'s color, where its piece is that color alone
 * (`Painter.swatch`), for the key placing it; `null` for any other. */
export function swatchOf(
  byValue: ReadonlyMap<number, Placed>,
  v: number,
): number | null {
  const placed = byValue.get(v);
  const at = placed?.painter.swatch;
  return placed === undefined || at === undefined ? null : placed.slot[at];
}

/**
 * The palette's slots past the board's own: each painter's colors, one slot
 * a named color however many painters draw in it; then the lifted surface
 * under a value the cell was dealt, after the painters' so a board without
 * one numbers them as before; then a number's over a dark piece
 * (`COL_NUMBER_LIGHT`) and its two done colors, which only a board with
 * numbers fills. The board's ink is {@link COL_INK}. On an answer on the
 * edges (`onEdges`) each value's painter is an edge painter
 * (`EDGE_VALUE_PAINTERS`), in `edgeByValue`, and `byValue` is empty.
 */
export function fillSlots(
  play: FillPlay,
  onEdges = false,
  /** The painter of a set-off square, on a board opened a square at a
   * time. */
  trap: string | null = null,
): {
  painted: ReadonlyMap<string, Placed<Painter | EdgeValuePainter>>;
  byValue: ReadonlyMap<number, Placed>;
  edgeByValue: ReadonlyMap<number, Placed<EdgeValuePainter>>;
  COL_GIVEN: number;
  COL_NUMBER_LIGHT: number;
} {
  const painted = new Map<string, Placed<Painter | EdgeValuePainter>>();
  const byValue = new Map<number, Placed>();
  const edgeByValue = new Map<number, Placed<EdgeValuePainter>>();
  const slotOf = new Map<Color, number>();
  // Painters sharing one `colors` draw in its colors whatever the
  // background, so they share its slots: a color derived from the
  // background is a new array each call, which `slotOf` cannot match.
  const slotsOf = new Map<Painter["colors"], number[]>();
  let next = FIRST_PAINTER_SLOT;
  const place = <P extends Painter | EdgeValuePainter>(
    name: string,
    painter: P,
  ): Placed<P> => {
    const got = painted.get(name);
    if (got !== undefined) return got as Placed<P>;
    const shared = slotsOf.get(painter.colors);
    const slot =
      shared ??
      painter.colors(BLACK).map((c) => {
        const known = slotOf.get(c);
        if (known !== undefined) return known;
        slotOf.set(c, next);
        return next++;
      });
    slotsOf.set(painter.colors, slot);
    const placed = { painter, slot };
    painted.set(name, placed);
    return placed;
  };
  if (onEdges)
    for (const [v, { paint }] of Object.entries(play.values ?? {}))
      edgeByValue.set(
        Number(v),
        place(edgePaintOf(play, Number(v), paint), edgeTextOf(play)[Number(v)]),
      );
  else
    for (const [v, { paint }] of [
      ...Object.entries(play.values ?? {}),
      ...Object.entries(play.given ?? {}),
      ...Object.entries(play.numbers?.pictures?.paint ?? {}).map(
        ([v, paint]) => [v, { paint }] as const,
      ),
    ]) {
      if (!(paint in PAINTERS)) throw new Error(`play: no painter ${paint}`);
      byValue.set(Number(v), place(paint, PAINTERS[paint as PainterName]));
    }
  if (trap !== null) {
    if (!(trap in PAINTERS)) throw new Error(`probed: no painter ${trap}`);
    byValue.set(TRAPPED, place(trap, PAINTERS[trap as PainterName]));
  }
  return { painted, byValue, edgeByValue, COL_GIVEN: next, COL_NUMBER_LIGHT: next + 1 };
}

/** Every slot a board's look takes past the board's own, and its colors. */
export interface FillPalette {
  readonly byValue: ReadonlyMap<number, Placed>;
  readonly edgeByValue: ReadonlyMap<number, Placed<EdgeValuePainter>>;
  readonly COL_GIVEN: number;
  readonly COL_NUMBER_LIGHT: number;
  readonly COL_NUMBER_LIGHT_DONE: number;
  readonly COL_NUMBER_DONE: number;
  readonly COL_WALL: number;
  readonly COL_REGION: number;
  readonly COL_DOT: number;
  readonly COL_DOT_LIGHT: number;
  readonly COL_WASH: number;
  /** Whether the cursor is {@link COL_HIGHLIGHT} on the cell's surface, and
   * no corners. */
  readonly washesCursor: boolean;
  readonly COL_HIGHLIGHT: number;
  /** A lit slot's wash, where the board probes. */
  readonly COL_LIT: number;
  /** The check's button, where the board is checked. */
  readonly COL_CHECK: number;
  /** On a board opened a square at a time, the surface of a square that
   * breaks a rule, and the first of the numbers' inks ({@link COUNT_INKS}),
   * number `n` this one plus `n - 1`. */
  readonly COL_BROKEN: number;
  readonly COL_COUNT: number;
  /** On a board of rows, a score's dark peg and, one past it, its light
   * one. Where rows are scored by place, the fill under a value in its place,
   * the disc under one elsewhere, the ink on the fill, and the faint ink of a
   * value marked neither. */
  readonly COL_SCORE: number;
  readonly COL_ENTRY: number;
  readonly COL_PENCIL: number;
  readonly COL_PENCIL_BODY: number;
  readonly COL_DONE: number;
  readonly COL_ALONG_ROW: number;
  readonly COL_ALONG_COLUMN: number;
  readonly COL_ALONG_INK: number;
  readonly COL_PREVIEW: number;
  /** Highlight `k`'s slot is this one plus `k`. */
  readonly COL_HIGHLIGHT_PAINT: number;
  /** A struck part's glyph, where the board's presses strike. */
  readonly COL_STRIKE: number;
  /** The ink a hint's strike through a note is drawn in. */
  readonly COL_HINT_STRIKE: number;
  /** A finished region's surface, where the board shades one
   * (`play.closed`). */
  readonly COL_FINISHED: number;
  /** The first of the four fills a colored clue wears (`play.colored`),
   * tint `t` this one plus `t`. */
  readonly COL_TINT: number;
  /** The first of the four line colors a claim's walls take while it may
   * still grow (`play.claims`), line `t` this one plus `t`. */
  readonly COL_TINT_LINE: number;
  /** An arrow a drag under way would draw, and the ring round a clue it may
   * aim at (`aim-drag.ts`). */
  readonly COL_DRAG: number;
  /** A finished region holding a dark clue at a center. */
  readonly COL_DARK_FINISHED: number;
  /** The first of the inks an extra gives numbers (`extra.ts`'s `inkOf`). */
  readonly COL_NUMBER_INK: number;
  /** A line the line being drawn (`play.trace`) would add, and one past it
   * the line it would take up. */
  readonly COL_STROKE: number;
  /** A dark stone's fill and a light one's (`play.stones`). */
  readonly COL_STONE: number;
  /** The first of the colors a line through numbers takes
   * (`play.trace.numbered`), color `k` this one plus `k`; then the ink on a
   * disc filled with each; and the edge drawn under a colored line and
   * disc. */
  readonly COL_CHAIN: number;
  readonly COL_CHAIN_TEXT: number;
  readonly COL_CHAIN_EDGE: number;
  /** The surface of a square holding a line, and one past it the cross on a
   * square marked to hold none (`play.squares`). */
  readonly COL_SQUARE: number;
  readonly COL_DARK: number;
  readonly PENCIL_STYLE: PencilIndicatorStyle;
  colors(background: Color): Color[];
}

/** What a board of `play` has that its palette colors: numbers on cells
 * where `numbered`, a partition drawn as walls where `walled`, filled where
 * `filled` (by default, where walled), its values on the edges where
 * `onEdges`, clues at centers where `centered`, and clues on the cells'
 * corners where `cornered`. */
export interface PaletteShape {
  readonly numbered: boolean;
  readonly walled: boolean;
  readonly onEdges: boolean;
  readonly filled?: boolean;
  readonly centered?: boolean;
  readonly cornered?: boolean;
  /** A board whose squares with no letter are dark (`darkOf`). */
  readonly darkSquares?: boolean;
  /** A board with a probed clue kind, whose lit slots are washed. */
  readonly probed?: boolean;
  /** The painter of a set-off square, on a board opened a square at a
   * time; `null` on any other. */
  readonly trap?: string | null;
  /** A board whose rows are scored by place (`probed.places`). */
  readonly placed?: boolean;
  /** What the board's extras color. */
  readonly extras?: ExtraColors;
}

/** The palette's slots with the shape and flags that place and color them,
 * built once and read by each part of `colors`. */
type PaletteContext = Omit<FillPalette, "colors"> &
  ReturnType<typeof markSlots> &
  ReturnType<typeof pieceSlots> &
  Required<PaletteShape> & {
    readonly play: FillPlay;
    readonly painted: ReturnType<typeof fillSlots>["painted"];
    readonly divided: boolean;
    readonly dotted: boolean;
  };

/** The palette of a board of `play` shaped as `shape` says. */
export function fillPalette(play: FillPlay, shape: PaletteShape): FillPalette {
  const p = paletteContext(play, shape);
  return {
    byValue: p.byValue,
    edgeByValue: p.edgeByValue,
    COL_GIVEN: p.COL_GIVEN,
    COL_NUMBER_LIGHT: p.COL_NUMBER_LIGHT,
    COL_NUMBER_LIGHT_DONE: p.COL_NUMBER_LIGHT_DONE,
    COL_NUMBER_DONE: p.COL_NUMBER_DONE,
    COL_WALL: p.COL_WALL,
    COL_REGION: p.COL_REGION,
    COL_DOT: p.COL_DOT,
    COL_DOT_LIGHT: p.COL_DOT_LIGHT,
    COL_WASH: p.COL_WASH,
    washesCursor: p.washesCursor,
    COL_HIGHLIGHT: p.COL_HIGHLIGHT,
    COL_ENTRY: p.COL_ENTRY,
    COL_PENCIL: p.COL_PENCIL,
    COL_PENCIL_BODY: p.COL_PENCIL_BODY,
    COL_DONE: p.COL_DONE,
    COL_ALONG_ROW: p.COL_ALONG_ROW,
    COL_ALONG_COLUMN: p.COL_ALONG_COLUMN,
    COL_ALONG_INK: p.COL_ALONG_INK,
    COL_PREVIEW: p.COL_PREVIEW,
    COL_HIGHLIGHT_PAINT: p.COL_HIGHLIGHT_PAINT,
    COL_STRIKE: p.COL_STRIKE,
    COL_HINT_STRIKE: p.COL_HINT_STRIKE,
    COL_FINISHED: p.COL_FINISHED,
    COL_TINT: p.COL_TINT,
    COL_TINT_LINE: p.COL_TINT_LINE,
    COL_DRAG: p.COL_DRAG,
    COL_DARK_FINISHED: p.COL_DARK_FINISHED,
    COL_NUMBER_INK: p.COL_NUMBER_INK,
    COL_STROKE: p.COL_STROKE,
    COL_STONE: p.COL_STONE,
    COL_CHAIN: p.COL_CHAIN,
    COL_CHAIN_TEXT: p.COL_CHAIN_TEXT,
    COL_CHAIN_EDGE: p.COL_CHAIN_EDGE,
    COL_SQUARE: p.COL_SQUARE,
    COL_DARK: p.COL_DARK,
    COL_LIT: p.COL_LIT,
    COL_CHECK: p.COL_CHECK,
    COL_BROKEN: p.COL_BROKEN,
    COL_COUNT: p.COL_COUNT,
    COL_SCORE: p.COL_SCORE,
    PENCIL_STYLE: p.PENCIL_STYLE,
    colors: (bg) => paletteColors(p, bg),
  };
}

/** `shape`, all it leaves out filled in. */
const wholeShape = (shape: PaletteShape): Required<PaletteShape> => ({
  ...shape,
  filled: shape.filled ?? shape.walled,
  centered: shape.centered ?? false,
  cornered: shape.cornered ?? false,
  darkSquares: shape.darkSquares ?? false,
  probed: shape.probed ?? false,
  trap: shape.trap ?? null,
  placed: shape.placed ?? false,
  extras: shape.extras ?? {},
});

/** Every slot of a board of `play` shaped as `shape` says. */
function paletteContext(play: FillPlay, shape: PaletteShape): PaletteContext {
  const resolved = wholeShape(shape);
  const { numbered, walled, onEdges, centered, cornered, darkSquares, trap, extras } =
    resolved;
  const { painted, byValue, edgeByValue, COL_GIVEN, COL_NUMBER_LIGHT } = fillSlots(
    play,
    onEdges,
    trap,
  );
  const COL_NUMBER_LIGHT_DONE = COL_GIVEN + 2;
  const COL_NUMBER_DONE = COL_GIVEN + 3;
  /** A part's walls and the player's dividers (`play.dividers`), and the
   * first of the fills a part's cells take: after the numbers' slots, where
   * the board fills them, so a palette has no hole. */
  const COL_WALL = numbered ? COL_GIVEN + 4 : COL_GIVEN + 1;
  const COL_REGION = COL_WALL + 1;
  const divided = play.dividers === true || play.walls === true;
  /** A dealt cell's dot (`play.dotted`): dark on a light piece, light on a
   * dark one, after the walls and the regions' fills where the board has
   * them, so a palette has no hole; and a clue at a center's disc, white or
   * black. */
  const dotted = play.dotted === true || centered;
  const COL_DOT = walled
    ? COL_REGION + REGION_SURFACES.length
    : divided
      ? COL_REGION
      : COL_WALL;
  const COL_DOT_LIGHT = COL_DOT + 1;
  /** A washed cell's surface (`play.wash`), after the dots' where the board
   * has them. */
  const COL_WASH = dotted ? COL_DOT + 2 : COL_DOT;
  const marks = markSlots(play, COL_WASH, cornered, extras);
  const pieces = pieceSlots(
    play,
    marks.COL_FINISHED,
    centered,
    darkSquares,
    trap,
    extras.numberInks?.length ?? 0,
  );
  return {
    ...resolved,
    ...marks,
    ...pieces,
    play,
    painted,
    byValue,
    edgeByValue,
    divided,
    dotted,
    COL_GIVEN,
    COL_NUMBER_LIGHT,
    COL_NUMBER_LIGHT_DONE,
    COL_NUMBER_DONE,
    COL_WALL,
    COL_REGION,
    COL_DOT,
    COL_DOT_LIGHT,
    COL_WASH,
    PENCIL_STYLE: {
      background: COL_BACKGROUND,
      body: marks.COL_PENCIL_BODY,
      ink: COL_GRID,
    },
  };
}

function paletteColors(p: PaletteContext, bg: Color): Color[] {
  const out = rolePalette(bg);
  boardColors(p, out, bg);
  markColors(p, out, bg);
  pieceColors(p, out, bg);
  for (const { painter, slot } of p.painted.values())
    painter.colors(bg).forEach((c, i) => {
      out[slot[i]] = c;
    });
  return out;
}

function boardColors(p: PaletteContext, out: Color[], bg: Color): void {
  const {
    play,
    numbered,
    walled,
    divided,
    dotted,
    COL_GIVEN,
    COL_NUMBER_LIGHT,
    COL_NUMBER_LIGHT_DONE,
    COL_NUMBER_DONE,
    COL_WALL,
    COL_REGION,
    COL_DOT,
    COL_DOT_LIGHT,
  } = p;
  out[COL_GRID] = surfaceGrid(bg);
  out[COL_CELL] = cellSurface(bg);
  out[COL_INK] = INK;
  out[COL_ERRTEXT] = ERROR_TEXT;
  out[COL_LABEL] = GRID_DARK;
  out[COL_GIVEN] = GIVEN_SURFACE;
  if (numbered) {
    // Pinned and not ink: it is read against the piece, whose own
    // lightness barely moves between the schemes.
    out[COL_NUMBER_LIGHT] = WHITE;
    // A gray between the piece and its white number in both schemes.
    out[COL_NUMBER_LIGHT_DONE] = GRAY_WASH;
    out[COL_NUMBER_DONE] = CLEAR_MARK;
  }
  if (walled || divided) out[COL_WALL] = INK;
  // Structure, not ink, between lines a player draws: an ink wall read as
  // one (the owner, 2026-10-23, of Path's).
  if (play.walls === true && play.trace !== undefined) out[COL_WALL] = wallFill(bg);
  if (walled) {
    REGION_SURFACES.forEach((fill, k) => {
      out[COL_REGION + k] = fill;
    });
  }
  if (dotted) {
    // Pinned and not ink or paper: each dot is read against a piece whose
    // own lightness barely moves between the schemes, and a hint names a
    // disc white or black.
    out[COL_DOT] = BLACK;
    out[COL_DOT_LIGHT] = WHITE;
  }
}

/** What the player puts on the board and the board answers with: the
 * washes, the selection, typed entries and notes, the highlights, and
 * the regions finished and tinted. */
function markColors(p: PaletteContext, out: Color[], bg: Color): void {
  const {
    play,
    filled,
    typed,
    washesCursor,
    marksDone,
    along,
    notes,
    penciled,
    struck,
    extras,
    COL_WASH,
    COL_HIGHLIGHT,
    COL_ENTRY,
    COL_DONE,
    COL_ALONG_ROW,
    COL_ALONG_COLUMN,
    COL_ALONG_INK,
    COL_PREVIEW,
    COL_PENCIL,
    COL_PENCIL_BODY,
    COL_HIGHLIGHT_PAINT,
    COL_STRIKE,
    COL_HINT_STRIKE,
    COL_FINISHED,
    COL_TINT,
    COL_TINT_LINE,
  } = p;
  // The wash step, not plain yellow: a washed cell is a large fill under the
  // pieces and must read as the board, lit, not as an object on it.
  if (play.wash !== undefined) out[COL_WASH] = YELLOW_WASH;
  if (washesCursor && !typed) out[COL_HIGHLIGHT] = highlightWash(bg);
  if (typed) {
    // The region wash is tuned to sit among the fills; on the cell surface
    // the cells' own wash stands apart from it.
    out[COL_HIGHLIGHT] = filled ? regionHighlightWash(bg) : highlightWash(bg);
    out[COL_ENTRY] = PLAYER_ENTRY;
    if (marksDone) out[COL_DONE] = clueDoneColor(bg);
    if (along) {
      // A strong fill each way, which the ink on it is paper against in
      // both schemes, as the selection's own wash is not.
      out[COL_ALONG_ROW] = BLUE_BOLD;
      out[COL_ALONG_COLUMN] = ORANGE_BOLD;
      out[COL_ALONG_INK] = PAPER;
      out[COL_PREVIEW] = previewInk(bg);
    }
  }
  if (notes || penciled) {
    out[COL_PENCIL] = pencilColor(bg);
    out[COL_PENCIL_BODY] = PENCIL_BODY;
  }
  (play.highlights ?? []).forEach(({ paint }, k) => {
    out[COL_HIGHLIGHT_PAINT + k] =
      paint === "goal" ? GOAL_WASH : paint === "error" ? ERROR_WASH : fadedPiece(bg);
  });
  // An extra's spotlight, one past the highlights.
  if (extras.spotlight !== undefined)
    out[COL_HIGHLIGHT_PAINT + (play.highlights?.length ?? 0)] = extras.spotlight;
  // A lit item's squares (`lights`): where it could go, the goal's
  // color, which neither pick takes.
  if (lights(play))
    out[COL_HIGHLIGHT_PAINT + (play.highlights?.length ?? 0)] = GOAL_WASH;
  // Upstream Magnets' blue `?`, bold: the notes' pencil is too pale to
  // stay legible under the hint's stripes on the dark cell.
  if (struck) out[COL_STRIKE] = BLUE_BOLD;
  if (notes) out[COL_HINT_STRIKE] = HINT_STRIKE;
  if (play.closed === true || play.finished === true) out[COL_FINISHED] = REGION_DONE;
  tintFills(play).forEach((fill, k) => {
    out[COL_TINT + k] = fill;
  });
  if (play.colored !== undefined && play.claims !== undefined)
    REGION_LINES.forEach((line, k) => {
      out[COL_TINT_LINE + k] = line;
    });
}

/** The colors of a square marked to hold a line and one marked to hold none:
 * where that one is shaded, the shading games' pair. */
const squareColors = (paint?: "shade"): readonly [Color, Color] =>
  paint === "shade" ? [CLEAR, SHADED] : [HELD_SQUARE, RULED_OUT];

/** The pieces' own colors and the scores': number inks, strokes, stones,
 * chains, squares, the drag, the probe's and the check's, and a score's
 * pegs. */
function pieceColors(p: PaletteContext, out: Color[], bg: Color): void {
  const {
    play,
    chained,
    darkSquares,
    aiming,
    centered,
    probed,
    placed,
    trap,
    extras,
    COL_NUMBER_INK,
    COL_STROKE,
    COL_STONE,
    COL_CHAIN,
    COL_CHAIN_TEXT,
    COL_CHAIN_EDGE,
    COL_SQUARE,
    COL_DARK,
    COL_DRAG,
    COL_DARK_FINISHED,
    COL_LIT,
    COL_CHECK,
    COL_SCORE,
    COL_GIVEN,
    COL_BROKEN,
    COL_COUNT,
  } = p;
  (extras.numberInks ?? []).forEach((ink, k) => {
    out[COL_NUMBER_INK + k] = ink;
  });
  if (play.trace !== undefined) {
    out[COL_STROKE] = DRAG_ADD;
    out[COL_STROKE + 1] = DRAG_REMOVE;
  }
  // Pinned and not ink or paper: a hint names a stone black or white.
  if (play.stones !== undefined) {
    out[COL_STONE] = BLACK;
    out[COL_STONE + 1] = WHITE;
  }
  if (chained) {
    for (let k = 0; k < CHAIN_COLORS; k++) {
      out[COL_CHAIN + k] = FREE[k];
      out[COL_CHAIN_TEXT + k] = FREE_TEXT[k];
    }
    // `BLACK`, not `INK`: the edge is what a pale color's line reads against
    // in the light scheme, and on the dark board it vanishes.
    out[COL_CHAIN_EDGE] = BLACK;
  }
  if (play.squares !== undefined) {
    [out[COL_SQUARE], out[COL_SQUARE + 1]] = squareColors(play.squares.paint);
  }
  if (darkSquares) out[COL_DARK] = wallFill(bg);
  // An authored color, not a tint of the board: the player steers by it.
  if (aiming) out[COL_DRAG] = DRAG_ADD;
  if (centered && play.closed === true) out[COL_DARK_FINISHED] = darkRegion(bg);
  if (probed) out[COL_LIT] = highlightWash(bg);
  if (play.check !== undefined) out[COL_CHECK] = GREEN;
  // Pinned and not ink or paper: the two are told apart by which is dark.
  if (play.pegs !== undefined) {
    out[COL_SCORE] = BLACK;
    out[COL_SCORE + 1] = WHITE;
  }
  // Told by shape as well as color: a square filled, a disc, faint ink.
  if (placed) {
    out[COL_SCORE] = SHADED;
    out[COL_SCORE + 1] = GOAL;
    out[COL_SCORE + 2] = PAPER;
    out[COL_SCORE + 3] = clueDoneColor(cellSurface(bg));
  }
  if (trap !== null) {
    out[COL_GIVEN] = GIVEN_SURFACE;
    out[COL_BROKEN] = ERROR_WASH;
    COUNT_INKS.forEach((ink, k) => {
      out[COL_COUNT + k] = ink;
    });
  }
}
