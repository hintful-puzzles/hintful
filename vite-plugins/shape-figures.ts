/**
 * The figures of the pentominoes and the tetrominoes, where a game's help page
 * writes `{{pentominoes}}` or `{{tetrominoes}}`: the help build replaces each
 * before the markdown is rendered.
 */

import type { Transform } from "./extra-pages.ts";
import { gameCode } from "./game-code.ts";

export const withShapeFigures: Transform = async (data, addWatchFile) => {
  const { expandShapeFigures } = await gameCode(addWatchFile);
  return { ...data, source: expandShapeFigures(String(data.source ?? "")) };
};
