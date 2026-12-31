/**
 * What an extra is: something a description's `play:` puts on a board beside
 * what the board's mode gives it, the same in every mode drawn on the grid. An
 * extra is one record, listed in `extras.ts`; the shared modules run the list
 * and name none. (`play.numbers.features` are something else: the sets a
 * board's values are, `features.ts`.)
 */

import type { GameDrawing, GamePref, UiUpdate } from "../contract/game.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import { type SlotOf, uiSlot } from "../input/ui-slot.ts";
import type { LiveErrors } from "../render/live-errors.ts";
import type { OverlaySidecar } from "../render/overlay-sidecar.ts";
import type { TileCache } from "../render/tile-cache.ts";
import type { FillMistake } from "./answer.ts";
import type { FillBoard, FillModule } from "./board.ts";
import type { ButtonExtra } from "./button-extra.ts";
import type { FillMove } from "./notes.ts";
import type { FillPlay, FillUi, TwoValued } from "./play.ts";
import type { Carried } from "./render/carried.ts";
import type { Beneath, FillMetrics } from "./render/geometry.ts";
import type { TileFrame } from "./render/layers/layer.ts";
import type { FillPalette } from "./render/palette.ts";
import type { FillRenderModule, FillSetup } from "./render/setup.ts";
import type { SiteFrame } from "./render/sites/site.ts";
import type { TracedMarks } from "./trace-extra.ts";
import type { TypedExtra } from "./typed-extra.ts";

/** An extra's part of the `Ui` (`input/ui-slot.ts`), under its own key. */
export const extraSlot = <T extends object>(key: string): SlotOf<FillUi, T> =>
  uiSlot<FillUi, T>("fill", key);

/** A record of a clue at the board, as the text copy prints it: a value, and
 * the number beside it. */
export interface BoardRecord {
  readonly value: number;
  readonly count: number;
}

/** A color over whole squares. */
export interface CellWash {
  /** On a board whose background is `bg`. */
  color(bg: Color): Color;
  /** Whether it is the color of the square's piece, drawn quieter, and leaves
   * the surface as it was. */
  readonly faded?: true;
}

/** What an extra colors, each where its slot is in every board's palette
 * (`render/palette-slots.ts`). */
export interface ExtraColors {
  /** The inks {@link DrawnExtra.inkOf} gives numbers. */
  readonly numberInks?: readonly Color[];
  /** Whether it draws what is all placed in the done gray. */
  readonly graysPlaced?: true;
  /** The washes {@link DrawnExtra.lit} lays. */
  readonly washes?: readonly CellWash[];
  /** Whether the board has a notes mode for it, what is marked in which is
   * drawn in pencil. */
  readonly penciled?: true;
  /** Whether it draws in pencil on a board with no notes mode for it. */
  readonly pencils?: true;
  /** The colors of the shapes of {@link DrawnExtra.whole}. */
  readonly tints?: readonly Color[];
  /** The line colors of the sides {@link DrawnExtra.tints} tints, one a fill
   * of a colored clue's. */
  readonly tintLines?: readonly Color[];
  /** The colors it draws its own marks in, from `COL_MARK`. */
  readonly marks?: readonly Color[];
  /** Whether it draws {@link DrawnExtra.walls}, in the color of a part's. */
  readonly walls?: true;
}

/** What an extra is drawn on: one game's look. */
export interface ExtraLook {
  readonly module: FillRenderModule;
  readonly play: FillPlay;
  readonly metrics: FillMetrics;
  readonly glyphOf: FillSetup["glyphOf"];
  readonly features: FillSetup["features"];
  marginValues(b: FillBoard): number;
}

/** A press or a key, before the mode sees it: at `p` on the canvas, the board
 * drawn at tile size `ts`. */
export interface ExtraPress {
  readonly b: FillBoard;
  readonly ui: FillUi;
  readonly ts: number;
  readonly p: Point;
  /** As it came, its modifiers on it. */
  readonly button: number;
}

