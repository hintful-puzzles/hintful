import { computed, type Signal } from "@lit-labs/signals";
import { liveQuery, type Subscription } from "dexie";
import { SignalMap } from "signal-utils/map";
import type { ConfigValues, PuzzleId } from "../engine/contract/types.ts";
import {
  type ControlsSide,
  DEFAULT_SHAPE_LAYOUT,
  type ShapeLayout,
  type WindowShape,
} from "../puzzle/main/layout.ts";
import { liveQuerySignal } from "../utils/signals.ts";
import {
  type CatalogOrder,
  type CatalogView,
  COMMON_SETTINGS_ID,
  type CommonSettings,
  db,
  type PuzzleSettings,
  type SettingsRecord,
} from "./db.ts";

const SHAPE_LAYOUT_KEY = {
  tall: "layoutTall",
  wide: "layoutWide",
  short: "layoutShort",
} as const satisfies Record<WindowShape, keyof CommonSettings>;

//
// @commonSetting decorator
//

const getCommonSetting = Symbol("getCommonSetting");
const setCommonSetting = Symbol("setCommonSetting");
/** A common setting nobody has stored. Named, because a stored `null` is a
 * value some settings keep on purpose, and the two must not be read as one. */
const UNSET = Symbol("unset");

type RequiredCommonSettings = Required<CommonSettings>;

interface CommonSettingOptions<K extends keyof CommonSettings, D, V> {
  default: D;
  fromDB?: (value: RequiredCommonSettings[K]) => V;
  toDB?: (value: V) => RequiredCommonSettings[K];
}

/**
 * @commonSetting decorator. Defines getter and setter for a reactive property
 * persisted to CommonSettings. Use in the Settings class. E.g.:
 *
 *   @commonSetting({ default: 10 })
 *   declare myNumericSetting: number;
 *
 * If the default value is a different type than can be set, use (e.g.):
 *
 *   @commonSetting<boolean>({ default: null })
 *   declare myBooleanSetting: boolean | null;
 *
 * If the database (CommonSettings) type is different from the property type,
 * define fromDB and toDB functions.
 *
 * @template V The type used for setting the property. Defaults to the DB type.
 * @template D The type of the default value. Inferred from options.default.
 * @template K The key in CommonSettings. Inferred from property name.
 */
function commonSetting<
  V = void, // void resolves to DB type
  D = unknown,
  K extends keyof CommonSettings = keyof CommonSettings,
>(options: CommonSettingOptions<K, D, V extends void ? RequiredCommonSettings[K] : V>) {
  return (target: unknown, propertyKey: K) => {
    type ActualV = V extends void ? RequiredCommonSettings[K] : V;

    Object.defineProperty(target, propertyKey, {
      get(this: Settings): D | ActualV {
        // An unset key takes the default; a stored `null` is a value and does not.
        const value = this[getCommonSetting](propertyKey);
        if (value === UNSET) {
          return options.default;
        }
        return options.fromDB ? options.fromDB(value) : (value as ActualV);
      },
      set(this: Settings, value: ActualV) {
        const dbValue = options.toDB
          ? options.toDB(value)
          : (value as RequiredCommonSettings[K]);
        this[setCommonSetting](propertyKey, dbValue);
      },
      enumerable: true,
      configurable: true,
    });
  };
}

/** `color-scheme-init.ts` runs before the database can be read, so the scheme
 * is mirrored where it can read it without waiting, or the page flashes. */
function mirrorColorScheme(scheme: CommonSettings["colorScheme"]): void {
  try {
    if (scheme === undefined) localStorage.removeItem("colorScheme");
    else localStorage.setItem("colorScheme", scheme);
  } catch {
    // A privacy manager is blocking localStorage. The player may see a flash
    // of the default scheme until the settings load.
  }
}

/**
 * Settings store singleton
 */
class Settings {
  // Reactive CommonSettings record with values in DB format, kept in step with
  // the database, another tab's writes included.
  private _commonSettings = new SignalMap<keyof CommonSettings, unknown>();
  private _subscription: Subscription;
  /** Common writes not yet committed. What the database says meanwhile is
   * older than what the map holds. */
  private _pendingWrites = 0;

