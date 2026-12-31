/**
 * What a cell layer paints from: one tile, its words and its place. A layer
 * is a module of this folder, and `tile.ts`'s `drawTile` calls each in its
 * paint order, which is the one list of what lies over what.
 */

import type { GameDrawing } from "../../../contract/game.ts";
import type { Rect } from "../../../contract/types.ts";
import type { CellLayout } from "../cell-text.ts";
import type { Placed } from "../palette.ts";
import type { CellPart } from "../tile-word.ts";
import type { Breach } from "./breaches.ts";
import type { ShownClue } from "./numbers.ts";

export interface TileFrame {
  readonly dr: GameDrawing;
  readonly ts: number;
  /** The cell, on a board `h` high. */
  readonly at: readonly [number, number, number];
  /** The tile's top left, and the tile. */
  readonly tx: number;
  readonly ty: number;
  readonly tile: Rect;
  readonly word: number;
  readonly hintWord: number;
  readonly lineWord: number;
  /** On a board that keeps notes, the cell's notes, bit `v` a value's, and
   * `NOTES_MODE` where the selection takes notes. */
  readonly noteWord: number;
  /** On an answer on the edges, the values on the tile's sides and their
   * errors (`tile-word.ts`'s edge word); 0 on one on the cells. */
  readonly edgeWord: number;
  /** The cell's tint word (`tile-word.ts`): one more than the fill a
   * colored clue gives it, or 0, and a claim's sides. */
  readonly tint: number;
  /** The cell's aim word (`aims.ts`), 0 where it draws no arrow. */
  readonly aim: number;
  /** The number on the cell, `-1` where it has none. */
  readonly n: number;
  /** The cell's clues as drawn (`numbers.ts`), `null` where it has none. */
  readonly clue: ShownClue | null;
  /** The cell's walls and fill, where the board deals a partition. */
  readonly part: CellPart | null;
  /** The walls the cell's text lies inside, its part's and the extras'
   * (`wallsDrawn`), `null` where it has neither. */
  readonly walls: number | null;
  /** The notes a hint's step strikes from the cell, bit `v` a value's. */
  readonly struck: number;
  /** The notes a hint's step rings, bit `v` a value's. */
  readonly ringed: number;
  /** The clue of the part this is the first cell of, as written; `null`
   * where it is none's first. */
  readonly label: string | null;
  /** Whether the cell is drawn dark, having no letter (`darkOf`). */
  readonly dark: boolean;
  /** The labels of a breach on the cell (`breaches.ts`), or `null`. */
  readonly breach: Breach | null;
  /** The wash on the cell (`FillPalette.cellWashes`), by its index, `-1` for
   * none. */
  readonly highlight: number;
  /** Whether that wash is the piece's color, and leaves the surface as it was
   * (`CellWash.faded`). */
  readonly faded: boolean;
  /** The color an extra gives the surface (`DrawnExtra.inTiles`), or `null`. */
  readonly bed: number | null;
  /** The value's piece as drawn: none on an open cell, or where the wash
   * leaves it out. */
  readonly piece: Placed | null;
  readonly lay: CellLayout;
  /** Whether the win flash lights the square's lines and leaves its ground
   * (`loop-wave.ts`, `chains.ts`). */
  readonly litLines: boolean;
  /** On a board of lines through numbers, what the square's lines show
   * (`chains.ts`'s word), and 0 on any other. */
  readonly chain: number;
  /** On a board opened a square at a time, what the square is: still
   * covered, opened, or opened where it could not be. `null` on any other
   * board. */
  readonly ground: "covered" | "open" | "trapped" | null;
  /** Whether the square is drawn as a dot of a lattice (`lattice.ts`), with
   * no grid line round it. */
  readonly lattice: boolean;
}
