/**
 * The twelve pentominoes as a figure in a game's help, each drawn over its
 * letter: a page writes {@link PENTOMINOES_PLACEHOLDER} where it goes, and the
 * help build replaces it (`vite-plugins/pentominoes.ts`). In the text's color,
 * so it follows the page's scheme.
 */

import { PENTOMINO_LETTERS, PENTOMINO_LYINGS } from "./pentominoes.ts";

const PENTOMINOES_PLACEHOLDER = "{{pentominoes}}";

/** A square's side, in the page's text size. */
const SIDE = 0.55;

function drawn(letter: string, shape: number): string {
  const cells = PENTOMINO_LYINGS.find((l) => l.shape === shape)?.cells ?? [];
  const wide = 1 + Math.max(...cells.map(([x]) => x));
  const high = 1 + Math.max(...cells.map(([, y]) => y));
  const squares = cells
    .map(
      ([x, y]) => `<rect x="${x + 0.06}" y="${y + 0.06}" width="0.88" height="0.88"/>`,
    )
    .join("");
  return `<span><svg aria-hidden="true" viewBox="0 0 ${wide} ${high}" width="${(wide * SIDE).toFixed(1)}em" height="${(high * SIDE).toFixed(1)}em">${squares}</svg><b>${letter}</b></span>`;
}

/** `source`, a help page, with the figure in place. */
export const expandPentominoes = (source: string): string =>
  source.replace(
    PENTOMINOES_PLACEHOLDER,
    `<div class="shapes">${[...PENTOMINO_LETTERS].map(drawn).join("")}</div>`,
  );
