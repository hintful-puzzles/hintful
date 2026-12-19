/**
 * The sentence that opens every game page's Controls, saying what a click and
 * a typed key are on a touch screen. The page's own words are written for a
 * mouse and keyboard, and a player on a phone reads them first.
 */

/** Where the renderer puts the sentence, as the first paragraph of every
 * page's Controls section. */
export const TOUCH_PLACEHOLDER = "{{touch}}";

/** What of a game the sentence says. */
interface TouchFacts {
  readonly input?: {
    readonly ignoresSecondaryButton?: boolean;
    readonly longPressHolds?: true;
    readonly requestKeys?: unknown;
  };
}

/** The sentence for `game`: a long press as a right-click only where a
 * right-click means something and the game does not hold a long press, and
 * the keypad only where the game has one. */
export function touchHelp(game: TouchFacts): string {
  const press = game.input?.ignoresSecondaryButton
    ? "On a touch screen, a tap does what a click does."
    : game.input?.longPressHolds
      ? "On a touch screen, a tap does what a click does, and a long press " +
        "what holding the mouse button down shows, with nothing done when it " +
        "lifts. A tap with the Right click toggle on does what a right-click " +
        "does ([more ways to right-click](features#right-mouse))."
      : "On a touch screen, a tap does what a click does, and a long press what " +
        "a right-click does ([more ways to right-click](features#right-mouse)).";
  const keys =
    game.input?.requestKeys === undefined
      ? ""
      : " A key the puzzle's controls show as a button can be pressed there " +
        "instead of on a keyboard.";
  return `*${press}${keys}*`;
}
