// Tier-3 persistence test (see the `testing` spec): the quick-save
// DB round-trip, run in-process against fake-indexeddb — the gap
// `add-quick-save-check-save` deferred for lack of an IndexedDB harness.

import { Signal } from "@lit-labs/signals";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PuzzleId } from "../engine/contract/types.ts";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import { resetDb } from "../test-setup/indexeddb.ts";
import { savedGames } from "./saved-games.ts";

/**
 * The minimum of `Puzzle` that `saveToDB`/`loadFromDB` touch: an id,
 * status/gameId metadata, checkpoints, and a `saveGame`/`loadGame` pair
 * that round-trips an opaque byte buffer. `saveGame` snapshots the
 * current bytes; `loadGame` adopts them — so a quickSave→quickLoad pair
 * is observable as "the loaded puzzle now holds the saved bytes".
 */
function fakePuzzle(puzzleId: string, initialState: string) {
  let bytes = new TextEncoder().encode(initialState);
  const fake = {
    puzzleId,
    status: "ongoing" as const,
    currentGameId: `${puzzleId}:seed#desc`,
    checkpoints: new Set<number>(),
    async saveGame(): Promise<Uint8Array<ArrayBuffer>> {
      return new Uint8Array(bytes) as Uint8Array<ArrayBuffer>;
    },
    async loadGame(
      data: Uint8Array,
      checkpoints: Iterable<number> = [],
    ): Promise<string | null> {
      bytes = new Uint8Array(data);
      fake.checkpoints = new Set(checkpoints);
      return null;
    },
    get decodedState(): string {
      return new TextDecoder().decode(bytes);
    },
  };
  return fake as typeof fake & Puzzle;
}

it("finds the game a link's position began, among those of its board", async () => {
  const puzzle = fakePuzzle("solo", '{"from":{"values":[0,3]}}');
  const byHand = fakePuzzle("solo", "{}");
  Object.assign(puzzle, { latestSave: await puzzle.saveGame() });
  Object.assign(byHand, { latestSave: await byHand.saveGame() });
  await savedGames.autoSaveGame(puzzle, "autosave-1");
  await savedGames.autoSaveGame(byHand, "autosave-2");
  const find = (from?: Record<string, number[]>) =>
    savedGames.findAutoSaveOfGame("solo", puzzle.currentGameId, from);
  expect(await find({ values: [0, 3] })).toBe("autosave-1");
  expect(await find({ values: [0, 4] })).toBeNull();
  expect(await find()).not.toBeNull();
});

/** Poll until `predicate()` holds or the budget elapses — liveQuery
 * emits asynchronously, so reactive assertions need a settle window. */
async function waitFor(predicate: () => boolean, ms = 500): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, 5));
  }
  return predicate();
}

/**
 * A `fakePuzzle` whose `loadGame` refuses with `error`, as the midend does for
 * a save whose move log this build cannot replay.
 */
function refusingPuzzle(puzzleId: string, error: string) {
  const fake = fakePuzzle(puzzleId, "board");
  return Object.assign(fake, {
    async loadGame(): Promise<string | null> {
      return error;
    },
  });
}

describe("saved-games: an autosave this build cannot replay", () => {
  beforeEach(async () => {
    await resetDb();
  });
  afterEach(async () => {
    await resetDb();
  });

  // The failure this covers reached a player: a crash *during startup* meant
  // the puzzle's page threw on every visit, and there was no way out from
  // inside the app — you cannot press "New game" on a page that never
  // finished loading. So an unreplayable autosave must be dropped, not
  // rethrown, and the only thing lost is one board nobody asked to keep.
  it.each([
    [
      "a move this build cannot play",
      "Could not restore this saved game: abcd: executeMove returned no state",
    ],
    ["a corrupt envelope", "Could not read save: unexpected end of JSON input"],
    [
      "data that is no saved game",
      "Could not read save: this file is not a saved game.",
    ],
  ])("is dropped rather than thrown: %s", async (_label, error) => {
    const puzzle = refusingPuzzle("abcd", error);
    await savedGames.autoSaveGame(puzzle, "autosave-1");

    // Must not throw, and must report "nothing restored" so the caller deals
    // a fresh board instead of showing an empty one.
    await expect(savedGames.restoreAutoSavedGame(puzzle, "autosave-1")).resolves.toBe(
      false,
    );

    // And the bad record is gone, so the next visit does not repeat the whole
    // dance — the difference between "one lost board" and "this puzzle is
    // broken for ever".
    const again = await savedGames.restoreAutoSavedGame(puzzle, "autosave-1");
    expect(again).toBe(false);
  });

  it("still throws on an error that is NOT a stale or unplayable save", async () => {
    // The escape hatch stays narrow: a genuine bug in the load path must keep
    // surfacing, or this becomes a blanket `catch {}` that hides everything.
    const puzzle = refusingPuzzle("abcd", 'Save is for "galaxies", not "abcd"');
    await savedGames.autoSaveGame(puzzle, "autosave-1");
    await expect(savedGames.restoreAutoSavedGame(puzzle, "autosave-1")).rejects.toThrow(
      /Error restoring autosave/,
    );
  });
});