/** What an extra makes of a press: an answer, the key of a value in the
 * press's place, or `pass`, which leaves it to the rest of the board. */
export type ExtraAnswer =
  FillMove | UiUpdate | null | "pass" | { readonly types: number };

/** What an extra's words of the tiles are packed from. */
export interface TilesSeen {
  /** The board as the drag under way would leave it. */
  readonly b: FillBoard;
  readonly ui: FillUi;
  readonly mistakes: readonly FillMistake[];
  /** The edges a step outlines, where the extra has them for its own
   * ({@link DrawnExtra.outlinesSides}). */
  readonly outlined: ReadonlySet<number>;
  /** On an answer on the edges, each square's edge word: what is drawn on its
   * sides (`render/tile-word.ts`). */
  readonly sides: Int32Array;
  readonly errors: LiveErrors;
}

/** A finished piece: its shape, by its color's place, and its squares. */
export interface WholePiece {
  readonly shape: number;
  readonly cells: readonly number[];
}

/** What a mode draws on the shared grid of its own, through the hooks an extra
 * has. */
export interface OwnDrawing {
  readonly colors?: ExtraColors;
  readonly drawn: readonly DrawnExtra[];
}

/** An extra on one game's grid. */
export interface DrawnExtra {
  /** What it draws beneath the board, where a board has at most one thing. */
  readonly beneath?: {
    /** What an error calls it. */
    readonly name: string;
    /** The clue kind drawn there, whose broken records it marks; `null` where
     * it draws no clue. */
    readonly breaks: string | null;
    /** The room it takes beneath a board `w` wide. */
    size(w: number): Beneath;
    paint(f: SiteFrame): void;
  };
  /** What it draws over the gaps between squares, which clear theirs whole. */
  readonly overGaps?: {
    /** What a new drawing of board `b` keeps of it. */
    tiles(b: FillBoard): TileCache;
    paint(f: SiteFrame, tiles: TileCache): void;
  };
  press?(press: ExtraPress): ExtraAnswer;
  /** Lays its washes: `lay(c, k)` puts its wash `k` on square `c`, over any
   * laid there before, an earlier extra's too. */
  lit?(b: FillBoard, ui: FillUi, lay: (c: number, k: number) => void): void;
  /** What it draws in each square's tile, under the cursor. */
  readonly inTiles?: {
    /** The kind of the player's mark drawn there, a mistaken one's drawing
     * its own and not its square's. */
    readonly kind?: string;
    /** Where it lies in the tile: on the square's `piece`, under what is
     * written there, or over its number as a `mark`, under a mistake's outline.
     * Without this, over both. */
    readonly place?: "piece" | "mark";
    /** Packs into the empty `into` a word a square, which its tile is painted
     * again by. */
    pack(into: OverlaySidecar, seen: TilesSeen): void;
    paint(word: number, pal: FillPalette, frame: TileFrame): void;
    /** The color its word gives the square's surface, which a given, a wash over
     * whole squares or a finished region covers; `null` for none. */
    bed?(word: number, pal: FillPalette): number | null;
  };
  /** What a square a step asks to be marked `value` would wear, drawn inside its
   * ring; `null` for nothing. */
  inRing?(value: number): ((dr: GameDrawing, tile: Rect, ink: number) => void) | null;
  /** Whether a side a step reasons from is a mark of its own, which it draws
   * in the outline's color, and no edge's value. */
  readonly outlinesSides?: true;
  /** Rings what a step asks of it, over the tiles. */
  rings?(f: SiteFrame): void;
  /** Which of its inks the number on square `c` takes, from 1, or 0. */
  inkOf?(b: FillBoard, ui: FillUi, c: number): number;
  /** The sides of square `(x, y)` it draws a wall along, as `regionWalls`
   * numbers a wall's. */
  walls?(b: FillBoard, x: number, y: number): number;
  /** Tints squares, and the walls and open edges at them, over what the
   * colored clues do: writes into `out`, each square's tint word
   * (`tile-word.ts`), from `clue`, the fill of the clue each holds, -1 for
   * none. */
  tints?(b: FillBoard, clue: Int32Array, out: Uint32Array): void;
  /** The finished pieces, each its shape and its squares, that wear their
   * shape's color (`ExtraColors.tints`) and no clue's: on their surface, or as
   * the color of the piece drawn there. */
  readonly whole?: {
    readonly wears: "surface" | "piece";
    of(b: FillBoard): readonly WholePiece[];
  };
  /** Whether the player is drawing a line now, which the board is then drawn
   * with, as the release would leave it. */
  stroking?(ui: FillUi): boolean;
  /** Whether the squares are drawn as the dots of a lattice now. */
  latticed?(ui: FillUi): boolean;
  /** The squares highlighted as the cursor's is, beside it. */
  chosen?(b: FillBoard, ui: FillUi): readonly number[];
  /** Whether what it chose stands apart from the cursor: the cursor's square
   * is highlighted only while it chose none, and one the keyboard moved
   * shows its corners. */
  readonly apart?: true;
}