  private readonly _loaded: Promise<void>;

  constructor() {
    let loaded: () => void = () => {};
    let failed: (error: unknown) => void = () => {};
    this._loaded = new Promise((resolve, reject) => {
      loaded = resolve;
      failed = reject;
    });
    this._subscription = liveQuery(() => this.getCommonSettings()).subscribe({
      next: (record) => {
        if (this._pendingWrites === 0) this.applyCommonSettings(record);
        loaded();
      },
      error: failed,
    });
  }

  // In regular app use, the settings singleton lives forever,
  // so this destructor never runs. But it may be useful in tests.
  destroy() {
    this._subscription.unsubscribe();
  }

  /**
   * Resolved once initial settings have been loaded.
   * (Settings will have default values if accessed before that.)
   */
  get loaded(): Promise<void> {
    return this._loaded;
  }

  private applyCommonSettings(record: CommonSettings): void {
    const stored = new Map(Object.entries(record));
    for (const key of [...this._commonSettings.keys()]) {
      if (!stored.has(key)) this._commonSettings.delete(key);
    }
    for (const [key, value] of stored) {
      const name = key as keyof CommonSettings;
      // Set only what differs: a set tells every reader of the key.
      if (JSON.stringify(this._commonSettings.get(name)) !== JSON.stringify(value))
        this._commonSettings.set(name, value);
    }
    mirrorColorScheme(record.colorScheme);
  }

  /** Take up now what the database holds, without waiting to be told. */
  async reload(): Promise<void> {
    this.applyCommonSettings(await this.getCommonSettings());
  }

  /**
   * Type safe getter for individual _commonSettings values. An unset key is
   * {@link UNSET} rather than `null`, because several settings store `null` as
   * a value of their own.
   * @private (uses symbol for sharing with commonSetting decorator)
   */
  [getCommonSetting] = <
    K extends keyof CommonSettings,
    V extends RequiredCommonSettings[K],
  >(
    key: K,
  ): V | typeof UNSET => {
    const value = this._commonSettings.get(key);
    return value === undefined ? UNSET : (value as V);
  };

  /**
   * Type safe setter for individual _commonSettings values.
   * Value cannot be undefined.
   * @private (uses symbol for sharing with commonSetting decorator)
   */
  [setCommonSetting] = <
    K extends keyof CommonSettings,
    V extends RequiredCommonSettings[K],
  >(
    key: K,
    value: V,
  ) => {
    this._commonSettings.set(key, value);
    if (key === "colorScheme") mirrorColorScheme(value as "light" | "dark" | "system");
    void this.writeCommonSetting(key, value);
  };

  private async writeCommonSetting(key: keyof CommonSettings, value: unknown) {
    this._pendingWrites += 1;
    try {
      // Merged into the record as it stands, which another tab may have written.
      await db.transaction("rw", db.settings, async () => {
        const data = { ...(await this.getCommonSettings()), [key]: value };
        await db.settings.put({ id: COMMON_SETTINGS_ID, type: "puzzle-common", data });
      });
    } finally {
      this._pendingWrites -= 1;
      if (this._pendingWrites === 0) await this.reload();
    }
  }

  //
  // PWAManager-only reactive settings
  //

  // For PWAManager use only (use pwaManager.allowOfflineUse instead)
  @commonSetting<boolean>({ default: null })
  declare allowOfflineUse: boolean | null;

  // For PWAManager use only (use pwaManager.autoUpdate instead)
  @commonSetting<boolean>({ default: null })
  declare autoUpdate: boolean | null;

  //
  // Public reactive settings
  //

  @commonSetting({
    // Follow the system by default: defaulting to light flashes a white page
    // at every player whose OS is dark. `color-scheme-init.ts` carries the
    // same default, because it runs before this store exists and would
    // otherwise paint the wrong one first.
    default: "system",
  })
  declare colorScheme: "light" | "dark" | "system";

  private _favoritePuzzles = computed<ReadonlySet<PuzzleId>>(
    () => new Set(this.storedFavoritePuzzles()),
  );

  private storedFavoritePuzzles(): readonly PuzzleId[] {
    const favorites = this[getCommonSetting]("favoritePuzzles");
    // No starter set: which puzzles are favorites is the player's choice alone.
    return favorites === UNSET ? [] : favorites;
  }

