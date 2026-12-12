/**
 * **Colors a game defines relative to its own board** — the third layer.
 *
 * The palette is [`colors.ts`](./colors.ts) and the meanings are
 * [`palette.ts`](./palette.ts); read those first. What lands *here* is the
 * remainder: a color that has **no value to author** because it is a function —
 * of the host background, of the game's own bevel, or of another color.
 * Signpost's dimmed arrow is a tenth of the way from the board toward the ink
 * and means "where the arrow would be"; there is no scheme in which that is a
 * constant.
 *
 * In dark mode `puzzle/components/view.ts` hands the engine **pure white** as
 * the background (`resolvePalette` shifts it to a light gray before a game sees
 * it) and adapts the returned palette afterwards. A derivation therefore tracks
 * the scheme for free, and freezing one into a value is how a subtle tint of the
 * board becomes a bright patch on it.
 *
 * Two rules hold here:
 *
 * - **every export is prefixed with its game's id** — `signpostArrowDim`.
 *   `palette-source.test.ts` derives each game's allowed colors
 *   from that prefix, so the prefix is load-bearing, not decoration;
 * - **an absolute value here is an exception and says why.** There is none.
 *   A new one says what it means to the player, and why no meaning and no
 *   named color serves.
 */

import type { Color } from "../contract/types.ts";
import { darkValue, mix, scale, token } from "./color-token.ts";
import { BLUE_BOLD, GRAY_WASH, PURPLE_WASH, REGION_FILLS } from "./colors.ts";
import { INK } from "./palette.ts";

// --- signpost ----------------------------------------------------------

/**
 * Signpost's **region backgrounds**: the color a square takes from the chain
 * it belongs to, so that one unbroken sequence of arrows reads as one object.
 * First the gray of a chain anchored to the real numbers, then a floating
 * chain's color by its letter: the region palette's eight ({@link
 * REGION_FILLS}), so a chain is colored as a region is in every other game.
 *
 * In the order that stands the eight furthest apart from one to the next,
 * since chains are lettered from the lowest free letter and so the first few
 * are the ones on the board together. A ninth floating chain takes the first
 * color again, and its letter tells it apart. The eight are not stretched to
 * more by mixing two of them: a mix of two fills this faint is a gray near
 * the others, and two such mixes stood 0.009 apart.
 */
export const SIGNPOST_REGION_BACKGROUNDS: readonly Color[] = [
  GRAY_WASH,
  // yellow, blue, pink, green, violet, peach, teal, orchid
  ...[0, 5, 3, 4, 2, 6, 1, 7].map((k) => REGION_FILLS[k]),
];

/** `c` a share of the way toward the ink, in each scheme: the dark scheme's
 * ink is light, so there the step is toward white from the fill's own dark
 * value. Authored, because the inversion the app would otherwise apply lands
 * the mark on its fill. */
const towardInk = (c: Color, share: number): Color => {
  const dark = darkValue(c);
  if (dark === null) throw new Error("a region background authors its dark value");
  return token(mix(c, INK, share), mix(dark, [1, 1, 1], share));
};

/**
 * A number or arrow drawn **on** a region, at two strengths: `MID` for a mark
 * that should read clearly against its region, `FAINT` for one that should be
 * present without competing (a square's own arrow when it is not the focus).
 *
 * Both are interpolations toward {@link INK} rather than authored colors,
 * because what they mean is *"this much of the way from the region toward the
 * mark"*: change a region and its two derived strengths follow.
 */
export const SIGNPOST_ON_REGION_MID: readonly Color[] = SIGNPOST_REGION_BACKGROUNDS.map(
  (c) => towardInk(c, 0.3),
);

/** @see SIGNPOST_ON_REGION_MID */
export const SIGNPOST_ON_REGION_FAINT: readonly Color[] =
  SIGNPOST_REGION_BACKGROUNDS.map((c) => towardInk(c, 0.1));

/** A **set** number at mid strength, on the plain (region 0) background — the
 * one place {@link SIGNPOST_ON_REGION_MID}'s "toward the ink" rule does not
 * apply, because the mark is blue rather than black. */
export const SIGNPOST_NUMBER_SET_MID = token(
  mix(SIGNPOST_REGION_BACKGROUNDS[0], BLUE_BOLD, 0.3),
);

/** Signpost's dimmed arrow background: a tenth of the way from the board toward
 * the arrow, so a square with no chain still shows where its arrow would be. */
export const signpostArrowDim = (background: Color): Color => mix(background, INK, 0.1);

/** A region **washed halfway into the board** — how a square shows the chain it
 * belongs to while something else holds the player's attention. Relative to the
 * board rather than authored, so it stays a wash under any host background. */
export const signpostWashedRegion = (background: Color, region: Color): Color =>
  mix(background, region, 0.5);

// --- guess --------------------------------------------------------------

/**
 * Guess's board background, darkened when the host's is too pale.
 *
 * A white peg ({@link WHITE}) on a white board is invisible, so the board steps
 * back until the two separate — upstream borrows the rule from Fifteen. It is a
 * derivation rather than a value because what it means is *"far enough from the
 * board that a white peg shows"*, which depends on the board.
 */
export const guessBoard = (defaultBackground: Color): Color => {
  const max = Math.max(...defaultBackground);
  return max * 1.2 > 1
    ? scale(defaultBackground, 1 / (max * 1.2))
    : [...defaultBackground];
};

/**
 * **The answer row's well** — the dark tray the color blocks sit in, darker
 * than every one of the ten in both schemes, so that no block (the gray and the
 * brown least of all) can sink into it and read as ruled out.
 *
 * A board-relative gray in light mode, and an authored one in dark: calculated
 * from the light value it would come out *lighter* than the darkest pegs, which
 * is the one thing it exists not to be.
 */
export const guessAnswerWell = (defaultBackground: Color): Color =>
  token(scale(guessBoard(defaultBackground), 0.3), [0.09, 0.09, 0.09]);

// --- loopy --------------------------------------------------------------

/**
 * **Undecided**: an edge the player has not yet drawn or ruled out, distinct
 * both from a drawn line and from a ruled-out one: upstream Loopy's
 * `COL_LINEUNKNOWN`.
 *
 * A background-toned olive — the background's own brightness with blue removed,
 * so it reads as a *marked* edge without competing with a real line.
 *
 * **The dark value is authored, not derived**: derivation inverts the olive's
 * lightness and lands near the dark background, where the undecided edges are
 * almost invisible. A muted amber, clearly above a near-black background and
 * clearly below ink, is what the role wants there.
 */
export const loopyLineUnknown = (background: Color): Color =>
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
export const loopyLineNo = (background: Color): Color =>
  token(scale(background, 0.6), [0.5, 0.5, 0.5]);

// --- slant --------------------------------------------------------------

/** **This end of the line is anchored** — a segment already connected to a
 * clue, shaded a fifth off the board. */
export const slantGrounded = (background: Color): Color => scale(background, 0.8);

// --- tracks -------------------------------------------------------------

/**
 * **This square carries track**: the bed under a square's rails, and under a
 * square known to hold track before it has any. The theme's purple wash at its
 * dark-scheme value under both schemes: the light wash is paler than the cell
 * and sits beside a given's lifted surface, where the two read as one.
 */
export const TRACKS_BED: Color = (() => {
  const deep = darkValue(PURPLE_WASH);
  if (deep === null) throw new Error("PURPLE_WASH has no dark value");
  return token(mix(PURPLE_WASH, deep, 0.5), deep);
})();