/** An extra. */
export interface FillExtra<D extends DrawnExtra = DrawnExtra> {
  /** Whether a board of `play` has it. */
  has(play: FillPlay): boolean;
  /** Puts what it keeps in a new `Ui`. */
  start?(ui: FillUi, play: FillPlay): void;
  /** Ends what helped find the answer, which a finished board shows without
   * it. */
  won?(ui: FillUi): void;
  /** What a change of board from `old` to `b` does to what it keeps: a move,
   * an undo's or a hint's step. */
  changed?(ui: FillUi, play: FillPlay, old: FillBoard | null, b: FillBoard): void;
  prefs?(play: FillPlay): readonly GamePref<FillUi>[];
  /** The records the text copy prints beneath the grid. */
  records?(play: FillPlay): (b: FillBoard) => readonly BoardRecord[];
  /** What its mark at a square prints in the text copy in place of the square's
   * clue, on an answer on the edges; `null` where it prints none. */
  printed?(play: FillPlay): ((b: FillBoard, c: number) => string | null) | null;
  colors?(play: FillPlay): ExtraColors;
  drawn?(look: ExtraLook): D;
  /** Its input, where the board is one of numbers. */
  typed?(module: FillModule): TypedExtra;
  /** Its input, where the board is one of buttons. */
  readonly pressed?: ButtonExtra;
  /** Its input, where the board's lines are drawn from square to square. */
  traced?(module: FillModule, play: TwoValued): TracedMarks;
  /** Whether a drag of its own is under way, which the board is then drawn as
   * its release would leave it. */
  dragging?(ui: FillUi): boolean;
  /** What it says first in the status line, `null` while it says nothing. */
  status?(ui: FillUi): string | null;
  /** The order it gives the board's lines, rows and columns alike: the line
   * drawn at each place. The board is drawn and pressed as its view
   * (`view.ts`). */
  lines?(b: FillBoard, ui: FillUi): Int32Array;
  /** What it has the pointer hold, `null` while it holds nothing. */
  held?(ui: FillUi): Carried | null;
  /** Whether it has a drag a held press must not turn into the right
   * button's, on a board with no use for that one. */
  dragsHeld?(play: FillPlay): boolean;
}

/** An extra a board has, as its grid draws it, or what its mode draws there. */
export interface ExtraOn {
  /** `null` for the mode's. */
  readonly extra: FillExtra | null;
  readonly drawn: DrawnExtra;
  /** Where its washes begin among those of all the board's extras. */
  readonly firstWash: number;
}

/** `extra` as drawn among `on`, `null` where the board has none. */
export function drawnOf<D extends DrawnExtra>(
  on: readonly ExtraOn[],
  extra: FillExtra<D>,
): D | null {
  const got = on.find((x) => x.extra === extra);
  return got === undefined ? null : (got.drawn as D);
}
