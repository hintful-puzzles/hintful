/**
 * **What a color means** — the collection's shared roles, defined over the named
 * colors in [`colors.ts`](./colors.ts).
 *
 * Two layers, because they answer different questions. *"Which twelve colors are
 * mutually distinguishable"* is a design about the set, and lives in `colors.ts`.
 * *"What should an error look like"* is a decision that should be made once and
 * followed everywhere, and lives here — as a **reference**, so that restyling red
 * restyles every meaning built on red, and so that a role can never quietly become
 * a color of its own again.
 *
 * A game references a **meaning**. It reaches past this file to a named color
 * only where the color *is* the meaning: a member of a set whose job is to be
 * told apart from the other members, or a color the game names to the player.
 *
 * [`color-mkhighlight.ts`](./color-mkhighlight.ts) owns *structural* color (a
 * game's background and its bevel highlight/lowlight trio).
 *
 * These are color *values*, so they do not carry the `COL_` prefix, which
 * throughout the codebase means a palette **index**: a game imports `ERROR` and
 * assigns it to its own `COL_ERROR` slot.
 *
 * ## Absolute vs background-derived
 *
 * A role is a named color when its job is to be unmistakable regardless of the
 * board, and a **function of the board** ({@link BOARD}) when it is a step off
 * it: restyling the board then restyles its surfaces. A function that authors
 * no dark value has one calculated by the app (`dark-palette.ts`).
 */

import type { MarkRole } from "../contract/hint-words.ts";
import type { Color } from "../contract/types.ts";
import { divide, scale, token } from "./color-token.ts";
import {
  BLUE,
  BLUE_WASH,
  GRAY_BOLD,
  GRAY_WASH,
  GREEN,
  GREEN_WASH,
  HINT_REFERENCE_COLORS,
  ORANGE_GLINT,
  PURPLE_BED,
  PURPLE_BOLD,
  RED,
  RED_WASH,
  REGION_FILLS,
  TWO,
  TWO_WASH,
  YELLOW,
  YELLOW_FIELD,
  YELLOW_FIELD_MARK,
} from "./colors.ts";

// --- the board ---------------------------------------------------------

/**
 * **The board**: pale blue paper in the light scheme, deep navy in the dark,
 * under every game. The page it is shown on has no say in it
 * (`resolvePalette`), and every other surface is a step off it.
 *
 * Near white and not white, so a given's lifted cell stands above it, and in
 * the hue of the app's own navy, so the boards and the app read as one thing.
 */
export const BOARD: Color = token([0.93, 0.953, 0.984], [0.137, 0.18, 0.267]);

// --- ink and paper ----------------------------------------------------

/**
 * Maximum-contrast foreground: grid lines, outlines, glyphs, body text, and the
 * black half of a two-color game.
 *
 * Navy on the light board and near-white on the dark one. Not the
 * {@link BLACK} color: this is *contrast against the surface*, so it must turn
 * over in dark mode or text ends up darker than the tile it is drawn on. A game object that **is** black imports `BLACK`.
 */
export const INK: Color = token([0.09, 0.141, 0.231], [0.933, 0.953, 0.984]);

/** Maximum-contrast background: a white tile, a white-marked cell, the flash
 * frame. The counterpart to {@link INK}, and likewise not {@link WHITE}. */
export const PAPER: Color = [1, 1, 1];

/** A grid line dark enough to survive a board made mostly of *dark cells* —
 * Pattern, Pearl's white pearls, Spokes' hub outline, Crossing's walls. A
 * mid-gray line would be swallowed by the cells it separates. */
export const GRID_DARK: Color = GRAY_BOLD;

/**
 * **Ruled out** — the small cross or dot a player puts down to say "nothing
 * goes here".
 *
 * Full contrast, because the mark is thin and a player scans the whole board
 * for it: in the gray of Tracks' rails, or the fixed black of a wall or a
 * pearl, it sank into a dark-mode board. It is {@link INK} and not `BLACK`
 * because it is contrast against the board, so it inverts with the scheme.
 */
