import type { Played } from "../engine/contract/played.ts";
import type { PuzzleId } from "../engine/contract/types.ts";
import { sameValue } from "../engine/midend/same-value.ts";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import { equalSet } from "../utils/equal.ts";
import { liveQuerySignal } from "../utils/signals.ts";
import {
  db,
  PUZZLE_ID_MAX,
  PUZZLE_ID_MIN,
  type SavedGameMetadata,
  SaveType,
  TIMESTAMP_MAX,
  TIMESTAMP_MIN,
} from "./db.ts";
import type { FiledGame } from "./game-file.ts";
import { keepStorage } from "./keep-storage.ts";

/** The constant filename for the single quick-save slot. With
 * `SaveType.Quick`, `[puzzleId, Quick, QUICK_SAVE_FILENAME]` is a
 * unique key, so there is exactly one quick-save per puzzle. */
export const QUICK_SAVE_FILENAME = "quicksave";

/** The same, for the one game on its way to a puzzle's page. */
const HANDED_FILENAME = "handed";

/** Whether the game in `save` began at the position `from`. */
async function beganAt(save: Uint8Array | Blob, from: Played): Promise<boolean> {
  const { from: began } = JSON.parse(await new Blob([save as BlobPart]).text()) as {
    from?: unknown;
  };
  return sameValue(began, from);
}

class SavedGames {
  /**
   * Return a list of saved games for puzzleId if provided, or all puzzles if not.
   */
  async listSavedGames(puzzleId?: PuzzleId): Promise<readonly SavedGameMetadata[]> {
    return db.savedGames
      .where("[saveType+puzzleId+timestamp]")
      .between(
        [SaveType.User, puzzleId ?? PUZZLE_ID_MIN, TIMESTAMP_MIN],
        [SaveType.User, puzzleId ?? PUZZLE_ID_MAX, TIMESTAMP_MAX],
      )
      .toArray();
  }

  /**
   * A self-updating, reactive Signal version of listSavedGames.
   */
  savedGamesLiveQuery(puzzleId?: PuzzleId) {
    return liveQuerySignal([], () => this.listSavedGames(puzzleId), {
      equals: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    });
  }

  /**
   * Load filename into puzzle.
   * Returns string error message if unsuccessful.
   */
  async loadGame(
    puzzle: Puzzle,
    filename: string,
  ): Promise<{ error?: string; gameId?: string }> {
    const { found, error, gameId } = await this.loadFromDB({
      puzzle,
      filename,
      saveType: SaveType.User,
    });
    if (!found) {
      return { error: `File not found: ${filename}` };
    }
    return { error, gameId };
  }

  /**
   * Save puzzle as filename.
   * (Replaces existing save with same name, if any.)
   */
  async saveGame(puzzle: Puzzle, filename: string) {
    await this.saveToDB({
      puzzle,
      filename,
      saveType: SaveType.User,
    });
  }

  /**
   * Delete saved puzzle. Does nothing if filename doesn't exist.
   */
  async removeSavedGame(puzzleOrId: Puzzle | PuzzleId, filename: string) {
    const puzzleId = typeof puzzleOrId === "string" ? puzzleOrId : puzzleOrId.puzzleId;
    await db.savedGames.delete([puzzleId, SaveType.User, filename]);
  }

  /**
   * Delete all (user-)saved puzzles.
   */
  async removeAllSavedGames() {
    await db.savedGames
      .where("[saveType+puzzleId+timestamp]")
      .between(
        [SaveType.User, PUZZLE_ID_MIN, TIMESTAMP_MIN],
        [SaveType.User, PUZZLE_ID_MAX, TIMESTAMP_MAX],
      )
      .delete();
  }