  get favoritePuzzles(): ReadonlySet<PuzzleId> {
    return this._favoritePuzzles.get();
  }

  isFavoritePuzzle(puzzleId: PuzzleId): boolean {
    return this.favoritePuzzles.has(puzzleId);
  }

  setFavoritePuzzle(puzzleId: PuzzleId, isFavorite: boolean) {
    const wasFavorite = this.isFavoritePuzzle(puzzleId);
    if (wasFavorite !== isFavorite) {
      const oldFavorites = this.storedFavoritePuzzles();
      const newFavorites = isFavorite
        ? [...oldFavorites, puzzleId].sort()
        : oldFavorites.filter((id) => id !== puzzleId);
      this[setCommonSetting]("favoritePuzzles", newFavorites);
    }
  }

  @commonSetting<CatalogView>({ default: "map" })
  declare catalogView: CatalogView;

  @commonSetting<CatalogOrder>({ default: "name" })
  declare catalogOrder: CatalogOrder;

  @commonSetting({ default: true })
  declare showMouseButtonToggle: boolean;

  @commonSetting({ default: true })
  declare rightButtonLongPress: boolean;

  @commonSetting({ default: true })
  declare rightButtonTwoFingerTap: boolean;

  @commonSetting({ default: 40 })
  declare rightButtonAudioVolume: number;

  @commonSetting({ default: 350 })
  declare rightButtonHoldTime: number;

  @commonSetting({ default: 8 })
  declare rightButtonDragThreshold: number;

  @commonSetting({ default: true })
  declare showEndNotification: boolean;

  @commonSetting({ default: true })
  declare showPuzzleKeyboard: boolean;

  /**
   * Whether a bare `u` / `r` / `n` / `h` runs Undo / Redo / New game / Next
   * hint. Upstream's `one_key_shortcuts`, and default on for the same reason.
   *
   * Unlike upstream's, this one never takes a letter away from a game: the key
   * reaches the game first and only becomes a command if the game declined it
   * (`src/puzzle/main/shortcuts.ts`). The preference is for a player who would
   * rather no bare letter ever meant anything at the app level.
   */
  @commonSetting({ default: true })
  declare oneKeyShortcuts: boolean;

  @commonSetting({
    default: Number.POSITIVE_INFINITY,
    // Store infinity as null (for json serialization)
    fromDB: (value) => value ?? Number.POSITIVE_INFINITY,
    toDB: (value) => (value === Number.POSITIVE_INFINITY ? null : value),
  })
  declare maxScale: number;

  /** Which side the Game controls dock on. The Menu takes the other. */
  @commonSetting({ default: "right" })
  declare layoutControlsSide: ControlsSide;

  /**
   * The layout in force for `shape`: what the player chose there, over that
   * shape's default. Each shape keeps its own choices, so a layout chosen on a
   * wide screen does not follow a player to a tall one.
   */
  layoutFor(shape: WindowShape): ShapeLayout {
    const stored = this[getCommonSetting](SHAPE_LAYOUT_KEY[shape]);
    return { ...DEFAULT_SHAPE_LAYOUT[shape], ...(stored === UNSET ? {} : stored) };
  }

  setLayoutFor(shape: WindowShape, choice: Partial<ShapeLayout>) {
    const key = SHAPE_LAYOUT_KEY[shape];
    const stored = this[getCommonSetting](key);
    this[setCommonSetting](key, { ...(stored === UNSET ? {} : stored), ...choice });
  }

  /** Forget every choice made for `shape`, so its default is in force. */
  resetLayoutFor(shape: WindowShape) {
    this[setCommonSetting](SHAPE_LAYOUT_KEY[shape], {});
  }

  //
  // Settings DB access
  //

  private async getCommonSettings(): Promise<CommonSettings> {
    const record = await db.settings.get(COMMON_SETTINGS_ID);
    return record?.type === "puzzle-common" ? record.data : { puzzlePreferences: {} };
  }

  private async getPuzzleSettings(puzzleId: PuzzleId): Promise<PuzzleSettings | null> {
    const record = await db.settings.get(puzzleId);
    return record?.type === "puzzle" ? record.data : null;
  }