export const RULED_OUT: Color = INK;

// --- what the player is doing right now --------------------------------

/**
 * **The keyboard cursor.** Green by default, because on a board of grays,
 * blacks and whites — which is most of them — green is the hue least likely to
 * be spoken for. A game whose board *has* spent green reaches past this for a
 * named color and says why at the assignment (`palette-departures.test.ts`).
 *
 * Two corollaries:
 *
 * - **This is a *mark*** — a ring, an outline, a line, a disc. A cursor that
 *   *fills a cell under the cell's own content* (Solo's family, Bridges,
 *   Mathrax, Magnets, Pearl) is {@link highlightWash}, the "you are here"
 *   wash, because a saturated green fill under a digit or a pearl shouts and
 *   hides what it is pointing at.
 * - **When green is spent, the second choice is `PURPLE`** — several games
 *   answer the same collision the same way, so a purple cursor reads as "the
 *   cursor, on a board that uses green" rather than as a sixth color to
 *   learn. Not on a board of pieces, where purple is a piece ({@link SHADED},
 *   `TWO`).
 */
export const CURSOR: Color = GREEN;

/**
 * **You have picked this up** — the island a bridge is being drawn from, the hub
 * a spoke is being dragged from, the square a link starts at.
 */
export const HELD: Color = GREEN;

/** **You are dragging this on** / **off** — the two states of a drag that lays
 * or erases something continuously (Pearl's lines, Tracks' track, Rectangles'
 * rectangles). The pair is one meaning: laying is the color, erasing is the
 * same color as a wash, so the board underneath still reads through it.
 *
 * `DRAG_ADD` also dresses the *aim* drag's preview — the arrows Galaxies shows
 * on the pair a release would associate: the same meaning ("let go and this is
 * laid") under a different drag model. It must be an **authored** color, not a
 * board-relative tint, because an affordance the player is steering by has to
 * be prominent in *both* schemes, and a tint of the board is by construction
 * prominent in neither. */
export const DRAG_ADD: Color = BLUE;

/** @see DRAG_ADD */
export const DRAG_REMOVE: Color = BLUE_WASH;

// --- errors and mistakes ----------------------------------------------

/**
 * Something is **wrong**: a rule the board breaks as you play, or a cell that
 * `findMistakes` has proved contradicts the unique solution.
 *
 * One role under several slot names — `COL_ERROR`, `COL_MISTAKE`, `COL_WRONG`,
 * `COL_NUM_ERROR`, `COL_ERRORDIST` — because upstream names it per game. The
 * names stay; the value comes from here.
 */
export const ERROR: Color = RED;

/** Text drawn *on* an error fill, where {@link INK} would be unreadable. */
export const ERROR_TEXT: Color = PAPER;

/**
 * A **red fill behind content that must stay readable** — the fill counterpart to
 * {@link ERROR}'s stroke. Filling's `COL_ERROR`, Mathrax's and Rome's
 * `COL_ERRORBG`, Mines' contradicted count.
 *
 * A named color rather than a function of the background, because `RED_WASH`
 * already follows the board's brightness: light in light mode, dark in dark.
 */
export const ERROR_WASH: Color = RED_WASH;

// --- hints ------------------------------------------------------------

/**
 * **The colors a game draws a hint's marks in**, one to a mark role: each the
 * role's first reference color (`HINT_REFERENCE_COLORS`). While a hint shows,
 * the app repaints each reference's marks in a color of its own, edged to read
 * on whatever lies under them; these are what a step shows until then, so a
 * step with one reference of each role looks the same before as after.
 *
 * A game draws an outline in {@link HINT_OUTLINE}, and its marks in nothing
 * else (`hint-ink.test.ts`); the engine draws every ring in {@link HINT_RING},
 * every hatch in {@link HINT_STRIPES} and every strike through a note in
 * {@link HINT_STRIKE}. The engine finds a
 * game's ink slots by reference (`Midend.hintInkIndices`) to repaint them
 * while it measures the marks. A slot holding the same color for another
 * meaning is repainted with them, and changes nothing measured: it is drawn
 * alike with a reference's marks and without them.
 *
 * There is no fill among them: a hint mark goes beside content, never behind
 * it (`docs/hints-marks.md` § "Shade vs ring").
 */
