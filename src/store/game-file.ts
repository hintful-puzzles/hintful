/**
 * The file a player exports: any number of games, each the midend's save
 * (`engine/midend/save.ts`) with what the page keeps beside it. A file of one
 * game is the same format as a file of all of them.
 */
import type { PuzzleId } from "../engine/contract/types.ts";

export interface FiledGame {
  puzzleId: PuzzleId;
  /** The bytes `Puzzle.saveGame` gave and `Puzzle.loadGame` takes. */
  save: Uint8Array<ArrayBuffer>;
  /** The move numbers set as checkpoints. */
  checkpoints: readonly number[];
}

/** The format's version, under a key no save has at its top. */
const VERSION = 1;

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

export function writeGameFile(games: readonly FiledGame[]): Uint8Array<ArrayBuffer> {
  return encode({
    hintful: VERSION,
    games: games.map(({ puzzleId, save, checkpoints }) => ({
      puzzleId,
      checkpoints,
      save: JSON.parse(new TextDecoder().decode(save)) as unknown,
    })),
  });
}

/**
 * The games in a file, or why it holds none, in a sentence. A file from before
 * this format is one bare save. What a save holds is the midend's to judge.
 */
export function readGameFile(
  data: Uint8Array,
): { games: FiledGame[] } | { error: string } {
  const noFile = { error: "This file is not a saved game." };
  let file: unknown;
  try {
    file = JSON.parse(new TextDecoder().decode(data));
  } catch {
    return noFile;
  }
  if (!isObject(file)) return noFile;
  if (file["hintful"] === undefined) {
    const { puzzleId } = file;
    if (typeof puzzleId !== "string") return noFile;
    return { games: [{ puzzleId, save: encode(file), checkpoints: [] }] };
  }
  if (file["hintful"] !== VERSION)
    return { error: "This file is from a newer version of the app." };
  const games: FiledGame[] = [];
  for (const game of Array.isArray(file["games"]) ? file["games"] : []) {
    if (!isObject(game) || !isObject(game["save"])) return noFile;
    const { puzzleId, save, checkpoints } = game;
    if (typeof puzzleId !== "string") return noFile;
    const moves = Array.isArray(save["moves"]) ? save["moves"].length : 0;
    games.push({
      puzzleId,
      save: encode(save),
      checkpoints: Array.isArray(checkpoints)
        ? checkpoints.filter((c) => Number.isInteger(c) && c >= 0 && c <= moves)
        : [],
    });
  }
  return games.length > 0 ? { games } : noFile;
}
