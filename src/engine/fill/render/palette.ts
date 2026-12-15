/**
 * A fill board's palette: the board's own slots, each painter's, and the
 * slots a board fills only where it has what they color. A slot a board does
 * not use takes no number, so a palette has no hole.
 */

import {
  BLACK,
  BLUE,
  BLUE_BOLD,
  FREE,
  FREE_TEXT,
  GRAY,
  GRAY_WASH,
  GREEN,
  GREEN_WASH,
  ORANGE_BOLD,
  RED,
  RED_BOLD,
  REGION_FILLS,
  REGION_LINES,
  TEAL,
  WHITE,
  YELLOW_WASH,
} from "../../color/colors.ts";
import {
  CLEAR_MARK,
  cellSurface,
  clueDoneColor,
  DRAG_ADD,
  DRAG_REMOVE,
  darkRegion,
  ERROR_TEXT,
  ERROR_WASH,
  fadedPiece,
  GOAL,
  GOAL_WASH,
  GRID_DARK,
  givenSurface,
  HELD_SQUARE,
  HINT_STRIKE,
  highlightWash,
  INK,
  PAPER,
  PENCIL_BODY,
  pencilColor,
  playerEntryColor,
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
import type { FillPlay } from "../play.ts";
import { edgePaintOf, edgeTextOf } from "../text-format.ts";
import { TRAPPED } from "./tile-word.ts";

/** The fills a dealt partition's parts take: the region palette's first four,
 * as Star Battle's. */
export const REGION_SURFACES = REGION_FILLS.slice(0, 4);

/** The inks of the numbers on a board opened a square at a time, from 1:
 * upstream mines.c's, and by now what a player expects each number to look
 * like. */
const COUNT_INKS: readonly Color[] = [
  BLUE,
  GREEN,
  RED,
  BLUE_BOLD,
  RED_BOLD,
  TEAL,
  INK,
  GRAY,
];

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
      painter.colors([0, 0, 0]).map((c) => {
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
  readonly COL_PICK: number;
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

/** The palette of a board of `play`, with numbers on cells where `numbered`,
 * a partition drawn as walls where `walled`, filled where `filled` too, its
 * values on the edges where `onEdges`, clues at centers where `centered`,
 * and clues on the cells' corners where `cornered`. */
export function fillPalette(
  play: FillPlay,
  numbered: boolean,
  walled: boolean,
  onEdges: boolean,
  filled = walled,
  centered = false,
  cornered = false,
  /** A board whose squares with no letter are dark (`darkOf`). */
  darkSquares = false,
  /** A board with a probed clue kind, whose lit slots are washed. */
  probed = false,
  /** The painter of a set-off square, on a board opened a square at a
   * time; `null` on any other. */
  trap: string | null = null,
  /** A board whose rows are scored by place (`probed.places`). */
  placed = false,
): FillPalette {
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
  const {
    typed,
    washesCursor,
    COL_HIGHLIGHT,
    COL_ENTRY,
    notes,
    tied,
    COL_PENCIL,
    COL_PENCIL_BODY,
    marksDone,
    COL_DONE,
    along,
    COL_ALONG_ROW,
    COL_ALONG_COLUMN,
    COL_ALONG_INK,
    COL_PREVIEW,
    COL_HIGHLIGHT_PAINT,
    struck,
    COL_STRIKE,
    COL_HINT_STRIKE,
    COL_FINISHED,
  } = markSlots(play, COL_WASH, cornered);
  const {
    COL_TINT,
    COL_TINT_LINE,
    aiming,
    COL_DRAG,
    COL_DARK_FINISHED,
    COL_PICK,
    COL_STROKE,
    COL_STONE,
    chained,
    COL_CHAIN,
    COL_CHAIN_TEXT,
    COL_CHAIN_EDGE,
    COL_SQUARE,
    COL_DARK,
    COL_LIT,
    COL_CHECK,
    COL_BROKEN,
    COL_COUNT,
    COL_SCORE,
  } = pieceSlots(play, COL_FINISHED, centered, darkSquares, trap);
  const PENCIL_STYLE: PencilIndicatorStyle = {
    background: COL_BACKGROUND,
    body: COL_PENCIL_BODY,
    ink: COL_GRID,
  };

  /** The board's own surfaces: its grid, cells, ink and givens, a
   * numbered piece's numbers, the walls and regions, and the dots. */
  function boardColors(out: Color[], bg: Color): void {
    out[COL_GRID] = surfaceGrid(bg);
    out[COL_CELL] = cellSurface(bg);
    out[COL_INK] = INK;
    out[COL_ERRTEXT] = ERROR_TEXT;
    out[COL_LABEL] = GRID_DARK;
    out[COL_GIVEN] = givenSurface(bg);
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
  function markColors(out: Color[], bg: Color): void {
    // The wash step, not plain yellow: a washed cell is a large fill under the
    // pieces and must read as the board, lit, not as an object on it.
    if (play.wash !== undefined) out[COL_WASH] = YELLOW_WASH;
    if (washesCursor && !typed) out[COL_HIGHLIGHT] = highlightWash(bg);
    if (typed) {
      // The region wash is tuned to sit among the fills; on the cell surface
      // the cells' own wash stands apart from it.
      out[COL_HIGHLIGHT] = filled ? regionHighlightWash(bg) : highlightWash(bg);
      out[COL_ENTRY] = playerEntryColor(bg);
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
    if (notes || tied) {
      out[COL_PENCIL] = pencilColor(bg);
      out[COL_PENCIL_BODY] = PENCIL_BODY;
    }
    (play.highlights ?? []).forEach(({ paint }, k) => {
      out[COL_HIGHLIGHT_PAINT + k] =
        paint === "goal" ? GOAL_WASH : paint === "error" ? ERROR_WASH : fadedPiece(bg);
    });
    // The band's spotlight, one past the highlights, in a hue none of them
    // or the selection's wash takes.
    if (play.band === true)
      out[COL_HIGHLIGHT_PAINT + (play.highlights?.length ?? 0)] = GREEN_WASH;
    // A lit set's or word's squares (`play.sets`, `play.dictionary`): where
    // it could go, the goal's color, which neither pick takes.
    if (play.sets !== undefined || play.dictionary !== undefined)
      out[COL_HIGHLIGHT_PAINT + (play.highlights?.length ?? 0)] = GOAL_WASH;
    // Upstream Magnets' blue `?`, bold: the notes' pencil is too pale to
    // stay legible under the hint's stripes on the dark cell.
    if (struck) out[COL_STRIKE] = BLUE_BOLD;
    if (notes) out[COL_HINT_STRIKE] = HINT_STRIKE;
    if (play.closed === true || play.finished === true) out[COL_FINISHED] = REGION_DONE;
    if (play.colored !== undefined)
      REGION_SURFACES.forEach((fill, k) => {
        out[COL_TINT + k] = fill;
      });
    if (play.colored !== undefined && play.claims !== undefined)
      REGION_LINES.forEach((line, k) => {
        out[COL_TINT_LINE + k] = line;
      });
  }

  /** The pieces' own colors and the scores': picks, strokes, stones,
   * chains, squares, the drag, the probe's and the check's, and a score's
   * pegs. */
  function pieceColors(out: Color[], bg: Color): void {
    // Upstream Dominosa's two highlight colors.
    if (play.picks !== undefined) {
      out[COL_PICK] = RED;
      out[COL_PICK + 1] = GREEN;
    }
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
      out[COL_SQUARE] = HELD_SQUARE;
      out[COL_SQUARE + 1] = RULED_OUT;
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
      out[COL_GIVEN] = givenSurface(bg);
      out[COL_BROKEN] = ERROR_WASH;
      COUNT_INKS.forEach((ink, k) => {
        out[COL_COUNT + k] = ink;
      });
    }
  }

  function colors(bg: Color): Color[] {
    const out = rolePalette(bg);
    boardColors(out, bg);
    markColors(out, bg);
    pieceColors(out, bg);
    for (const { painter, slot } of painted.values())
      painter.colors(bg).forEach((c, i) => {
        out[slot[i]] = c;
      });
    return out;
  }

  return {
    byValue,
    edgeByValue,
    COL_GIVEN,
    COL_NUMBER_LIGHT,
    COL_NUMBER_LIGHT_DONE,
    COL_NUMBER_DONE,
    COL_WALL,
    COL_REGION,
    COL_DOT,
    COL_DOT_LIGHT,
    COL_WASH,
    washesCursor,
    COL_HIGHLIGHT,
    COL_ENTRY,
    COL_PENCIL,
    COL_PENCIL_BODY,
    COL_DONE,
    COL_ALONG_ROW,
    COL_ALONG_COLUMN,
    COL_ALONG_INK,
    COL_PREVIEW,
    COL_HIGHLIGHT_PAINT,
    COL_STRIKE,
    COL_HINT_STRIKE,
    COL_FINISHED,
    COL_TINT,
    COL_TINT_LINE,
    COL_DRAG,
    COL_DARK_FINISHED,
    COL_PICK,
    COL_STROKE,
    COL_STONE,
    COL_CHAIN,
    COL_CHAIN_TEXT,
    COL_CHAIN_EDGE,
    COL_SQUARE,
    COL_DARK,
    COL_LIT,
    COL_CHECK,
    COL_BROKEN,
    COL_COUNT,
    COL_SCORE,
    PENCIL_STYLE,
    colors,
  };
}

/** The slots of what the player puts on the board, from `COL_WASH`: the
 * selection, typed entries and notes, the done gray, the sites' washes, the
 * highlights, the strikes and the finished shade; with the flags that place
 * them. */
function markSlots(play: FillPlay, COL_WASH: number, cornered: boolean) {
  /** On a board of numbers (`play.numbers`), the selected cell's wash and a
   * number the player typed, after the wash's slot where the board has one. */
  const typed = play.numbers !== undefined;
  /** The cursor is a wash on the cell's surface and not corners: on a board
   * of numbers, whose selection it is, and where clues on the cells' corners
   * would hide them. */
  const washesCursor = typed || cornered;
  const COL_HIGHLIGHT = play.wash !== undefined ? COL_WASH + 1 : COL_WASH;
  const COL_ENTRY = COL_HIGHLIGHT + 1;
  /** On a board that keeps notes (`play.notes`) or ties (`play.tie`), their
   * pencil and the pencil-mode indicator's body. */
  const notes = play.notes === true;
  const tied = play.tie !== undefined;
  // A board of no numbers fills neither slot before these, so its pencil
  // takes the first of them that is free.
  const COL_PENCIL = typed ? COL_ENTRY + 1 : washesCursor ? COL_ENTRY : COL_HIGHLIGHT;
  const COL_PENCIL_BODY = COL_PENCIL + 1;
  /** Where the player marks clues done (`play.done`, a board of numbers'),
   * a done clue's gray, after the notes' slots where the board keeps them;
   * a row of counts grays a value all placed in it too, and a list a record
   * it strikes, and a band a value placed. */
  const marksDone =
    Object.keys(play.done ?? {}).length > 0 ||
    Object.keys(play.counts ?? {}).length > 0 ||
    play.list !== undefined ||
    play.band === true;
  const COL_DONE = notes ? COL_PENCIL_BODY + 1 : COL_ENTRY + 1;
  /** Where typing goes along the list's sites (`play.along`), the washes of
   * the row's site and the column's through the selection, the ink on
   * them, and a held record's values previewed, after the done gray. */
  const along = play.along !== undefined;
  const COL_ALONG_ROW = COL_DONE + 1;
  const COL_ALONG_COLUMN = COL_DONE + 2;
  const COL_ALONG_INK = COL_DONE + 3;
  const COL_PREVIEW = COL_DONE + 4;
  /** Each of the player's highlights (`play.highlights`), in their order,
   * after every slot above the board uses. */
  const COL_HIGHLIGHT_PAINT = !typed
    ? tied
      ? COL_PENCIL_BODY + 1
      : washesCursor
        ? COL_ENTRY
        : COL_HIGHLIGHT
    : along
      ? COL_PREVIEW + 1
      : marksDone
        ? COL_DONE + 1
        : COL_DONE;
  /** A struck part's glyph (`play.click.strike`), past the highlights and
   * the band's spotlight. */
  const struck = typeof play.click === "object" && play.click.strike !== undefined;
  const COL_STRIKE =
    COL_HIGHLIGHT_PAINT +
    (play.highlights?.length ?? 0) +
    (play.band === true || play.sets !== undefined || play.dictionary !== undefined
      ? 1
      : 0);
  /** On a board that keeps notes, the ink a hint strikes one in
   * (`HINT_STRIKE`), past the struck part's glyph where the board has one. */
  const COL_HINT_STRIKE = struck ? COL_STRIKE + 1 : COL_STRIKE;
  /** A finished region's surface (`play.closed`), past the hint's strike
   * where the board keeps notes. */
  const COL_FINISHED = notes ? COL_HINT_STRIKE + 1 : COL_HINT_STRIKE;
  return {
    typed,
    washesCursor,
    COL_HIGHLIGHT,
    COL_ENTRY,
    notes,
    tied,
    COL_PENCIL,
    COL_PENCIL_BODY,
    marksDone,
    COL_DONE,
    along,
    COL_ALONG_ROW,
    COL_ALONG_COLUMN,
    COL_ALONG_INK,
    COL_PREVIEW,
    COL_HIGHLIGHT_PAINT,
    struck,
    COL_STRIKE,
    COL_HINT_STRIKE,
    COL_FINISHED,
  };
}

/** The slots of the pieces and the scores, from `COL_FINISHED`: the tints,
 * the drag, the picks, strokes, stones, chains, squares, the probe's and
 * the check's, and a score's pegs; with the flags that place them. */
function pieceSlots(
  play: FillPlay,
  COL_FINISHED: number,
  centered: boolean,
  darkSquares: boolean,
  trap: string | null,
) {
  /** The colored clues' fills (`play.colored`), past the finished shade. */
  const COL_TINT =
    COL_FINISHED + (play.closed === true || play.finished === true ? 1 : 0);
  /** The claims' line colors (`play.claims`), past the fills. */
  const COL_TINT_LINE = COL_TINT + REGION_SURFACES.length;
  /** The aim drag's color, on a board whose arrows aim at clues at centers,
   * past the slots above it uses. */
  const colored = play.colored !== undefined;
  const aiming = centered && play.links !== undefined;
  const COL_DRAG =
    colored && play.claims !== undefined
      ? COL_TINT_LINE + REGION_LINES.length
      : colored
        ? COL_TINT_LINE
        : COL_TINT;
  /** A finished region holding a dark clue at a center (Galaxies' black
   * dot), past the drag's color. */
  const COL_DARK_FINISHED = COL_DRAG + 1;
  /** The two picks' numbers (`play.picks`), past the slots above it uses. */
  const COL_PICK =
    centered && play.closed === true
      ? COL_DARK_FINISHED + 1
      : aiming
        ? COL_DRAG + 1
        : COL_DRAG;
  /** A board of drawn lines picks no number, so its stroke's colors are
   * where the picks' would be. */
  const COL_STROKE = COL_PICK;
  /** The stones' two colors (`play.stones`), past the stroke's or the
   * picks' where the board has either. */
  const COL_STONE =
    COL_PICK + (play.trace === undefined && play.picks === undefined ? 0 : 2);
  /** Whether pieces of line take colors: by their numbers, or by the boxes
   * they fill. */
  const chained = play.trace?.numbered !== undefined || play.boxes !== undefined;
  /** The pieces of line's colors, past the stones'. */
  const COL_CHAIN = COL_STONE + (play.stones === undefined ? 0 : 2);
  const COL_CHAIN_TEXT = COL_CHAIN + CHAIN_COLORS;
  const COL_CHAIN_EDGE = COL_CHAIN_TEXT + CHAIN_COLORS;
  /** The squares' marks' colors, past the chains' where the board has them. */
  const COL_SQUARE = chained ? COL_CHAIN_EDGE + 1 : COL_CHAIN;
  /** A dark square's fill, past the squares' marks': a slot of its own, since
   * the walls' is another's on a board with none. */
  const COL_DARK = play.squares !== undefined ? COL_SQUARE + 2 : COL_SQUARE;
  /** The wash of a lit slot (`probe.ts`), past the dark squares' fill. */
  const COL_LIT = darkSquares ? COL_DARK + 1 : COL_DARK;
  /** The check's button, past the lit slots' wash: a checked board probes. */
  const COL_CHECK = COL_LIT + 1;
  /** A broken square's surface and the numbers' inks, on a board opened a
   * square at a time, past the button's color where the board has one. */
  const COL_BROKEN = play.check !== undefined ? COL_CHECK + 1 : COL_CHECK;
  const COL_COUNT = COL_BROKEN + 1;
  /** A score's two pegs (`play.pegs`), past the numbers' inks where the board
   * has them. */
  const COL_SCORE = trap === null ? COL_BROKEN : COL_COUNT + COUNT_INKS.length;
  return {
    COL_TINT,
    COL_TINT_LINE,
    colored,
    aiming,
    COL_DRAG,
    COL_DARK_FINISHED,
    COL_PICK,
    COL_STROKE,
    COL_STONE,
    chained,
    COL_CHAIN,
    COL_CHAIN_TEXT,
    COL_CHAIN_EDGE,
    COL_SQUARE,
    COL_DARK,
    COL_LIT,
    COL_CHECK,
    COL_BROKEN,
    COL_COUNT,
    COL_SCORE,
  };
}
