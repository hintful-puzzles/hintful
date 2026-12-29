/**
 * One visit to a puzzle's page: the `Puzzle`, which board it opens on, and
 * what is written down as it is played. Nothing here draws: the screen reads
 * the signals and shows what {@link SessionReport} tells it.
 */
import { computed, Signal, signal } from "@lit-labs/signals";
import { effect } from "signal-utils/subtle/microtask-effect";
import { savedGames } from "../../store/saved-games.ts";
import { settings } from "../../store/settings.ts";
import { debounce } from "../../utils/timing.ts";
import { chooseFirstPreset, dealFirstPreset, dealNewGame } from "./deal-actions.ts";
import { readPosition } from "./position-link.ts";
import { Puzzle } from "./puzzle.ts";

/** What the page was asked for. */
export interface SessionRequest {
  puzzleId: string;
  /** A game ID or random seed, with encoded params, from the URL. */
  gameId?: string;
  /** What is played on that game, from the URL (`position-link.ts`). */
  position?: string;
  /** Encoded params from the URL. */
  params?: string;
  /** The type the player chose on the page of another ruleset of this
   * puzzle. */
  chosenParams?: string;
}

/** Something that did not open as asked, for the screen to say. */
export type SessionReport =
  | { kind: "type-not-restored" }
  | { kind: "bad-url-type"; params: string; error: string }
  | { kind: "bad-url-id"; gameId: string; error: string }
  /** The link's board opened, without what it says is played on it. */
  | { kind: "position-not-read" }
  /** A game imported on another page did not open on this one. */
  | { kind: "import-not-opened"; error: string };

/** How long changes settle before they are written. */
const AUTOSAVE_DELAY_MS = 250;

export class GameSession {
  private readonly _puzzle = signal<Puzzle | null>(null);
  private readonly _loaded = signal(false);
  private disposed = false;
  private timerHeld = false;
  private readonly stops: Array<() => void> = [];

  private autoSaveFilename: string | null = null;
  /** The board last recorded as the one to re-deal. */
  private recordedGameId: string | null = null;
  /** The name the player last saved or loaded a board under. */
  private savedFile: { name: string; gameId: string | null } | null = null;
  /** Whether this visit has recorded the puzzle as played: once a visit, so a
   * move does not cost a database write. */
  private playRecorded = false;

  constructor(
    private readonly request: SessionRequest,
    private readonly report: (report: SessionReport) => void,
  ) {}

  get puzzle(): Puzzle | null {
    return this._puzzle.get();
  }

  /** Whether the first board has been dealt or restored. */
  get loaded(): boolean {
    return this._loaded.get();
  }

  /** The filename the board in play was saved or loaded under, if it was. */
  get savedFilename(): string | null {
    const file = this.savedFile;
    return file && file.gameId === this.puzzle?.currentGameId ? file.name : null;
  }

  /** Create the puzzle and put a board on it. */
  async start(): Promise<void> {
    document.addEventListener("visibilitychange", this.handleVisibility);
    window.addEventListener("pagehide", this.flush);
    this.reducedMotion.addEventListener("change", this.handleReducedMotion);

    const puzzle = await Puzzle.create(this.request.puzzleId);
    if (this.disposed) {
      await puzzle.delete();
      return;
    }
    this._puzzle.set(puzzle);
    await this.updateTimerPaused();
    await this.handleReducedMotion();

    await settings.loaded;
    void settings.setLastOpened(puzzle.puzzleId, Date.now());
    await this.followPreferences(puzzle);
    await this.chooseParams(puzzle);
    const remembered = await this.openRememberedGame(puzzle);
    const opened = (await this.openHandedGame(puzzle)) || remembered;
    const kept = !(await this.chooseType(puzzle)) && opened;
    if (!kept && !(await dealNewGame(puzzle)) && !opened) {
      // The remembered type found no board, or the player stopped the search
      // for one, and there is none on screen to keep.
      await dealFirstPreset(puzzle);
    }
    this._loaded.set(true);
    if (this.disposed) return;
    this.followParams(puzzle);
    this.followBoard(puzzle);
  }

  async dispose(): Promise<void> {
    this.disposed = true;
    document.removeEventListener("visibilitychange", this.handleVisibility);
    window.removeEventListener("pagehide", this.flush);
    this.reducedMotion.removeEventListener("change", this.handleReducedMotion);
    for (const stop of this.stops.splice(0)) stop();
    const puzzle = this.puzzle;
    this._puzzle.set(null);
    await this.record.flush();
    await puzzle?.delete();
  }

  /** Hold the solve timer: something covers the board. */
  async holdTimer(held: boolean): Promise<void> {
    if (held === this.timerHeld) return;
    this.timerHeld = held;
    await this.updateTimerPaused();
  }

