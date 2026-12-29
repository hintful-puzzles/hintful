/**
 * The file a player exports: one game, or what the app keeps on a device, its
 * games and its preferences. Each game is the midend's save
 * (`engine/midend/save.ts`) with what the page keeps beside it. Both are one
 * format: the second has `settings`, and its games say how they were kept.
 */
import type { GameStatus, PuzzleId } from "../engine/contract/types.ts";
import { COMMON_SETTINGS_ID, type SettingsRecord } from "./db.ts";

export interface FiledGame {
  puzzleId: PuzzleId;
  /** The bytes `Puzzle.saveGame` gave and `Puzzle.loadGame` takes. */
  save: Uint8Array<ArrayBuffer>;
  /** The move numbers set as checkpoints. */
  checkpoints: readonly number[];
}

/** By the player under a name, as the game in progress of its puzzle, or as
 * the one that Back to last save returns to. */
export type KeptAs = "saved" | "in progress" | "last save";

/** A game with what the device's list of games holds of it. */
export interface KeptGame extends FiledGame {
  kept: KeptAs;
  name: string;
  /** When it was kept, in milliseconds since the epoch. */
  at: number;
  status: GameStatus;
  gameId: string;
}

/** What a file is: one game to open, or what a device kept. */
export type GameFile =
  | { kind: "game"; game: FiledGame }
  | { kind: "everything"; games: KeptGame[]; settings: SettingsRecord[] };

/** The format's version, under a key no save has at its top. */
const VERSION = 1;

/** What a file of preferences alone said it was, before this format. */
const OLD_PREFERENCES =
  "https://twistymaze.com/puzzles/schemas/puzzle-settings-backup-v1.json";

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

export function writeGameFile(
  games: readonly (FiledGame | KeptGame)[],
  settings?: readonly SettingsRecord[],
): Uint8Array<ArrayBuffer> {
  return encode({
    hintful: VERSION,
    games: games.map(({ save, ...game }) => ({
      ...game,
      save: JSON.parse(new TextDecoder().decode(save)) as unknown,
    })),
    settings,
  });
}

const KEPT_AS: readonly unknown[] = [
  "saved",
  "in progress",
  "last save",
] satisfies KeptAs[];
const STATUSES: readonly unknown[] = [
  "ongoing",
  "solved",
  "solved-with-help",
  "lost",
] satisfies GameStatus[];

function readGame(game: unknown): FiledGame | null {
  if (!isObject(game) || !isObject(game["save"])) return null;
  const { puzzleId, save, checkpoints } = game;
  if (typeof puzzleId !== "string") return null;
  const moves = Array.isArray(save["moves"]) ? save["moves"].length : 0;
  return {
    puzzleId,
    save: encode(save),
    checkpoints: Array.isArray(checkpoints)
      ? checkpoints.filter((c) => Number.isInteger(c) && c >= 0 && c <= moves)
      : [],
  };
}

function readKeptGame(value: unknown): KeptGame | null {
  const game = readGame(value);
  if (!game || !isObject(value)) return null;
  const { kept, name, at, status, gameId } = value;
  if (!KEPT_AS.includes(kept)) return null;
  if (typeof name !== "string" || typeof at !== "number") return null;
  return {
    ...game,
    kept: kept as KeptAs,
    name,
    at,
    // Said in the list of saved games only, so not worth refusing a file for.
    status: STATUSES.includes(status) ? (status as GameStatus) : "ongoing",
    gameId: typeof gameId === "string" ? gameId : "",
  };
}

function readSettings(value: unknown): SettingsRecord | null {
  if (!isObject(value) || !isObject(value["data"])) return null;
  const { id, type } = value;
  if (typeof id !== "string") return null;
  // The one record of common settings is known by its id, and by it alone.
  const wanted = id === COMMON_SETTINGS_ID ? "puzzle-common" : "puzzle";
  return type === wanted ? (value as SettingsRecord) : null;
}

/** Each of `values` read, or `null` if one does not read: a file that is
 * damaged is refused whole, before anything on the device is replaced. */
function readAll<T>(values: unknown, read: (value: unknown) => T | null): T[] | null {
  if (!Array.isArray(values)) return null;
  const all = values.map(read);
  return all.includes(null) ? null : (all as T[]);
}

/**
 * What a file holds, or why it holds nothing, in a sentence. A file from
 * before this format is one bare save, or preferences alone. What a save holds
 * is the midend's to judge.
 */
export function readGameFile(data: Uint8Array): GameFile | { error: string } {
  const noFile = { error: "This file was not exported by this app, or is damaged." };
  let file: unknown;
  try {
    file = JSON.parse(new TextDecoder().decode(data));
  } catch {
    return noFile;
  }
  if (!isObject(file)) return noFile;
  if (file["$schema"] === OLD_PREFERENCES) {
    const settings = readAll(file["data"], readSettings);
    return settings ? { kind: "everything", games: [], settings } : noFile;
  }
  const version = file["hintful"];
  if (version === undefined) {
    const game = readGame({ puzzleId: file["puzzleId"], save: file });
    return game ? { kind: "game", game } : noFile;
  }
  if (version !== VERSION)
    return { error: "This file is from a newer version of the app." };

  const { games: filed, settings: stored } = file;
  if (stored === undefined) {
    const game = Array.isArray(filed) && filed.length === 1 ? readGame(filed[0]) : null;
    return game ? { kind: "game", game } : noFile;
  }
  const games = readAll(filed, readKeptGame);
  const settings = readAll(stored, readSettings);
  return games && settings ? { kind: "everything", games, settings } : noFile;
}
