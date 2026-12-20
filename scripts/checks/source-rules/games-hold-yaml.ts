/**
 * A game's directory holds YAML alone: its description, its cases and its
 * plants. A game is its description, and the code that plays it is the
 * engine's or the compiler's, so a script under `src/games/` is code no game
 * can have, and nothing would read it (`repo-layout`, "A game is its
 * description").
 */
import { listedFiles } from "../listed-files.mjs";
import type { Reading } from "./tree.ts";

export function gamesHoldYaml(): Reading {
  const files = listedFiles(["src/games"]);
  const problems = files
    .filter((f) => !f.endsWith(".yaml"))
    .map((f) => `${f}: a game's directory holds its description's YAML alone`);
  return { files: files.length, matches: files.length, problems };
}
