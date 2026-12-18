/**
 * A game's palette as the app paints it in each scheme, in sRGB: the pipeline
 * of `components/view.ts` on a gray host background (so without the host-hue
 * tint), for a test that measures what a player sees rather than what a token
 * table says.
 *
 * Dev/test-only; never imported by production code.
 */

import {
  paletteSchemeOf,
  resolvePalette,
} from "../../engine/color/color-mkhighlight.ts";
import { darkValue } from "../../engine/color/color-token.ts";
import type { Color, PaletteScheme } from "../../engine/contract/types.ts";
import { getTsGame } from "../../engine/midend/registry.ts";
import type { AnyGame } from "../../engine/testing/input-probe.ts";
import { colorToOKLCH, oklchToColor } from "../../utils/color.ts";
import { darkModePalette } from "../main/dark-palette.ts";

/** The lightness of the light scheme's board background. */
const LIGHT_BG_L = 0.9;
/** The lightness a dark-scheme board background sits at, per `utils/color.ts`. */
const DARK_BG_L = 0.2;

/** A game by its registered id, or the game itself, which a test fixture is
 * handed as: it is registered nowhere. */
export function gameOf(of: string | AnyGame): AnyGame {
  if (typeof of !== "string") return of;
  const game = getTsGame(of);
  if (!game) throw new Error(`${of} is not registered`);
  return game as AnyGame;
}

/** The palette scheme a game declares, with its defaults. */
export function schemeOf(of: string | AnyGame): PaletteScheme {
  return paletteSchemeOf(gameOf(of));
}

export function schemePalettes(of: string | AnyGame): {
  light: Color[];
  dark: Color[];
} {
  const game = gameOf(of);
  const light = resolvePalette(game, oklchToColor([LIGHT_BG_L, 0, 0]));
  // Dark mode generates from white and inverts afterwards (`components/view.ts`).
  const fromWhite = resolvePalette(game, oklchToColor([1, 0, 0]));
  const authored: Record<number, Color> = {};
  fromWhite.forEach((c, i) => {
    const d = c && darkValue(c);
    if (d) authored[i] = [...d] as Color;
  });
  const dark = darkModePalette(
    fromWhite.map(colorToOKLCH),
    paletteSchemeOf(game),
    authored,
    DARK_BG_L,
  ).map(oklchToColor);
  return { light, dark };
}
