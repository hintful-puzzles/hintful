// @vitest-environment happy-dom
//
// Tier-3 persistence test: a device's data written to a file and brought to
// another, against `fake-indexeddb`.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import { resetDb } from "../test-setup/indexeddb.ts";
import { db, type SavedGameRecord, SaveType } from "./db.ts";
import {
  bringIn,
  exportEverything,
  exportPreferences,
  knownHere,
  replacedBy,
} from "./everything.ts";
import { readGameFile } from "./game-file.ts";
import { savedGames } from "./saved-games.ts";
import { settings } from "./settings.ts";

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

function row(
  puzzleId: string,
  saveType: SaveType,
  filename: string,
  said: string,
  timestamp = 1,
): SavedGameRecord {
  return {
    puzzleId,
    saveType,
    filename,
    timestamp,
    status: "ongoing",
    gameId: `${puzzleId}:x`,
    data: bytes({ said, moves: [1, 2] }),
    checkpoints: [1],
  };
}

async function readBack(data: Promise<Uint8Array>) {
  const read = readGameFile(await data);
  if (!("kind" in read) || read.kind !== "everything") throw new Error("not all");
  return read;
}

/** What is stored, as `puzzle type name: what it says`. */
const stored = async () =>
  (await db.savedGames.toArray())
    .map((r) => {
      const { said } = JSON.parse(new TextDecoder().decode(r.data as Uint8Array));
      return `${r.puzzleId} ${SaveType[r.saveType]} ${r.filename}: ${said}`;
    })
    .sort();

beforeEach(async () => {
  await resetDb();
  await settings.loaded;
  await settings.reload();
});

describe("everything on a device", () => {
  it("goes to an empty one, whole", async () => {
    const rows = [
      row("solo", SaveType.User, "Hard one", "a"),
      row("solo", SaveType.Quick, "quicksave", "b"),
      row("pearl", SaveType.Auto, "autosave-1", "c"),
    ];
    await db.savedGames.bulkPut(rows);
    await settings.setParams("solo", "3x3");
    settings.setFavoritePuzzle("pearl", true);
    await vi.waitFor(async () => expect(await db.settings.count()).toBe(2));
    const file = await readBack(exportEverything());
    const before = await stored();
    await resetDb();
    await settings.reload();

    expect(await replacedBy(file)).toEqual(["Your preferences and favorites"]);
    expect(await bringIn(file, null)).toBeNull();
    expect(await stored()).toEqual(before);
    expect(before).toHaveLength(3);
    expect((await db.savedGames.toArray()).map((r) => r.checkpoints)).toEqual([
      [1],
      [1],
      [1],
    ]);
    expect(await settings.getParams("solo")).toBe("3x3");
    expect(settings.isFavoritePuzzle("pearl")).toBe(true);
  });

  it("holds the latest game in progress of each puzzle, and no row that is no save", async () => {
    await db.savedGames.bulkPut([
      row("solo", SaveType.Auto, "autosave-2", "new", 2),
      row("solo", SaveType.Auto, "autosave-1", "old", 1),
      { ...row("pearl", SaveType.User, "bad", ""), data: new Uint8Array([1]) },
      row("pearl", SaveType.Handed, "handed", "passing through"),
    ]);
    const { games } = await readBack(exportEverything());
    expect(games.map((g) => g.name)).toEqual(["autosave-2"]);
  });

  it("can be the preferences alone", async () => {
    await db.savedGames.put(row("solo", SaveType.User, "Hard one", "a"));
    await settings.setParams("solo", "3x3");
    const { games, settings: records } = await readBack(exportPreferences());
    expect(games).toEqual([]);
    expect(records).toHaveLength(1);
  });
});