describe("saved-games: the autosave a link to its board resumes", () => {
  beforeEach(async () => {
    await resetDb();
  });
  afterEach(async () => {
    await resetDb();
  });

  it("finds the latest autosave playing that board, and none for another", async () => {
    const board = (gameId: string) =>
      Object.assign(fakePuzzle("pegs", "board"), { currentGameId: gameId });
    await savedGames.autoSaveGame(board("7x7:A"), "autosave-1");
    await new Promise((r) => setTimeout(r, 2));
    await savedGames.autoSaveGame(board("7x7:B"), "autosave-2");
    await new Promise((r) => setTimeout(r, 2));
    await savedGames.autoSaveGame(board("7x7:A"), "autosave-3");

    expect(await savedGames.findAutoSaveOfGame("pegs", "7x7:A")).toBe("autosave-3");
    expect(await savedGames.findAutoSaveOfGame("pegs", "7x7:B")).toBe("autosave-2");
    expect(await savedGames.findAutoSaveOfGame("pegs", "7x7:C")).toBeNull();
    expect(await savedGames.findAutoSaveOfGame("solo", "7x7:A")).toBeNull();
  });
});

describe("saved-games: quick-save slot (fake-indexeddb)", () => {
  beforeEach(async () => {
    await resetDb();
  });
  afterEach(async () => {
    await resetDb();
  });

  it("quickSave then quickLoad round-trips the saved bytes", async () => {
    const saver = fakePuzzle("galaxies", "STATE-A");
    await savedGames.quickSave(saver);

    // A fresh puzzle with different bytes; quickLoad must overwrite them.
    const loader = fakePuzzle("galaxies", "STATE-B");
    expect(loader.decodedState).toBe("STATE-B");
    const result = await savedGames.quickLoad(loader);
    expect(result.found).toBe(true);
    expect(result.error).toBeUndefined();
    expect(loader.decodedState).toBe("STATE-A");
  });

  it("quickLoad reports not-found when no slot exists", async () => {
    const loader = fakePuzzle("galaxies", "STATE-B");
    const result = await savedGames.quickLoad(loader);
    expect(result.found).toBe(false);
  });

  it("a second quickSave overwrites the single slot", async () => {
    const p = fakePuzzle("galaxies", "FIRST");
    await savedGames.quickSave(p);
    await p.loadGame(new TextEncoder().encode("SECOND"));
    await savedGames.quickSave(p);

    // Exactly one quick-save record for this puzzle, holding "SECOND".
    const loader = fakePuzzle("galaxies", "empty");
    await savedGames.quickLoad(loader);
    expect(loader.decodedState).toBe("SECOND");
  });

  it("quick-saves are isolated per puzzleId", async () => {
    await savedGames.quickSave(fakePuzzle("galaxies", "G"));
    await savedGames.quickSave(fakePuzzle("pegs", "P"));

    const g = fakePuzzle("galaxies", "x");
    const peg = fakePuzzle("pegs", "x");
    await savedGames.quickLoad(g);
    await savedGames.quickLoad(peg);
    expect(g.decodedState).toBe("G");
    expect(peg.decodedState).toBe("P");
  });

  it("removeAllQuickSaves clears every slot", async () => {
    await savedGames.quickSave(fakePuzzle("galaxies", "G"));
    await savedGames.quickSave(fakePuzzle("pegs", "P"));
    await savedGames.removeAllQuickSaves();

    expect((await savedGames.quickLoad(fakePuzzle("galaxies", "x"))).found).toBe(false);
    expect((await savedGames.quickLoad(fakePuzzle("pegs", "x"))).found).toBe(false);
  });

  it("the reactive hasQuickSave signal flips as the slot appears and clears", async () => {
    const id: PuzzleId = "galaxies";
    // The signal only subscribes its liveQuery while watched; attach a
    // no-op Watcher so `hasQuickSave` reflects the live DB during the test.
    const watcher = new Signal.subtle.Watcher(() => {});
    const sig = (
      savedGames as unknown as { _quickSavedPuzzles: Signal.State<Set<PuzzleId>> }
    )._quickSavedPuzzles;
    watcher.watch(sig);
    try {
      // Touch the getter once so the watched value is current.
      void savedGames.quickSavedPuzzles;
      await savedGames.quickSave(fakePuzzle(id, "G"));
      expect(await waitFor(() => savedGames.hasQuickSave(id))).toBe(true);

      await savedGames.removeAllQuickSaves();
      expect(await waitFor(() => !savedGames.hasQuickSave(id))).toBe(true);
    } finally {
      watcher.unwatch(sig);
    }
  });
});

describe("saved-games: an autosave made as the page goes", () => {
  it("commits its transaction itself, from the bytes the page holds", async () => {
    await resetDb();
    // IndexedDB would commit only after the page had the request's answer, and
    // an unloading page gets none; no test here can unload one, so this holds
    // the call that stands in for it (seen in Chrome: without it, a move then
    // an immediate reload came back one move short).
    const commit = vi.spyOn(IDBTransaction.prototype, "commit");
    const puzzle = Object.assign(fakePuzzle("abcd", "board"), {
      latestSave: new TextEncoder().encode("held"),
      saveGame: () => Promise.reject(new Error("asked the worker")),
    });
    await savedGames.autoSaveGame(puzzle, "autosave-1");
    expect(commit).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
    await resetDb();
  });
});
