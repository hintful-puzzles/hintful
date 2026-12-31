/**
 * What a drawing is to a planning game: a record in this directory, under the
 * key a description names it by, which `registry.ts` lists. The game asks the
 * record for everything that differs between drawings, and names none.
 *
 * Every field a board's plain grid could answer is required, so a new drawing
 * says whether the grid's answer is its own. A field that may be left out is a
 * fact few drawings have, and none is guessed for it.
 */

import type { Frame, GameDrawing } from "../../contract/game.ts";
import { CELL, type MarkKind, type Noun } from "../../contract/hint-words.ts";
import type { TargetGeometry } from "../../contract/target-verbs.ts";
import type { Color, PaletteScheme, Point, Size } from "../../contract/types.ts";
import type { BoardParams } from "../../game-id/settings/setting.ts";
import { type Drawn, squareAt } from "../../hint/callouts.ts";
import type { Voice } from "../../hint/step-voice.ts";
import type { GridCursor } from "../../input/pointer.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { TurningBlocks } from "../block-draw.ts";
import type { PositionBoard, PositionState } from "../board.ts";
import type { Picking } from "../cards-draw.ts";
import type { PieceAt } from "../carry-input.ts";
import type { RulesOn } from "../cells-draw.ts";
import type { WaveSource } from "../colors-draw.ts";
import type { PositionUi } from "../input.ts";
import type { SlidingLines } from "../line-draw.ts";
import type { PoweredNetwork } from "../network.ts";
import type { AxisOf } from "../pieces.ts";
import type { PointsDraw, PointsStepOf } from "../points-draw.ts";
import type { Layers } from "../position-runtime.ts";
import { middleAt, type PositionDrawState, positionSize } from "../render.ts";
import type { SolidTiled } from "../rolls.ts";
import type { OwnColors } from "../tubes-draw.ts";
import type { Wait } from "../waits.ts";

/** A state as a drawing reads it: which layers it has is the game's to say. */
export type DrawnState = PositionState<Layers, unknown>;

/** What a gesture shows on the board, each `null` where the game's shows
 * none of it. */
export interface ShownGesture {
  /** The board's inset at a tile size. */
  readonly inset: (tileSize: number) => number;
  /** The lines that slide, which have arrows. */
  readonly sliding: SlidingLines | null;
  /** The blocks that turn. */
  readonly blocks: Omit<TurningBlocks, "turnedOf"> | null;
  /** The buttons of a pick, and the rules it dims by. */
  readonly picking: Picking | null;
  /** The move of a step that puts a point. */
  readonly puts: PointsStepOf | null;
  /** The one axis a held piece keeps to. */
  readonly axisOf: AxisOf | null;
}

/** What a drawing reads of its game besides what it draws, each `null` where
 * the game has none. */
export interface DrawnGame extends ShownGesture {
  readonly network: PoweredNetwork<never, never> | null;
  /** The cell a win flash spreads from. */
  readonly waveSource: WaveSource | null;
  /** What the controls call a piece the player marks between. */
  readonly noun: string | null;
  lost(s: DrawnState): boolean;
  readonly rulesOn: RulesOn;
  spaceOf(s: DrawnState): GridSpace;
  /** The definitions the game reads beside its rules, on a board. */
  readonly viewsOf:
    | ((
        s: Pick<DrawnState, "board" | "position">,
      ) => Readonly<Record<string, (p: Layers, ...a: number[]) => readonly number[]>>)
    | null;
  /** How the pieces of `layer` are turned on a board, or `null` where they are
   * not. */
  turnedOf(
    layer: string,
    board: PositionBoard<unknown>,
  ): { readonly layer: string; readonly letters: string } | null;
  /** The tiles a tiled board lies on, by its params and by its state. */
  readonly tiled: {
    by(p: BoardParams): SolidTiled;
    of(s: DrawnState): SolidTiled;
  } | null;
}