  /** The preferences in force for a puzzle, as a signal: those of
   * {@link getPuzzlePreferences}, following a change or a clear made anywhere.
   * `null` until they are read. */
  preferencesOf(puzzleId: PuzzleId): Signal.Computed<ConfigValues | null> {
    // Made for each watcher: a signal shared between them would hold what it
    // last read, stale after a while unwatched.
    // Wrapped, to tell a record not yet read from a puzzle that has none.
    const stored = liveQuerySignal<{ record: PuzzleSettings | null } | null>(
      null,
      async () => ({ record: await this.getPuzzleSettings(puzzleId) }),
    );
    return computed(() => {
      const common = this[getCommonSetting]("puzzlePreferences");
      const read = stored.get();
      if (read === null) return null;
      return {
        ...(common === UNSET ? {} : common),
        ...read.record?.puzzlePreferences,
      };
    });
  }

  /** Rewrite a puzzle's record from the one stored, in one transaction, so
   * that two writes made at once cannot drop each other's. */
  private async updatePuzzleSettings(
    puzzleId: PuzzleId,
    update: (current: PuzzleSettings) => PuzzleSettings,
  ): Promise<void> {
    await db.transaction("rw", db.settings, async () => {
      const data = update((await this.getPuzzleSettings(puzzleId)) ?? {});
      await db.settings.put({ id: puzzleId, type: "puzzle", data });
    });
  }

  /**
   * Return all persisted puzzle preferences for puzzleId, including common
   * settings and app defaults.
   */
  async getPuzzlePreferences(puzzleId: PuzzleId): Promise<ConfigValues> {
    const commonPuzzlePreferences = this[getCommonSetting]("puzzlePreferences");
    const puzzleRecord = await this.getPuzzleSettings(puzzleId);
    return {
      ...(commonPuzzlePreferences === UNSET ? {} : commonPuzzlePreferences),
      ...puzzleRecord?.puzzlePreferences,
    };
  }

  /**
   * Merge prefs into persisted puzzle preferences for puzzleId or persisted
   * common preferences as appropriate.
   */
  async setPuzzlePreferences(puzzleId: PuzzleId, prefs: ConfigValues): Promise<void> {
    const { commonPreferences, puzzlePreferences } = this.splitPuzzlePreferences(prefs);
    if (commonPreferences !== undefined) {
      this[setCommonSetting]("puzzlePreferences", commonPreferences);
    }

    if (puzzlePreferences !== undefined) {
      await this.updatePuzzleSettings(puzzleId, (current) => ({
        ...current,
        puzzlePreferences: { ...current.puzzlePreferences, ...puzzlePreferences },
      }));
    }
  }

  private splitPuzzlePreferences(prefs: ConfigValues): {
    commonPreferences?: ConfigValues;
    puzzlePreferences?: ConfigValues;
  } {
    // Right now, the only common puzzle preference is one-key-shortcuts.
    // TODO: move this function to src/puzzle/augment
    const { "one-key-shortcuts": oneKeyShortcuts, ...rest } = prefs;
    const commonPreferences =
      oneKeyShortcuts !== undefined
        ? { "one-key-shortcuts": oneKeyShortcuts }
        : undefined;
    const puzzlePreferences = Object.keys(rest).length > 0 ? rest : undefined;
    return { commonPreferences, puzzlePreferences };
  }

  async getParams(puzzleId: PuzzleId): Promise<string | null> {
    const puzzleRecord = await this.getPuzzleSettings(puzzleId);
    return puzzleRecord?.params ?? null;
  }

  /** Passing `null` clears the key rather than storing it. */
  async setParams(puzzleId: PuzzleId, params: string | null): Promise<void> {
    await this.updatePuzzleSettings(puzzleId, ({ params: _, ...current }) =>
      params === null ? current : { ...current, params },
    );
  }

  /** The board this puzzle last dealt — see `PuzzleSettings.lastGameId` for why
   * it lives here rather than in the autosave table. */
  async getLastGameId(puzzleId: PuzzleId): Promise<string | null> {
    const puzzleRecord = await this.getPuzzleSettings(puzzleId);
    return puzzleRecord?.lastGameId ?? null;
  }

