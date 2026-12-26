/**
 * The shapes of a few squares as a figure in a game's help, each drawn over its
 * letter: a page writes `{{pentominoes}}` or `{{tetrominoes}}` where it goes,
 * and the help build replaces it (`vite-plugins/shape-figures.ts`). In the
 * text's color, so it follows the page's scheme.
 */

import { PENTOMINOES } from "./pentominoes.ts";
import type { Polyominoes } from "./polyominoes.ts";
import { TETROMINOES } from "./tetrominoes.ts";

/** Each figure's shapes, in order. The tetrominoes leave out the O, a two by
 * two, which no shading puzzle of them allows. */
const FIGURES: Readonly<Record<string, readonly [Polyominoes, string]>> = {
  "{{pentominoes}}": [PENTOMINOES, PENTOMINOES.letters],
  "{{tetrominoes}}": [TETROMINOES, "LITS"],
};

/** A square's side, in the page's text size. */
const SIDE = 0.55;

function drawn({ letters, lyings }: Polyominoes, letter: string): string {
  const cells = lyings.find((l) => letters[l.shape] === letter)?.cells ?? [];
  const wide = 1 + Math.max(...cells.map(([x]) => x));
  const high = 1 + Math.max(...cells.map(([, y]) => y));
  const squares = cells
    .map(
      ([x, y]) => `<rect x="${x + 0.06}" y="${y + 0.06}" width="0.88" height="0.88"/>`,
    )
    .join("");
  return `<span><svg aria-hidden="true" viewBox="0 0 ${wide} ${high}" width="${(wide * SIDE).toFixed(1)}em" height="${(high * SIDE).toFixed(1)}em">${squares}</svg><b>${letter}</b></span>`;
}

/** `source`, a help page, with its figures in place. */
export const expandShapeFigures = (source: string): string =>
  Object.entries(FIGURES).reduce(
    (page, [placeholder, [set, letters]]) =>
      page.replace(
        placeholder,
        `<div class="shapes">${[...letters].map((l) => drawn(set, l)).join("")}</div>`,
      ),
    source,
  );