describe("a file brought to a device with games of its own", () => {
  const file = async () => {
    await db.savedGames.bulkPut([
      row("solo", SaveType.User, "Hard one", "theirs"),
      row("solo", SaveType.User, "Same", "same"),
      row("solo", SaveType.Quick, "quicksave", "theirs"),
      row("pearl", SaveType.Auto, "autosave-9", "theirs"),
    ]);
    const read = await readBack(exportEverything());
    await resetDb();
    await db.savedGames.bulkPut([
      row("solo", SaveType.User, "Hard one", "mine"),
      row("solo", SaveType.User, "Same", "same"),
      row("solo", SaveType.User, "Other", "mine"),
      row("solo", SaveType.Quick, "quicksave", "mine"),
      row("pearl", SaveType.Auto, "autosave-1", "mine", 100),
      row("net", SaveType.Auto, "autosave-1", "mine"),
    ]);
    return read;
  };

  it("says what it replaces, replaces that, and leaves the rest", async () => {
    const brought = await file();
    expect((await replacedBy(brought)).sort()).toEqual([
      "Pearl: the game in progress",
      "Sudoku: the last save",
      "Sudoku: “Hard one”",
      "Your preferences and favorites",
    ]);
    await bringIn(brought, null);
    expect(await stored()).toEqual([
      "net Auto autosave-1: mine",
      "pearl Auto autosave-9: theirs",
      "solo Quick quicksave: theirs",
      "solo User Hard one: theirs",
      "solo User Other: mine",
      "solo User Same: same",
    ]);
  });

  it("puts the open puzzle's game in progress on its board, not under it", async () => {
    const brought = await file();
    const loadGame = vi.fn(async () => "no such move");
    const open = { puzzleId: "pearl", loadGame } as unknown as Puzzle;
    // Its page would write the old board over a row changed beneath it.
    expect(await bringIn(brought, open)).toBe("no such move");
    expect(loadGame).toHaveBeenCalledWith(expect.any(Uint8Array), [1]);
    expect(await stored()).toContain("pearl Auto autosave-1: mine");
  });

  it("changes nothing where a part of it cannot be stored", async () => {
    const brought = await file();
    const before = await stored();
    vi.spyOn(settings, "putRecords").mockRejectedValueOnce(new Error("full"));
    await expect(bringIn(brought, null)).rejects.toThrow("full");
    expect(await stored()).toEqual(before);
    vi.restoreAllMocks();
  });
});

it("leaves whether the app is kept for offline use as this device has it", async () => {
  settings.allowOfflineUse = true;
  settings.maxScale = 2;
  await vi.waitFor(async () =>
    expect((await settings.records())[0]?.data).toMatchObject({ maxScale: 2 }),
  );
  const brought = await readBack(exportPreferences());
  await settings.clearAllSettings();
  await bringIn(brought, null);
  expect(settings.maxScale).toBe(2);
  expect(settings.allowOfflineUse).toBeNull();
});

it("leaves out what is of a puzzle this build does not have, and counts its games", async () => {
  await db.savedGames.bulkPut([
    row("solo", SaveType.User, "a", ""),
    row("puzzle-of-2030", SaveType.User, "b", ""),
  ]);
  await settings.setParams("puzzle-of-2030", "9");
  const { known, leftOut } = knownHere(await readBack(exportEverything()));
  expect(leftOut).toBe(1);
  expect(known.games.map((g) => g.puzzleId)).toEqual(["solo"]);
  expect(known.settings).toEqual([]);
});

it("a game handed to its puzzle's page opens there once", async () => {
  const loadGame = vi.fn(async () => null);
  const puzzle = { puzzleId: "solo", loadGame } as unknown as Puzzle;
  expect(await savedGames.openHanded(puzzle)).toEqual({ found: false });
  await savedGames.hand({ puzzleId: "solo", save: bytes({}), checkpoints: [0] });
  expect(await savedGames.openHanded(puzzle)).toEqual({ found: true });
  expect(loadGame).toHaveBeenCalledExactlyOnceWith(expect.any(Uint8Array), [0]);
  expect(await savedGames.openHanded(puzzle)).toEqual({ found: false });
});