  /** Passing `null` clears the key rather than storing it, matching
   * `setParams` — a remembered board this build can no longer deal is forgotten,
   * not recorded as absent. */
  async setLastGameId(puzzleId: PuzzleId, lastGameId: string | null): Promise<void> {
    await this.updatePuzzleSettings(puzzleId, ({ lastGameId: _, ...current }) =>
      lastGameId === null ? current : { ...current, lastGameId },
    );
  }

  /** Whether this puzzle's first-open card has been shown here. */
  async isIntroduced(puzzleId: PuzzleId): Promise<boolean> {
    const puzzleRecord = await this.getPuzzleSettings(puzzleId);
    return puzzleRecord?.introduced === true;
  }

  async setIntroduced(puzzleId: PuzzleId): Promise<void> {
    await this.updatePuzzleSettings(puzzleId, (current) => ({
      ...current,
      introduced: true,
    }));
  }

  /** Record that this puzzle is being played now. */
  async setLastPlayed(puzzleId: PuzzleId, at: number): Promise<void> {
    await this.updatePuzzleSettings(puzzleId, (current) => ({
      ...current,
      lastPlayed: at,
    }));
  }

  /** Record that this puzzle's page is being opened now. */
  async setLastOpened(puzzleId: PuzzleId, at: number): Promise<void> {
    await this.updatePuzzleSettings(puzzleId, (current) => ({
      ...current,
      lastOpened: at,
    }));
  }

  /** Reactive: when each puzzle was last opened or played here. */
  get lastSeen(): ReadonlyMap<PuzzleId, number> {
    return this._lastSeen.get();
  }

  private readonly _lastSeen = liveQuerySignal<ReadonlyMap<PuzzleId, number>>(
    new Map(),
    async () => {
      const records = await db.settings.where("type").equals("puzzle").toArray();
      return new Map(
        records.flatMap((r) => {
          if (r.type !== "puzzle") return [];
          const { lastOpened = 0, lastPlayed = 0 } = r.data;
          const at = Math.max(lastOpened, lastPlayed);
          return at > 0 ? [[r.id, at] as const] : [];
        }),
      );
    },
  );

  /** Reactive: {@link recentlyPlayed}, and `null` until it is read. Settings
   * that cannot be read are of no puzzle played, so a reader that waits for
   * this does not wait for ever. */
  get playedOrder(): readonly PuzzleId[] | null {
    return this._playedOrder.get();
  }

  private readonly _playedOrder = liveQuerySignal<readonly PuzzleId[] | null>(
    null,
    () => this.recentlyPlayed().catch(() => []),
  );

  /** The puzzles played here, the most recently played first. */
  async recentlyPlayed(): Promise<PuzzleId[]> {
    const records = await db.settings.where("type").equals("puzzle").toArray();
    return records
      .flatMap((r) =>
        r.type === "puzzle" && r.data.lastPlayed !== undefined
          ? [{ id: r.id, at: r.data.lastPlayed }]
          : [],
      )
      .sort((a, b) => b.at - a.at)
      .map((r) => r.id);
  }

  async clearAllSettings() {
    await db.settings.clear();
    await this.reload();
  }

  /** Every stored record, for an exported file. */
  async records(): Promise<SettingsRecord[]> {
    return db.settings.toArray();
  }

  /**
   * Store the records of an exported file over those here, inside the caller's
   * transaction; {@link reload} once it is done. Whether the app is kept for
   * offline use is about this device, so it stays as it is here.
   */
  async putRecords(records: readonly SettingsRecord[]): Promise<void> {
    const { allowOfflineUse, autoUpdate } = await this.getCommonSettings();
    await db.settings.bulkPut(
      records.map((record) => {
        if (record.type !== "puzzle-common") return record;
        const { allowOfflineUse: _, autoUpdate: __, ...data } = record.data;
        return {
          ...record,
          data: {
            ...data,
            ...(allowOfflineUse === undefined ? {} : { allowOfflineUse }),
            ...(autoUpdate === undefined ? {} : { autoUpdate }),
          },
        };
      }),
    );
  }
}

// Singleton settings store instance
export const settings = new Settings();