export const HINT_RING: Color = HINT_REFERENCE_COLORS.ring[0];

/** {@link HINT_RING}'s counterpart for an outline. */
export const HINT_OUTLINE: Color = HINT_REFERENCE_COLORS.outline[0];

/** {@link HINT_RING}'s counterpart for stripes. */
export const HINT_STRIPES: Color = HINT_REFERENCE_COLORS.stripes[0];

/** {@link HINT_RING}'s counterpart for a strike through a note: an ink of its
 * own, so a strike is measured by its coverage and not by its difference
 * from the note under it, which a strike in the note's ink has none of where
 * it crosses the note's strokes. */
export const HINT_STRIKE: Color = HINT_REFERENCE_COLORS.strike[0];

/** The hint inks by the role they draw. */
export const HINT_INK: Readonly<Record<MarkRole, Color>> = {
  ring: HINT_RING,
  outline: HINT_OUTLINE,
  stripes: HINT_STRIPES,
  strike: HINT_STRIKE,
};

// --- pencil marks -----------------------------------------------------

/** The body of the pencil-mode indicator glyph — a #2-pencil yellow. */
export const PENCIL_BODY: Color = YELLOW;

// --- background-derived roles -----------------------------------------

/**
 * A pencil mark — the candidate values a player has noted but not committed:
 * clearly *subordinate* to a placed digit, but still legible at the quarter-size
 * a pencil mark is drawn at.
 *
 * Darkening two channels and leaving blue strong is upstream's answer and a
 * good one — it reads as "a note" by hue rather than by contrast alone, so it
 * survives being small. Note it is deliberately **not** a neutral gray: a gray
 * at this lightness competes with the grid lines it sits between.
 *
 * Deeper than upstream's half-and-full, which was tuned to sit on the board
 * itself: a mark is drawn on {@link cellSurface} and on a selected cell
 * ({@link highlightWash}), both darker than the board, and there it measured
 * 2.6:1 and 1.9:1. This keeps the 4.5:1 of body text on a plain cell, and is
 * still a blue no one takes for {@link INK} or for the violet entry.
 */
export function pencilColor(background: Color): Color {
  return token(tone(background, [0.29, 0.355, 0.66]), [0.561, 0.651, 0.918]);
}

/**
 * **The player put this here** — the digit, letter or arrow you entered, as
 * opposed to the clue the puzzle gave you (which is {@link INK}). The single most
 * important distinction in every entry game.
 *
 * The strong step of the pair's first hue, the hue of a piece the player
 * places ({@link SHADED}), so one hue says "you made this" on every board. The
 * plain purple is a fill: as a digit it is too faint on a dark cell.
 */
export const PLAYER_ENTRY: Color = PURPLE_BOLD;

/** A gently emphasized cell — the "you are here" / "this line is selected" wash
 * that must stay a *background*, not become a foreground: `COL_HIGHLIGHT` in
 * Solo's family and Filling.
 *
 * In the light scheme it is told from the cells round it **by hue**, a warm
 * tone a little below {@link cellSurface}, because lightness alone has no room
 * left: a gray far enough below the cell to be unmistakable swallows the
 * player's own digit. Warm, because
 * every glyph drawn on the cell is cool or neutral (ink, the violet entry, the
 * blue pencil mark), and so is {@link REGION_DONE}, which Filling paints
 * beside a selected cell. */
export function highlightWash(background: Color): Color {
  // The dark value is authored, and told by hue as the light one is: a deep
  // amber. Derived, it rises to the lightness of `GIVEN_SURFACE`, and a
  // selected entry reads as a given; a near-black sinks to the grid line's
  // lightness and is barely told from a plain dark cell.
  return token(
    [0.86 * background[0], 0.8 * background[1], 0.5 * background[2]],
    [0.36, 0.25, 0.09],
  );
}

