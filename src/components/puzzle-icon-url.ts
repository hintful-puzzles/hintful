import { currentColorScheme } from "../color-scheme.ts";

/** The address of a puzzle's committed icon, in the player's color scheme. The
 * PNGs' presence is asserted by `src/asset-integrity.test.ts`. */
export function puzzleIconUrl(puzzleId: string, size: 64 | 128): string {
  const icon = currentColorScheme.get() === "dark" ? `${puzzleId}-dark` : puzzleId;
  return new URL(`../assets/icons/${icon}-${size}d8.png?no-inline`, import.meta.url)
    .href;
}