  async saveGameAs(filename: string): Promise<void> {
    const puzzle = this.puzzle;
    if (!puzzle) return;
    await savedGames.saveGame(puzzle, filename);
    this.savedFile = { name: filename, gameId: puzzle.currentGameId };
  }

  /** Load a saved game. The error to show, or `null` once it is loaded. */
  async loadSavedGame(filename: string): Promise<string | null> {
    const puzzle = this.puzzle;
    if (!puzzle) return null;
    const { error, gameId } = await savedGames.loadGame(puzzle, filename);
    if (error !== undefined) return error;
    this.savedFile = { name: filename, gameId: gameId ?? null };
    return null;
  }

  // --- the page ----------------------------------------------------

  /** A board's canvas is no stylesheet's to still, so the engine is told. */
  private readonly reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  private readonly handleReducedMotion = async () => {
    await this.puzzle?.setReducedMotion(this.reducedMotion.matches);
  };

  /** Nobody is solving a puzzle they cannot see, so the solve timer holds
   * while the page is hidden or the board covered. The one place it is paused,
   * so that neither reason ending restarts it under the other. */
  private async updateTimerPaused(): Promise<void> {
    await this.puzzle?.setTimerPaused(
      this.timerHeld || document.visibilityState === "hidden",
    );
  }

  private readonly handleVisibility = async () => {
    // `visibilitychange` is the last event a mobile OS reliably sends before
    // it discards a backgrounded app.
    if (document.visibilityState === "hidden") this.flush();
    await this.updateTimerPaused();
  };

  /** Write what is pending now. A page about to be hidden or unloaded may run
   * nothing after this event. */
  private readonly flush = () => {
    void this.record.flush();
  };

  // --- which board ---------------------------------------------------

  /** Set the params new games start from: the URL's if valid, else the last
   * used, else the first preset. This applies even when a game id is given, for
   * the games dealt after it. */
  private async chooseParams(puzzle: Puzzle): Promise<void> {
    const { puzzleId } = puzzle;
    const { params: asked } = this.request;
    if (asked) {
      const error = await puzzle.setParams(asked);
      if (!error) return;
      console.warn(`Error setting ${puzzleId} params to "${asked}": ${error}`);
      this.report({ kind: "bad-url-type", params: asked, error });
    }
    const remembered = await settings.getParams(puzzleId);
    if (remembered) {
      const error = await puzzle.setParams(remembered);
      if (!error) return;
      console.warn(`Error setting ${puzzleId} params to "${remembered}": ${error}`);
      // Don't try those again. Say so, because the board the player gets is
      // not the one they last chose.
      await settings.setParams(puzzleId, null);
      this.report({ kind: "type-not-restored" });
    }
    // A player who has never chosen a type starts on the first preset, not on
    // the game's `defaultParams()`, which is often a mid-sized, mid-tier board
    // and slower to deal (owner, 2026-09-26: "on every fresh use, we have it
    // use the easiest game type"). Every presets menu ran smallest and easiest
    // first when all of them were read on that date.
    await chooseFirstPreset(puzzle);
  }

  /** Choose the type the player chose on another ruleset's page, as this
   * page's own menu would. Whether that calls for a new board: one already of
   * the type is kept. */
  private async chooseType(puzzle: Puzzle): Promise<boolean> {
    const { chosenParams: params } = this.request;
    if (!params || params === puzzle.currentParams) return false;
    const error = await puzzle.setParams(params);
    if (error) {
      this.report({ kind: "bad-url-type", params, error });
      return false;
    }
    await settings.setParams(puzzle.puzzleId, params);
    return true;
  }

  /** Put a game on the board from, in order of preference, the URL's game id,
   * the most recent autosave or the board this puzzle last dealt. False where
   * none of them gave one. A type asked for in the URL wins over both of the
   * remembered ones, which may not match it. */
  private async openRememberedGame(puzzle: Puzzle): Promise<boolean> {
    if (this.request.gameId && (await this.openUrlGame(puzzle, this.request.gameId)))
      return true;
    // Before the autosave is looked for: an adopted one is removed once the
    // board on screen is unstarted, and a type link is not asking for that.
    if (this.request.params) return false;
    this.autoSaveFilename = await savedGames.findMostRecentAutoSave(puzzle.puzzleId);
    if (
      this.autoSaveFilename &&
      (await savedGames.restoreAutoSavedGame(puzzle, this.autoSaveFilename))
    )
      return true;
    return this.redealLastBoard(puzzle);
  }

  /** Open the game another page's import left for this puzzle, over the one
   * just resumed, as an import on this page would. */
  private async openHandedGame(puzzle: Puzzle): Promise<boolean> {
    const { found, error } = await savedGames.openHanded(puzzle);
    if (error !== undefined) this.report({ kind: "import-not-opened", error });
    return found && error === undefined;
  }

