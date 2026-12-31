import * as Sentry from "@sentry/browser";
import Dexie, { type EntityTable, type Table } from "dexie";
import type {
  ConfigValues,
  EncodedParams,
  GameStatus,
  PuzzleId,
} from "../engine/contract/types.ts";
import type { ControlsSide, ShapeLayout } from "../puzzle/main/layout.ts";

// Settings shared by all puzzles
export type CatalogView = "map" | "list";
export type CatalogOrder = "name" | "newest" | "played";

export interface CommonSettings {
  // App level settings
  allowOfflineUse?: boolean;
  autoUpdate?: boolean;
  colorScheme?: "light" | "dark" | "system";

  // Catalog-level settings
  favoritePuzzles?: PuzzleId[];
  /** How the home screen shows the catalog. */
  catalogView?: CatalogView;
  /** What the home screen's list is sorted by. */
  catalogOrder?: CatalogOrder;

  // Preferences shared between all puzzles
  puzzlePreferences?: ConfigValues;

  // Secondary button emulation
  showMouseButtonToggle?: boolean;
  rightButtonLongPress?: boolean;
  rightButtonTwoFingerTap?: boolean;
  rightButtonAudioVolume?: number; // 0-100; 0 disables
  rightButtonHoldTime?: number; // milliseconds
  rightButtonDragThreshold?: number; // css pixel radius

  // Appearance
  showEndNotification?: boolean;
  showPuzzleKeyboard?: boolean;
  oneKeyShortcuts?: boolean;
  maxScale?: number | null; // null in DB/json === Infinity in exposed value

  // Where the puzzle screen's panels dock (`src/puzzle/main/layout.ts`). The side
  // is kept once for the device; the rest once per window shape, holding only
  // what the player chose, so a default can change under a player who never
  // chose.
  layoutControlsSide?: ControlsSide;
  layoutTall?: Partial<ShapeLayout>;
  layoutWide?: Partial<ShapeLayout>;
  layoutShort?: Partial<ShapeLayout>;
}

// PuzzleId-specific settings
export interface PuzzleSettings {
  puzzlePreferences?: ConfigValues;
  // Default params for new puzzles
  params?: EncodedParams;

  /**
   * The game ID of the board this puzzle last dealt, so reopening the puzzle
   * shows that board rather than generating a new one.
   *
   * Deliberately here and **not** an autosave row. The home screen badges a
   * puzzle as having a game in progress by asking
   * `savedGames.autoSavedPuzzles.has(puzzleId)`, so the autosave table is not
   * merely storage — it is the definition of "you have something going here". A
   * board the player has only looked at is not that. `params` one line up
   * records the *type* a puzzle should open as; this records the *board*, which
   * is the same kind of fact one level finer.
   *
   * Optional, so every record written before it reads as "nothing remembered" —
   * no schema bump needed.
   */
  lastGameId?: string;

  /**
   * Whether this game's first-open card has been shown. Never counted or shown
   * to the player. Only this says so, and not `lastGameId`: a player who
   * played the game before the card existed is shown it once too (owner,
   * 2026-10-30).
   */
  introduced?: true;

  /**
   * When this game was last played, in milliseconds since the epoch: a visit
   * on which a board had a move on it. It orders the recently played games of
   * the quick-switch (owner, 2026-11-09) and of the home screen's list, and is
   * never shown or counted.
   */
  lastPlayed?: number;

  /**
   * When this game's page was last opened, in milliseconds since the epoch.
   * The card of a game with others listed as its rulesets opens the one last
   * open. Never shown or counted.
   */
  lastOpened?: number;
}

export const COMMON_SETTINGS_ID = "puzzle-common";

export type SettingsRecord =
  | { id: typeof COMMON_SETTINGS_ID; type: "puzzle-common"; data: CommonSettings }
  | { id: PuzzleId; type: "puzzle"; data: PuzzleSettings };

export enum SaveType {
  User = 0,
  Auto = 1,
  /** The single one-action quick-save slot per puzzle (one record per
   * puzzleId, constant filename). No schema bump: it is data under the
   * existing `[puzzleId+saveType+filename]` and
   * `[saveType+puzzleId+timestamp]` indexes. */
  Quick = 2,
  /** A game on its way from an imported file to its puzzle's page, which
   * takes it as it opens. At most one a puzzle, and in no list. */
  Handed = 3,
}

export const TIMESTAMP_MIN = Dexie.minKey;
export const TIMESTAMP_MAX = Dexie.maxKey;
export const PUZZLE_ID_MIN = Dexie.minKey;
export const PUZZLE_ID_MAX = Dexie.maxKey;

export interface SavedGameMetadata {
  filename: string; // user filename or autoSaveFilename
  puzzleId: PuzzleId;
  timestamp: number;
  status: GameStatus;
  gameId: string;
}

export interface SavedGameRecord extends SavedGameMetadata {
  saveType: SaveType; // IndexedDB can't index boolean, so use a number
  // Blob only in records written by earlier versions: Safari private browsing
  // mode cannot store one in IndexedDB, so new saves are bytes.
  data: Uint8Array<ArrayBuffer> | Blob;
  checkpoints?: readonly number[];
}

class Database extends Dexie {
  settings!: EntityTable<SettingsRecord, "id">;
  savedGames!: Table<SavedGameRecord, [PuzzleId, SaveType, string]>;

  constructor() {
    super("PuzzleAppData");
    this.version(2).stores({
      settings: ["id", "type"].join(", "),

      savedGames: [
        "&[puzzleId+saveType+filename]", // compound primary key
        "[saveType+puzzleId+timestamp]", // supports query by saveType, most recent
      ].join(", "),
    });
  }

  override open() {
    // Work around Safari https://bugs.webkit.org/show_bug.cgi?id=277615 (regression
    // of 273827), which can occur when a page wakes up after being in the background.
    // Dexie attempts to reopen the DB three times, then throws DatabaseClosedError.
    // The underlying WebKit error is "Connection to Indexed Database server lost.
    // Refresh the page to try again." (https://github.com/dexie/Dexie.js/issues/2008)
    const recoveryKey = "db-page-reload-attempted";
    let hasTriedRecovery = false;
    let canUseSessionStorage = false;
    try {
      hasTriedRecovery = sessionStorage.getItem(recoveryKey) !== null;
      canUseSessionStorage = true;
    } catch {}

    if (import.meta.env.VITE_SENTRY_DSN && hasTriedRecovery) {
      Sentry.addBreadcrumb({
        category: "db",
        message: "Reloaded page due to Safari IndexedDB bug",
      });
    }

    return super.open().then(
      (result) => {
        if (hasTriedRecovery) {
          sessionStorage.removeItem(recoveryKey);
        }
        return result;
      },
      (error: unknown) => {
        if (
          error instanceof Dexie.DexieError &&
          error.name === "DatabaseClosedError" &&
          error.message.includes("Refresh the page to try again") &&
          !hasTriedRecovery &&
          canUseSessionStorage
        ) {
          // If we haven't already tried to refresh the page, refresh it.
          sessionStorage.setItem(recoveryKey, "true");
          window.location.reload();
          // Return a promise that never resolves
          // to stop execution while the page reloads
          return new Dexie.Promise<Dexie>(() => {});
        }
        return Dexie.Promise.reject(error);
      },
    );
  }
}

// Singleton database instance
export const db = new Database();