/** {@link highlightWash} on a board whose cells take the region fills (a
 * born game's cages, `REGION_FILLS`): the light value is the same, and the
 * dark one a dimmer amber, as the deep amber is the dark yellow fill's own
 * color (0.04 apart, and a selected cell vanished in a yellow cage). It sits
 * between the grid line and the fills, about 0.1 off each and off the margin,
 * where a near-black met the grid line; the violet entry and the blue note read
 * better on it than on a fill. */
export function regionHighlightWash(background: Color): Color {
  return token(
    [0.86 * background[0], 0.8 * background[1], 0.5 * background[2]],
    [0.18, 0.14, 0.05],
  );
}

/** **Not placed yet** — a value previewed where a held record would go
 * (Crossing's numbers), light enough to read as provisional and dark enough
 * to read at all. */
/** **This piece no longer matters to what is being decided**: a line joined
 * to the edge, which no loop can run through. A fifth off the board. */
export const fadedPiece = (background: Color): Color => scale(background, 0.8);

export const previewInk = (background: Color): Color => scale(background, 0.55);

// --- the surface pieces sit on ------------------------------------------

/**
 * **A cell that holds a piece, or will**: the quiet surface of a board whose
 * content is pieces (`engine/render/piece.ts`). A small step off the board, so the
 * grid reads as a field of cells and the color on the board is all content.
 *
 * Darker than the board in both schemes. The dark value is authored because
 * derivation inverts the step and would put the cell above the board, where a
 * given's lifted cell ({@link GIVEN_SURFACE}) has to go.
 *
 * The dark board itself stays at the tone the scheme gives it (the owner's
 * decision). The dark scheme's contrast between a cell and what is on it is
 * opened by these two values, the cell sunk below the board and the settled
 * cell standing above the cell, because they reach only the games that take
 * the surfaces and a lower board would move every game's.
 */
export function cellSurface(background: Color): Color {
  return token(tone(background, [0.893, 0.919, 0.949]), [0.075, 0.1, 0.155]);
}

/** A surface a step down from the board, by a factor for each channel: the
 * blue is held back least, so a deeper surface is a deeper blue and not a
 * grayer one. */
const tone = (background: Color, by: Color): Color => [
  background[0] * by[0],
  background[1] * by[1],
  background[2] * by[2],
];

/**
 * **The puzzle put this piece here**: the cell under a given, lifted toward
 * white from {@link cellSurface} so a given is told from the player's own
 * piece by the cell it sits on and the piece itself stays the same piece.
 */
export const GIVEN_SURFACE: Color = token(PAPER, [0.279, 0.314, 0.379]);

/**
 * **A tile the player slides or turns**: a sheet of the paper, standing over
 * its well by its bevel. Not white, so the bevel's lit edge is seen on it.
 */
export const TILE_FACE: Color = token([0.93, 0.953, 0.984], [0.279, 0.314, 0.379]);

/**
 * **This square holds a line**: the bed under a square marked to hold one, or
 * one a line is drawn to, on a board of lines that marks its squares
 * (`play.squares`; Tracks' rails).
 */
export const HELD_SQUARE: Color = PURPLE_BED;

/**
 * **Shaded**: the piece in a cell the player has shaded, in a game where a
 * cell is shaded or is not. The two-state pair's first member, so a shaded
 * cell here and the first kind of piece in Unruly are one color; `piece.ts`
 * has its shape and its word.
 */
export const SHADED: Color = TWO[0];

/**
 * **Clear**: the whole cell of a square the player has said is not shaded, in
 * a game whose board is colored half and half (Mosaic, Pattern, Bricks), where the
 * state that is not shaded says as much as the shaded one. A surface of its
 * own in the hue of the pair's second member, so a part-solved board is two
 * colors on the undecided gray. The `clear` painter (`pieces/stock.ts`)
 * draws it. A
 * game where a few squares are the answer and the rest is a note keeps the
 * bare cross ({@link RULED_OUT}).
 */
export const CLEAR: Color = YELLOW_FIELD;

