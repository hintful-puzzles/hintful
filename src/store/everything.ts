/**
 * All the player has on this device as one file, and such a file put back.
 * What a file brings takes the place of what is here under the same name, and
 * nothing else here is touched.
 */
import { isPuzzle, titleOf } from "../puzzle/main/catalog.ts";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import { db, type SavedGameRecord, SaveType, type SettingsRecord } from "./db.ts";
import { type KeptAs, type KeptGame, writeGameFile } from "./game-file.ts";
import { keepStorage } from "./keep-storage.ts";
import { QUICK_SAVE_FILENAME } from "./saved-games.ts";
import { settings } from "./settings.ts";

const SAVE_TYPE = {
  saved: SaveType.User,
  "in progress": SaveType.Auto,
  "last save": SaveType.Quick,
} as const satisfies Record<KeptAs, SaveType>;

const KEPT_AS = {
  [SaveType.User]: "saved",
  [SaveType.Auto]: "in progress",
  [SaveType.Quick]: "last save",
} as const satisfies Partial<Record<SaveType, KeptAs>>;

/** What a file of everything brings. */
export interface Brought {
  games: readonly KeptGame[];
  settings: readonly SettingsRecord[];
}

const bytesOf = async ({ data }: SavedGameRecord) =>
  data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;

const textOf = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

function isSave(bytes: Uint8Array): boolean {
  try {
    JSON.parse(textOf(bytes));
    return true;
  } catch {
    return false;
  }
}

async function gamesHere(): Promise<KeptGame[]> {
  const games: KeptGame[] = [];
  // A puzzle can hold several games in progress, each but the latest reached
  // only by opening the link it began from. The latest is the one the player
  // knows of.
  const latest = new Map<string, SavedGameRecord>();
  const add = async (record: SavedGameRecord, kept: KeptAs) => {
    const save = await bytesOf(record);
    // A row that is no save opens nowhere, and must not cost the others.
    if (!isSave(save)) return;
    const { puzzleId, filename, timestamp, status, gameId, checkpoints = [] } = record;
    games.push({
      puzzleId,
      save,
      checkpoints,
      kept,
      name: filename,
      at: timestamp,
      status,
      gameId,
    });
  };
  for (const record of await db.savedGames.toArray()) {
    if (record.saveType === SaveType.Handed) continue;
    if (record.saveType === SaveType.Auto) {
      const other = latest.get(record.puzzleId);
      if (!other || other.timestamp < record.timestamp)
        latest.set(record.puzzleId, record);
    } else await add(record, KEPT_AS[record.saveType]);
  }
  for (const record of latest.values()) await add(record, "in progress");
  return games;
}

export async function exportEverything(): Promise<Uint8Array<ArrayBuffer>> {
  return writeGameFile(await gamesHere(), await settings.records());
}

export async function exportPreferences(): Promise<Uint8Array<ArrayBuffer>> {
  return writeGameFile([], await settings.records());
}

/** `brought` without what is of puzzles this build does not have, and how
 * many games that leaves out. */
export function knownHere(brought: Brought): { known: Brought; leftOut: number } {
  const games = brought.games.filter(({ puzzleId }) => isPuzzle(puzzleId));
  return {
    known: {
      games,
      settings: brought.settings.filter((r) => r.type !== "puzzle" || isPuzzle(r.id)),
    },
    leftOut: brought.games.length - games.length,
  };
}

/** The rows a game of a file takes the place of. */
async function rowsReplacedBy({ puzzleId, kept, name }: KeptGame) {
  const rows = db.savedGames.where("[puzzleId+saveType+filename]");
  const saveType = SAVE_TYPE[kept];
  return kept === "in progress"
    ? rows
        .between([puzzleId, saveType, ""], [puzzleId, saveType, "\uffff"], true, true)
        .toArray()
    : rows
        .equals([puzzleId, saveType, kept === "saved" ? name : QUICK_SAVE_FILENAME])
        .toArray();
}

function describeKept({ puzzleId, kept, name }: KeptGame): string {
  const title = titleOf(puzzleId);
  switch (kept) {
    case "saved":
      return `${title}: “${name}”`;
    case "in progress":
      return `${title}: the game in progress`;
    case "last save":
      return `${title}: the last save`;
  }
}

/** What is on this device that `brought` would replace, in the player's
 * words. A game that is the same in both is not replaced. */
export async function replacedBy(brought: Brought): Promise<string[]> {
  const replaced = ["Your preferences and favorites"];
  for (const game of brought.games) {
    const rows = await rowsReplacedBy(game);
    const said = textOf(game.save);
    const lost = await Promise.all(
      rows.map(async (row) => textOf(await bytesOf(row)) !== said),
    );
    if (lost.includes(true)) replaced.push(describeKept(game));
  }
  return replaced;
}

/**
 * Put what a file brings on this device, all of it or none. The game in
 * progress of the puzzle that is `open` goes on its board instead, where its
 * page keeps it and Undo brings the old one back. The error to show, if that
 * one does not open.
 */
export async function bringIn(
  brought: Brought,
  open: Puzzle | null,
): Promise<string | null> {
  keepStorage();
  const forBoard = brought.games.findLast(
    (game) => game.kept === "in progress" && game.puzzleId === open?.puzzleId,
  );
  await db.transaction("rw", db.savedGames, db.settings, async () => {
    for (const game of brought.games) {
      const { puzzleId, kept, name, at, status, gameId, save, checkpoints } = game;
      if (kept === "in progress") {
        if (puzzleId === open?.puzzleId) continue;
        const rows = await rowsReplacedBy(game);
        await db.savedGames.bulkDelete(
          rows.map((row) => [row.puzzleId, row.saveType, row.filename]),
        );
      }
      await db.savedGames.put({
        puzzleId,
        saveType: SAVE_TYPE[kept],
        filename: kept === "last save" ? QUICK_SAVE_FILENAME : name,
        timestamp: at,
        status,
        gameId,
        data: save,
        checkpoints,
      });
    }
    await settings.putRecords(brought.settings);
  });
  await settings.reload();
  return forBoard && open ? open.loadGame(forBoard.save, forBoard.checkpoints) : null;
}