  /**
   * Return a name of the form `${baseName}${number}` that doesn't currently
   * exist in SavedGames for puzzleId.
   */
  async makeUntitledFilename(
    puzzleId: PuzzleId,
    baseName: string = "Untitled-",
  ): Promise<string> {
    // Find existing filenames for puzzleId that start with baseName
    // and extract the highest numeric suffix.
    let maxSuffix = 0;
    await db.savedGames
      .where("[puzzleId+saveType+filename]")
      .between(
        [puzzleId, SaveType.User, baseName],
        [puzzleId, SaveType.User, `${baseName}\uffff`],
      )
      .each(({ filename }) => {
        const suffix = Number.parseInt(filename.slice(baseName.length), 10);
        if (!Number.isNaN(suffix) && suffix > maxSuffix) {
          maxSuffix = suffix;
        }
      });
    return `${baseName}${maxSuffix + 1}`;
  }

  /**
   * Reactive set of each PuzzleId that has at least one autosaved game.
   */
  get autoSavedPuzzles(): Set<PuzzleId> {
    return this._autoSavedPuzzles.get();
  }

  private _autoSavedPuzzles = liveQuerySignal<Set<PuzzleId>>(
    new Set(),
    async () => {
      // Extract puzzleIds from the saveType+puzzleId index where SaveType.Auto
      const keys = (await db.savedGames
        .where("[saveType+puzzleId+timestamp]")
        .between(
          [SaveType.Auto, PUZZLE_ID_MIN, TIMESTAMP_MIN],
          [SaveType.Auto, PUZZLE_ID_MAX, TIMESTAMP_MAX],
        )
        .uniqueKeys()) as unknown as [SaveType, PuzzleId, number][];
      return new Set(keys.map((key) => key[1]));
    },
    {
      equals: equalSet,
    },
  );

  /**
   * Return the filename of the most recent autosave for puzzleId, if any.
   */
  async findMostRecentAutoSave(puzzleId: PuzzleId): Promise<string | null> {
    const record = await db.savedGames
      .where("[saveType+puzzleId+timestamp]")
      .between(
        [SaveType.Auto, puzzleId, TIMESTAMP_MIN],
        [SaveType.Auto, puzzleId, TIMESTAMP_MAX],
      )
      .last();

    return record?.filename ?? null;
  }

  /**
   * The filename of the most recent autosave of `puzzleId` playing the board
   * `gameId` (a `params:desc` id, as {@link Puzzle.currentGameId} gives), if
   * any: the progress a link to that board should resume. With `from`, only a
   * game that began at that position counts.
   */
  async findAutoSaveOfGame(
    puzzleId: PuzzleId,
    gameId: string,
    from: Played | null = null,
  ): Promise<string | null> {
    const records = await db.savedGames
      .where("[saveType+puzzleId+timestamp]")
      .between(
        [SaveType.Auto, puzzleId, TIMESTAMP_MIN],
        [SaveType.Auto, puzzleId, TIMESTAMP_MAX],
      )
      .reverse()
      .toArray();
    for (const { filename, data, ...record } of records) {
      if (record.gameId !== gameId) continue;
      if (from === null || (await beganAt(data, from))) return filename;
    }
    return null;
  }

  makeAutoSaveFilename(): string {
    // This could be a uuid or some random chars to avoid possible duplication,
    // but a timestamp is probably sufficient for now.
    return `autosave-${Date.now()}`;
  }

  /**
   * Create or update the autosave record for puzzle.
   */
  async autoSaveGame(puzzle: Puzzle, autoSaveFilename: string) {
    const data = puzzle.latestSave;
    if (data === null) return;
    await this.saveToDB({
      puzzle,
      data,
      filename: autoSaveFilename,
      saveType: SaveType.Auto,
    });
  }

  async removeAutoSavedGame(puzzleOrId: Puzzle | PuzzleId, autoSaveFilename: string) {
    const puzzleId = typeof puzzleOrId === "string" ? puzzleOrId : puzzleOrId.puzzleId;
    // (Table.delete does nothing if primary key not in table.)
    // (Unlike Table.get, compound primary key must be passed as array.)
    await db.savedGames.delete([puzzleId, SaveType.Auto, autoSaveFilename]);
  }

