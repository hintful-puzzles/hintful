/**
 * The bevel trio, a surface with the highlight and lowlight derived from it, as
 * upstream `misc.c`'s `game_mkhighlight` and `game_mkhighlight_specific` have
 * it, and the one place a game's palette meets the board ({@link
 * resolvePalette}).
 */
import type { Color, PaletteScheme } from "../contract/types.ts";
import { darkValue, token } from "./color-token.ts";
import { BOARD, HINT_RING, HINT_STRIPES } from "./palette.ts";

const K = Math.sqrt(3) / 6;

const colorDistance = (a: Color, b: Color) =>
  Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

const colorMix = (a: Color, b: Color, t: number): Color => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const black: Color = [0, 0, 0];
const white: Color = [1, 1, 1];

// Anything within IEEE round-trip drift of exact equality counts as equal. The C
// runs in float32, where a pure white round-trips exactly and its `dw == 0.0F`
// branch fires; doubles pick up ~1e-15 of drift, and without this `K / dw`
// overflows to ~2.89e14 and shifts the background past white into out-of-gamut
// pink.
const EPS = 1e-9;

/**
 * The board with its bevel's two edges: the board shifted toward white by K for
 * the highlight and toward black by K for the lowlight. A board within K of an
 * extreme saturates that edge to it: on the light scheme's paper the highlight
 * is white, and the lowlight carries the bevel.
 *
 * Games wanting the standard bg/highlight/lowlight trio destructure this instead
 * of re-deriving the colors locally; palette index placement stays per-game.
 */
export function mkhighlight(background: Color): {
  background: Color;
  highlight: Color;
  lowlight: Color;
} {
  const dw = colorDistance(background, white);
  const highlight: Color = dw < K ? [1, 1, 1] : colorMix(background, white, K / dw);

  const db = colorDistance(background, black);
  const lowlight: Color = db < K ? [0, 0, 0] : colorMix(background, black, K / db);

  return { background, highlight, lowlight };
}

/** The edges {@link bevelOn} gives a face. */
interface Bevel {
  highlight: Color;
  lowlight: Color;
  gentleHighlight: Color;
  gentleLowlight: Color;
}

/**
 * The two edges of a **face that authors both its values**, right way up in each
 * scheme, so the game names no dark swap for them. The face itself stays where
 * it is, as the board does in {@link mkhighlight}.
 *
 * The gentle pair are the edges **turned halfway**: a tile that turns shows its
 * edges on the way round between lit and shaded, so the light seems to stay
 * where it is (as upstream twiddle.c's edges do).
 */
export function bevelOn(face: Color): Bevel {
  const inDark = darkValue(face);
  if (!inDark) throw new Error("a face with no dark value has no dark bevel");
  const light = mkhighlight(face);
  const dark = mkhighlight(inDark);
  const gentle = (edge: "highlight" | "lowlight"): Color =>
    token(colorMix(face, light[edge], 0.5), colorMix(inDark, dark[edge], 0.5));
  return {
    highlight: token(light.highlight, dark.highlight),
    lowlight: token(light.lowlight, dark.lowlight),
    gentleHighlight: gentle("highlight"),
    gentleLowlight: gentle("lowlight"),
  };
}

/**
 * **A game's palette, on the board every game shares** ({@link BOARD}).
 * Whatever paints a board for a player takes the palette from here, so the
 * board's color is a property of the collection and never of a page or a game.
 *
 * The last two entries are the engine's, not the game's: the ring ink every
 * ring is drawn in (`GameDrawing.drawRing`) and the stripes ink every hatch is
 * drawn in (`GameDrawing.drawHatch`), so no game picks either color, and no
 * game can draw a ring in any shape but the engine's.
 */
export function resolvePalette(game: { colors(board: Color): Color[] }): Color[] {
  return [...game.colors(BOARD), HINT_RING, HINT_STRIPES];
}

/** A game's {@link PaletteScheme}, with what it left out filled in. */
export function paletteSchemeOf(game: {
  readonly paletteScheme?: Partial<PaletteScheme>;
}): PaletteScheme {
  return { board: 0, darkSwaps: [], ...game.paletteScheme };
}

/**
 * Upstream's `game_mkhighlight_specific`: derive a highlight (toward white) and
 * lowlight (toward black) from an **arbitrary base color**, each a distance `K`
 * from the base.
 *
 * Unlike {@link mkhighlight}, which leaves the board where it is, this takes a
 * fixed base (Slide's blocks) and, when that base sits within `K` of white
 * or black, **extrapolates the base itself** along the line to the extreme so
 * the highlight/lowlight stay in gamut (saturating to pure white/black). The
 * returned `base` is therefore the possibly-shifted color the caller should
 * paint, exactly as the C writes back into the palette.
 *
 * One subtle C detail is preserved: when the highlight pass shifts the base, the
 * lowlight is recomputed from the new base but using the **original**
 * black-distance `db` (`colour_mix(bg, black, k/db, …)`), not a freshly
 * measured one.
 */
export function mkhighlightSpecific(base: Color): {
  base: Color;
  highlight: Color;
  lowlight: Color;
} {
  const light = mkhighlightSpecificValue(base);
  const darkBase = darkValue(base);
  if (!darkBase) return light;
  // A base that authors its dark value hands that decision on to the trio built
  // from it: each member's dark value is the same derivation applied to the
  // dark base. Without this the trio would be three untagged arrays, adapted
  // by calculation, and the pieces would swap colors in dark mode.
  const dark = mkhighlightSpecificValue(darkBase);
  return {
    base: token(light.base, dark.base),
    highlight: token(light.highlight, dark.highlight),
    lowlight: token(light.lowlight, dark.lowlight),
  };
}

function mkhighlightSpecificValue(base: Color): {
  base: Color;
  highlight: Color;
  lowlight: Color;
} {
  let bg: Color = [base[0], base[1], base[2]];
  let lowlight: Color;
  let highlight: Color;

  // Lowlight pass (toward black).
  const db = colorDistance(bg, black);
  if (db < K) {
    lowlight = [0, 0, 0];
    bg =
      db < EPS ? colorMix(black, white, K / Math.sqrt(3)) : colorMix(black, bg, K / db);
  } else {
    lowlight = colorMix(bg, black, K / db);
  }

  // Highlight pass (toward white).
  const dw = colorDistance(bg, white);
  if (dw < K) {
    highlight = [1, 1, 1];
    bg =
      dw < EPS ? colorMix(white, black, K / Math.sqrt(3)) : colorMix(white, bg, K / dw);
    // The base moved; recompute lowlight from it, reusing the original db.
    lowlight = colorMix(bg, black, K / db);
  } else {
    highlight = colorMix(bg, white, K / dw);
  }

  return { base: bg, highlight, lowlight };
}