/** How a hint speaks of the board. */
export interface Speech {
  /** What a step's cells are marked as. */
  readonly kind: MarkKind<unknown>;
  /** The mark of cell `c`. */
  at(s: DrawnState, c: number): unknown;
  /** What the cells are called, where it is not the mark's own name. */
  readonly noun: Noun | null;
  /** A value as the board draws it. */
  readonly value: Voice<unknown>["value"];
  /** The sort whose marks are two cells each: a jump's piece and hole, or a
   * push's piece and the square it goes onto. */
  readonly pairs?: string;
  /** The sorts that are places of their own, and no cell's. */
  readonly places?: Readonly<Record<string, MarkKind<never>>>;
  /** The sort whose marks are links between the piece a step rings and each
   * piece it marks: those that show piece `from` above piece `to`. */
  readonly links?: {
    readonly kind: MarkKind<never>;
    between(s: DrawnState, from: number, to: number): readonly unknown[];
  };
  /** Whether a mark names a piece wherever it stands, so it holds while a line
   * slides under it a square at a time. */
  readonly follows?: true;
}

/** How a board looks, painted onto the draw state `Ds` it makes. */
interface Look<Ds extends PositionDrawState> {
  /** How long a move takes to show on `board`, from `was` to `now` through
   * the positions `via` a line passed: `dir` negative where `now` is the
   * earlier, an undo's. */
  moveTime(
    board: PositionBoard<unknown>,
    was: Layers,
    now: Layers,
    dir: number,
    via: readonly Layers[],
  ): number;
  /** How long a dragged piece let go of takes to go back to its place. */
  readonly returnTime?: number;
  readonly paletteScheme?: Partial<PaletteScheme>;
  colors(background: Color): Color[];
  newDrawState(size: Size, tileSize: number): Ds;
  redraw(
    dr: GameDrawing,
    ds: Ds,
    frame: Frame<DrawnState, PositionUi, unknown, unknown, Wait>,
  ): void;
}

/** A drawing made for one game. */
export interface Drawing<Ds extends PositionDrawState = PositionDrawState>
  extends Look<Ds> {
  /** The board as plain text; `null` on a board that lies on no rows. */
  text(s: DrawnState, lost: boolean): string | null;
  size(p: BoardParams, tileSize: number): Size;
  readonly preferredTile: number;
  /** What a callout's cell is drawn as, where it is no square. */
  readonly callouts: Drawn<DrawnState>;
  /** The middle of cell `c`, in pixels. */
  middle(s: DrawnState, tileSize: number, c: number): Point;
  /** Where the board lays out its targets; `null` where they are the grid's
   * squares. */
  readonly targets: TargetGeometry<
    DrawnState,
    { cursor: GridCursor },
    { readonly tileSize: number },
    Point
  > | null;
  readonly speech: Speech;

  /** The layer of the token on top, whose square is known with no move to
   * read it from. */
  readonly token?: string;
  /** Where a press lands on a piece drawn past its cell. */
  readonly pressed?: PieceAt<DrawnState>;
  /** The color each string is tied to. */
  readonly ownColors?: OwnColors;
  /** The points it draws, and the lines between them. */
  readonly points?: PointsDraw["points"];
  /** What the status bar says of the board. */
  said?(s: DrawnState): string;
  /** How many of what the player takes are left. */
  left?(position: Layers): number;
  /** Why the board is never turned on its side. */
  readonly unturned?: string;
  /** Throws where the board has more pieces told apart by color than there are
   * colors, by the least and most value of its layers. */
  checkColors?(bounds: () => Readonly<Record<string, readonly [number, number]>>): void;
}

/** The drawing of kind `D`, made for a game that states `draw`: its `redraw`
 * is given what its `newDrawState` makes. */
export type DrawingKind<D, Ds extends PositionDrawState = PositionDrawState> = (
  draw: D,
  game: DrawnGame,
) => Drawing<Ds>;

/** A step's cells as the grid's squares, and a value as its number. */
export const SQUARES: Speech = {
  kind: CELL,
  at: (s, c) => squareAt(c, s.board),
  noun: null,
  value: String,
};

/** A step's cells by their index, as marks of `kind`. */
export const byCell = (kind: MarkKind<number>): Speech => ({
  ...SQUARES,
  kind,
  at: (_s, c) => c,
});

/** What a board drawn on the grid's squares answers. */
export const onGrid = ({ inset }: Pick<ShownGesture, "inset">) =>
  ({
    size: (p, tileSize) => positionSize(p, tileSize, inset),
    middle: (s, tileSize, c) => middleAt(inset, tileSize, squareAt(c, s.board)),
  }) satisfies Pick<Drawing, "size" | "middle">;
