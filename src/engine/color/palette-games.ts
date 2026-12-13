/**
 * **Colors a game defines relative to its own board** — the third layer.
 *
 * The palette is [`colors.ts`](./colors.ts) and the meanings are
 * [`palette.ts`](./palette.ts); read those first. What lands *here* is the
 * remainder: a color that has **no value to author** because it is a function —
 * of the host background, of the game's own bevel, or of another color.
 * Loopy's faint line is a share of the way from the board toward the ink, and
 * there is no scheme in which that is a constant.
 *
 * In dark mode `puzzle/components/view.ts` hands the engine **pure white** as
 * the background (`resolvePalette` shifts it to a light gray before a game sees
 * it) and adapts the returned palette afterwards. A derivation therefore tracks
 * the scheme for free, and freezing one into a value is how a subtle tint of the
 * board becomes a bright patch on it.
 *
 * Two rules hold here:
 *
 * - **every export is prefixed with its game's id** — `guessHold`.
 *   `palette-source.test.ts` derives each game's allowed colors
 *   from that prefix, so the prefix is load-bearing, not decoration;
 * - **an absolute value here is an exception and says why.** There is none.
 *   A new one says what it means to the player, and why no meaning and no
 *   named color serves.
 */

import type { Color } from "../contract/types.ts";
import { scale, token } from "./color-token.ts";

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