  async restoreAutoSavedGame(
    puzzle: Puzzle,
    autoSaveFilename: string,
  ): Promise<boolean> {
    const { found, error } = await this.loadFromDB({
      puzzle,
      saveType: SaveType.Auto,
      filename: autoSaveFilename,
    });
    if (error) {
      // An autosave the current build cannot replay is expendable — it is one
      // board the player did not ask to keep, and refusing to open the game at
      // all is far worse than losing it. Two ways that happens, both handled
      // the same way: data that is no saved game, and a save whose move log
      // this build no longer plays and which holds no position this build
      // reads, as one from before saves held it.
      //
      // Throwing instead would brick that puzzle's page on every visit: the
      // crash happens during startup, so the player cannot even start a new
      // game to get out of it. Dropping it deals a fresh board next visit.
      const isUnplayable =
        error.includes("Could not restore this saved game") ||
        error.includes("Could not read save");
      if (isUnplayable) {
        console.warn(
          `Dropping unplayable autosave ${autoSaveFilename} for ${puzzle.puzzleId}: ${error}`,
        );
        await this.removeAutoSavedGame(puzzle.puzzleId, autoSaveFilename);
        return false;
      }
      throw new Error(`Error restoring autosave ${autoSaveFilename}: ${error}`);
    }
    return found;
  }

  async removeAllAutoSavedGames() {
    await db.savedGames
      .where("[saveType+puzzleId+timestamp]")
      .between(
        [SaveType.Auto, PUZZLE_ID_MIN, TIMESTAMP_MIN],
        [SaveType.Auto, PUZZLE_ID_MAX, TIMESTAMP_MAX],
      )
      .delete();
  }

  // --- quick-save: one dedicated slot per puzzle --------------------

  /** Create or overwrite the quick-save slot for `puzzle`. */
  async quickSave(puzzle: Puzzle) {
    await this.saveToDB({
      puzzle,
      filename: QUICK_SAVE_FILENAME,
      saveType: SaveType.Quick,
    });
  }

  /**
   * Restore the quick-save slot into `puzzle`. Returns `found: false`
   * when no slot exists, or an error string when the slot is present
   * but unreadable.
   */
  async quickLoad(
    puzzle: Puzzle,
  ): Promise<{ found: boolean; error?: string; gameId?: string }> {
    return this.loadFromDB({
      puzzle,
      filename: QUICK_SAVE_FILENAME,
      saveType: SaveType.Quick,
    });
  }

  async removeQuickSave(puzzleOrId: Puzzle | PuzzleId) {
    const puzzleId = typeof puzzleOrId === "string" ? puzzleOrId : puzzleOrId.puzzleId;
    await db.savedGames.delete([puzzleId, SaveType.Quick, QUICK_SAVE_FILENAME]);
  }

  async removeAllQuickSaves() {
    await db.savedGames
      .where("[saveType+puzzleId+timestamp]")
      .between(
        [SaveType.Quick, PUZZLE_ID_MIN, TIMESTAMP_MIN],
        [SaveType.Quick, PUZZLE_ID_MAX, TIMESTAMP_MAX],
      )
      .delete();
  }

  /** Reactive set of each PuzzleId that currently has a quick-save, so
   * a Quick-load control can enable/disable itself. Mirrors
   * `autoSavedPuzzles`. */
  get quickSavedPuzzles(): Set<PuzzleId> {
    return this._quickSavedPuzzles.get();
  }

  hasQuickSave(puzzleId: PuzzleId): boolean {
    return this.quickSavedPuzzles.has(puzzleId);
  }

  private _quickSavedPuzzles = liveQuerySignal<Set<PuzzleId>>(
    new Set(),
    async () => {
      const keys = (await db.savedGames
        .where("[saveType+puzzleId+timestamp]")
        .between(
          [SaveType.Quick, PUZZLE_ID_MIN, TIMESTAMP_MIN],
          [SaveType.Quick, PUZZLE_ID_MAX, TIMESTAMP_MAX],
        )
        .uniqueKeys()) as unknown as [SaveType, PuzzleId, number][];
      return new Set(keys.map((key) => key[1]));
    },
    {
      equals: equalSet,
    },
  );