  private async openUrlGame(puzzle: Puzzle, gameId: string): Promise<boolean> {
    const { position: said } = this.request;
    const position = said ? await readPosition(said) : null;
    const placed =
      position !== null && (await puzzle.newGameFromId(gameId, position)) === null;
    const error = placed ? null : await puzzle.newGameFromId(gameId);
    if (error) {
      this.report({ kind: "bad-url-id", gameId, error });
      return false;
    }
    if (said && !placed) this.report({ kind: "position-not-read" });
    // A link to the board already in progress here resumes it: a player
    // reopening their own shared link, or tapping it twice, expects their
    // moves. Matched on the dealt board's id, since the link may carry a seed
    // where the autosave records the desc. A link that says where someone is
    // resumes only the game it began here, which is one opened from it before:
    // the player asked to be there, not where they once were by themselves.
    const resumable =
      puzzle.currentGameId &&
      (await savedGames.findAutoSaveOfGame(
        puzzle.puzzleId,
        puzzle.currentGameId,
        placed ? position : null,
      ));
    this.autoSaveFilename =
      resumable && (await savedGames.restoreAutoSavedGame(puzzle, resumable))
        ? resumable
        : savedGames.makeAutoSaveFilename();
    return true;
  }

  /** No autosave means no move was ever made on the board this puzzle was last
   * showing, so re-deal *that* board rather than a new one. */
  private async redealLastBoard(puzzle: Puzzle): Promise<boolean> {
    const lastGameId = await settings.getLastGameId(puzzle.puzzleId);
    if (!lastGameId) return false;
    const error = await puzzle.newGameFromId(lastGameId);
    if (!error) return true;
    // The player never asked for this board, so its loss is not a decision to
    // put in front of them. Forget it so the next load does not retry.
    console.warn(
      `Dropping unusable remembered board for ${puzzle.puzzleId}: ` +
        `${lastGameId}: ${error}`,
    );
    await settings.setLastGameId(puzzle.puzzleId, null);
    return false;
  }

  // --- what is written down ----------------------------------------

  /** A preference cleared or changed anywhere takes effect on the open
   * puzzle. */
  private async followPreferences(puzzle: Puzzle): Promise<void> {
    const first = await settings.getPuzzlePreferences(puzzle.puzzleId);
    await puzzle.setPreferences(first);
    let applied = JSON.stringify(first);
    const wanted = settings.preferencesOf(puzzle.puzzleId);
    this.stops.push(
      effect(() => {
        const preferences = wanted.get();
        if (preferences === null) return;
        const said = JSON.stringify(preferences);
        if (said === applied) return;
        applied = said;
        void puzzle.replacePreferences(preferences);
      }),
    );
  }

  /** Remember the type chosen, once the board on screen is of another. */
  private followParams(puzzle: Puzzle): void {
    const board = computed(() => puzzle.currentParams);
    // The first board's is not a choice made here.
    let seen = board.get();
    this.stops.push(
      effect(() => {
        const params = board.get();
        if (params === seen) return;
        seen = params;
        const chosen = Signal.subtle.untrack(() => puzzle.params);
        if (chosen) void settings.setParams(puzzle.puzzleId, chosen);
      }),
    );
  }

  /** Write the board down as it changes. */
  private followBoard(puzzle: Puzzle): void {
    this.stops.push(
      effect(() => {
        // What a save and its record are made of.
        puzzle.latestSave;
        puzzle.checkpoints;
        puzzle.currentGameId;
        this.record(puzzle);
      }),
    );
  }

  private readonly record = debounce(
    (puzzle: Puzzle) => this.writeGameState(puzzle),
    AUTOSAVE_DELAY_MS,
  );

  private async writeGameState(puzzle: Puzzle): Promise<void> {
    const gameId = puzzle.currentGameId;
    if (!gameId) return;
    // The autosave first: a flush on leaving the page starts its write before
    // the settings writes below, and a page frozen part-way keeps the moves.
    if (puzzle.played && !puzzle.isSolved) {
      // Wait to autosave until the user has made at least one actual move, to
      // avoid autosaving from just browsing through puzzles.
      this.autoSaveFilename ??= savedGames.makeAutoSaveFilename();
      await savedGames.autoSaveGame(puzzle, this.autoSaveFilename);
    } else if (this.autoSaveFilename) {
      // Don't retain autosave for solved or unstarted puzzle.
      const filename = this.autoSaveFilename;
      this.autoSaveFilename = null;
      await savedGames.removeAutoSavedGame(puzzle, filename);
    }
    if (gameId !== this.recordedGameId) {
      this.recordedGameId = gameId;
      // Remember the board itself, so reopening this puzzle shows it again
      // rather than dealing a new one. Not an autosave: see
      // `PuzzleSettings.lastGameId`.
      await settings.setLastGameId(puzzle.puzzleId, gameId);
    }
    if (puzzle.played && !this.playRecorded) {
      this.playRecorded = true;
      await settings.setLastPlayed(puzzle.puzzleId, Date.now());
    }
  }
}