/**
 * **What is drawn faint on a {@link CLEAR} square**: its cross, and a number
 * there that the board has satisfied. `clueDoneColor` cannot be the second: in
 * the dark scheme it sits at the square's own lightness.
 */
export const CLEAR_MARK: Color = YELLOW_FIELD_MARK;

/**
 * **A thing the player pushes or carries** to where it belongs: Sokoban's
 * barrel, the paint on Cube's squares. The pair's first member, as a placed
 * piece is, since it is the board's content and the player's to move. The
 * figure the player steers is not this: it is {@link CURSOR}'s green, "where
 * you are".
 */
export const MOVED: Color = TWO[0];

/**
 * **Where the player is going, or what they are after**: Sokoban's target,
 * Inertia's gem, Rome's goal. The pair's second member, so a board of this
 * kind shows both of the pair: the thing moved and the place it goes.
 */
export const GOAL: Color = TWO[1];

/** **The cell a {@link GOAL} is in**, where the goal is a place and content is
 * drawn on it. The wash of the pair's second member. */
export const GOAL_WASH: Color = TWO_WASH[1];

/**
 * **This region is finished and correct**: the surface of a region the player
 * has closed, in a game whose regions are the answer (Rect, Filling, Palisade,
 * Separate). A wash of the pair's first hue, so a finished board is colored by
 * the player's work and its numbers stay readable on it. A step of gray could
 * not be this: darker is a hole in the dark scheme, and lighter is a given's
 * lifted cell ({@link GIVEN_SURFACE}).
 */
export const REGION_DONE: Color = TWO_WASH[0];

/** A cell the player marked as inside a loop, and as outside it: grass, and the
 * bare ground beyond, a step apart in lightness as well as in hue. */
export const INSIDE_WASH: Color = GREEN_WASH;
export const outsideWash = (background: Color): Color => scale(background, 0.9);

/**
 * **The line between two cells of a surface**, thin and quiet: the grid is
 * where the cells are, and never the drawing.
 *
 * Darker than both surfaces in both schemes, so one line closes a plain cell
 * and a lifted one alike. A fixed mid-gray cannot be it: in the dark scheme it
 * sits on the lifted cell's own lightness, and the line beside a given
 * vanishes.
 */
export function surfaceGrid(background: Color): Color {
  return token(tone(background, [0.663, 0.724, 0.805]), [0.008, 0.014, 0.028]);
}

// --- edges a line may run along ----------------------------------------

/**
 * **Undecided**: an edge the player has not yet drawn or ruled out, distinct
 * both from a drawn line and from a ruled-out one, on a board that draws every
 * edge: upstream Loopy's `COL_LINEUNKNOWN`.
 *
 * A background-toned olive — the background's own brightness with blue removed,
 * so it reads as a *marked* edge without competing with a real line.
 *
 * **The dark value is authored, not derived**: derivation inverts the olive's
 * lightness and lands near the dark background, where the undecided edges are
 * almost invisible. A muted amber, clearly above a near-black background and
 * clearly below ink, is what the role wants there.
 */
export const openEdgeColor = (background: Color): Color =>
  token([0.9 * background[0], 0.9 * background[1], 0], [0.62, 0.54, 0.18]);

/**
 * **Ruled out**: an edge the player has marked as definitely *not* a line,
 * upstream Loopy's `COL_FAINT`. It is drawn along the whole edge, so it
 * recedes behind the lines, where the collection's ruled-out cross
 * (`RULED_OUT`) is a small mark at full contrast.
 *
 * A mid gray in both schemes: clearly a step off the board, clearly not ink.
 * A tenth off the board (`background × 0.9`, as upstream has it) reads as
 * *board*: on a dark board the edge could not be told from no edge, which
 * matters most to a keyboard player, whose cursor walks the edges. Disabled
 * still has to be *discernible*.
 *
 * Both values are authored, since no step of the gray scale fits: `GRAY`'s
 * dark base sits a tenth above the board, and `GRAY_BOLD` is nearly ink. The
 * light value stays a function of the board so it tracks a lighter or darker
 * host; the dark value is a fixed mid gray.
 */