  // --- a game handed to another puzzle's page ------------------------

  /** Leave a game for its puzzle's page to open, over whatever that page
   * resumes, so that Undo there brings back the game it takes the place of. */
  async hand({ puzzleId, save, checkpoints }: FiledGame) {
    await db.savedGames.put({
      puzzleId,
      filename: HANDED_FILENAME,
      saveType: SaveType.Handed,
      timestamp: Date.now(),
      status: "ongoing",
      gameId: "",
      data: save,
      checkpoints,
    });
  }

  /** Open the game left for `puzzle`, if one was. It is gone from the store
   * before it is opened, so one that breaks the page breaks it once. */
  async openHanded(puzzle: Puzzle): Promise<{ found: boolean; error?: string }> {
    const key: [PuzzleId, SaveType, string] = [
      puzzle.puzzleId,
      SaveType.Handed,
      HANDED_FILENAME,
    ];
    const record = await db.transaction("rw", db.savedGames, async () => {
      const left = await db.savedGames.get(key);
      if (left) await db.savedGames.delete(key);
      return left;
    });
    if (!record) return { found: false };
    const data = record.data as Uint8Array<ArrayBuffer>;
    const error = await puzzle.loadGame(data, record.checkpoints);
    return error === null ? { found: true } : { found: true, error };
  }

  /**
   * Delete all saved games of any type (clear the savedGames table)
   */
  async removeAll() {
    await db.savedGames.clear();
  }

  /**
   * Loads filename into puzzle and returns true if successful.
   * If filename does not exist, returns false.
   * If filename exists but has an error, returns the error message.
   */
  private async loadFromDB({
    puzzle,
    filename,
    saveType,
  }: {
    puzzle: Puzzle;
    filename: string;
    saveType: SaveType;
  }): Promise<{ found: boolean; error?: string; gameId?: string }> {
    const record = await db.savedGames.get({
      puzzleId: puzzle.puzzleId,
      saveType,
      filename,
    });
    if (!record) {
      return { found: false };
    }

    let data: Uint8Array<ArrayBuffer>;
    if (record.data instanceof Blob) {
      // Blob data (stored by earlier versions)
      const buffer = await record.data.arrayBuffer();
      data = new Uint8Array(buffer);
    } else {
      data = record.data;
    }
    const error = await puzzle.loadGame(data, record.checkpoints);
    if (error) {
      return { found: true, error };
    }
    return { found: true, gameId: record.gameId };
  }

  /**
   * Saves puzzle into filename, overwriting any existing item.
   */
  private async saveToDB({
    puzzle,
    filename,
    saveType,
    data: held,
  }: {
    puzzle: Puzzle;
    filename: string;
    saveType: SaveType;
    /** The save's bytes, where the page already has them: the write then
     * starts before this returns, which a page being unloaded needs. */
    data?: Uint8Array<ArrayBuffer>;
  }) {
    if (saveType !== SaveType.Auto) keepStorage();
    const puzzleId = puzzle.puzzleId;
    const timestamp = Date.now();
    const status = puzzle.status;
    const gameId = puzzle.currentGameId ?? "";
    // Bytes, not a Blob: Safari private browsing mode cannot store one.
    const data = held ?? (await puzzle.saveGame());
    const checkpoints = [...puzzle.checkpoints];
    const record = {
      puzzleId,
      filename,
      saveType,
      timestamp,
      status,
      gameId,
      data,
      checkpoints,
    };
    await db.transaction("rw", db.savedGames, (transaction) => {
      const written = db.savedGames.put(record);
      // IndexedDB commits by itself only once the page has had the request's
      // answer, which a page being unloaded never gets.
      transaction.idbtrans.commit();
      return written;
    });
  }
}

// Singleton saved games store instance
export const savedGames = new SavedGames();
