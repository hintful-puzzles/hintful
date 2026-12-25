/**
 * The figure of the twelve pentominoes, where a game's help page writes
 * `{{pentominoes}}`: the help build replaces it before the markdown is rendered.
 */

import type { Transform } from "./extra-pages.ts";
import { gameCode } from "./game-code.ts";

export const withPentominoes: Transform = async (data, addWatchFile) => {
  const { expandPentominoes } = await gameCode(addWatchFile);
  return { ...data, source: expandPentominoes(String(data.source ?? "")) };
};