export const ruledEdgeColor = (background: Color): Color =>
  token(scale(background, 0.6), [0.5, 0.5, 0.5]);

// --- linked chains ----------------------------------------------------

/**
 * The color a square takes from the chain of links it belongs to (a board of
 * `play.follow`), so that one unbroken sequence reads as one object. First the
 * gray of a chain anchored to the real numbers, then a floating chain's color
 * by its letter: the region palette's eight ({@link REGION_FILLS}), so a chain
 * is colored as a region is in every other game.
 *
 * In the order that stands the eight furthest apart from one to the next,
 * since chains are lettered from the lowest free letter and so the first few
 * are the ones on the board together. A ninth floating chain takes the first
 * color again, and its letter tells it apart. The eight are not stretched to
 * more by mixing two of them: a mix of two fills this faint is a gray near
 * the others, and two such mixes stood 0.009 apart.
 */
export const CHAIN_FILLS: readonly Color[] = [
  GRAY_WASH,
  // yellow, blue, pink, green, violet, peach, teal, orchid
  ...[0, 5, 3, 4, 2, 6, 1, 7].map((k) => REGION_FILLS[k]),
];

// --- the solved flash ---------------------------------------------------

/**
 * **Solved** — the color of the body of the win flash's highlight, in every
 * game: the ground of a cell, a tile, a region or a hub is filled with it and
 * keeps what it holds, and a line is drawn in it.
 *
 * The theme's yellow, which reads on ink and on nearly every surface in both
 * schemes. Where it does not (a field of that yellow), {@link FLASH_LEAD}
 * does. A game has no lit look of its own: `guards/win-flash.test.ts` holds
 * every element a game lights to these two.
 */
export const FLASH: Color = GOAL;

/**
 * **Solved, the leading edge** — the color of the front of the highlight, a
 * glint running ahead of the yellow.
 *
 * Orange on the light board, whose printed cells are white and would hide a
 * white glint; white on the dark one. Neither is mistaken for the yellow, so an
 * element lost under one tone shows under the other.
 */
export const FLASH_LEAD: Color = ORANGE_GLINT;

/**
 * **This clue is used up** — a row count, column count or clue number the board
 * has already satisfied, grayed back so the player's eye skips it and lands on
 * the clues that still have work in them.
 *
 * Upstream's `background / 1.5`, Magnets', Towers' and Undead's `COL_DONE`. Not
 * {@link REGION_DONE}: that one colors an area of the board as correct,
 * this one retires a clue in the margin.
 */
export function clueDoneColor(background: Color): Color {
  return divide(background, 1.5);
}

/**
 * A **wall**: a cell that is structure and never the player's to work, such as
 * Inertia's and Sokoban's walls, Crossing's blocked squares, and Light Up's
 * and Sticks' blocks. A flat fill with no bevel, one role in every game that
 * has one.
 *
 * Both values are authored, because no surface may hold its tone: darker than
 * anything else on a light board, and in the dark scheme a mid gray above the
 * lifted cell, which the settled surface must not be taken for. Not black
 * there, where a black block reads as a cell that has sunk (a selected one),
 * and not ink, which would make the walls the brightest thing on a dark
 * board. A wall a quarter of the way from the floor toward its bevel could not
 * be told from the floor on a phone. A digit on a wall is
 * the pinned `WHITE`.
 */
export function wallFill(background: Color): Color {
  return token(tone(background, [0.215, 0.276, 0.376]), [0.353, 0.416, 0.533]);
}

/** **A pit**, a hole in the floor a piece can fill: half the floor's own
 * lowlight, so it reads as a hole rather than as something placed on it. */
export const pitFill = (lowlight: Color): Color => divide(lowlight, 2);

/** **This finished region is dark**: one holding a dark clue (upstream
 * Galaxies' black dot), at three tenths of the board, so it reads as filled
 * without becoming ink. */
export const darkRegion = (background: Color): Color => scale(background, 0.3);
