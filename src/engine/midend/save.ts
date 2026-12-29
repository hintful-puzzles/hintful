/**
 * The save format: a versioned JSON envelope, UTF-8 encoded into the bytes the
 * Dexie store holds (`SavedGameRecord.data` is `Uint8Array | Blob`).
 *
 * Restoration replays `moves` from the initial `desc`, so the format
 * stores the move log rather than every state. It holds the position at the
 * cursor too, which opens where the log no longer plays.
 */

import { isPlayed, type Played } from "../contract/played.ts";
import { MOVE_UPGRADES, type MoveUpgrades, upgradeMove } from "./move-upgrades.ts";

export interface SaveEnvelope {
  /** Format version. Bump when the envelope shape changes, and teach
   * {@link decodeSave} to upgrade the old shape — a save a player already has
   * is not ours to invalidate when the fix is a few lines. */
  v: 3;
  puzzleId: string;
  /** Fully-encoded game parameters. */
  params: string;
  /** The description of the board in play — the *public* one, which is also
   * what the shareable game ID names. */
  desc: string;
  /** Present only where the board in play has moved off the desc it started
   * from (`DealHooks.supersededDesc`; Mines, once laid out). The description state
   * 0 is rebuilt from on restore: the public desc names the layout *plus* the
   * first click, so replaying the move log from it would re-apply a click
   * already baked into the board. A Mines save written before the layout rode
   * in the first move holds the layout alone here. Absent ⇒ `desc`
   * reconstructs state 0 faithfully, as it does for every other game. */
  privDesc?: string;
  /** Serialized move log; `moves[i]` turns history[i] into history[i+1]. A
   * restart's entry is `null`, and `restarts` says which entries those are.
   * A move carries no version: see `move-upgrades.ts`. */
  moves: unknown[];
  /** The restarts in the log, absent when there are none. `at` indexes
   * `moves`. `cheated` is the solver record of the play on the far side of the
   * restart from the cursor (`Midend`'s `Restart`), where the envelope's own
   * `cheated` is that of the play the cursor is in; `elapsed` and `hinted` are
   * that play's time and help, as `timerElapsed` and `hinted` are the cursor's.
   * A restart written before a restart reset the clock has neither, and the
   * time and help ran on through it. Listed apart from `moves` because a move
   * is the game's own shape, which no marker inside the list could be told
   * from. */
  restarts?: { at: number; cheated: boolean; elapsed?: number; hinted?: boolean }[];
  /** The entries of `moves` that one Undo takes back with the entry before
   * them (a drag's later marks, the marks a placement brings), absent when
   * there are none. A save written without it undoes each entry alone. */
  joined?: number[];
  /** What was played on `desc` at the cursor. Absent from a save written
   * before saves held it. */
  position?: Played;
  /** What was played on the board the log begins at, where that is not the
   * board as dealt: a board opened at a position, whose moves up to it are
   * gone. */
  from?: Played;
  /** History cursor at save time (for save-then-undo round-trips). */
  pos: number;
  /** Accumulated timer seconds. */
  timerElapsed: number;
  /** Present once the board was helped short of the solver (`Midend.helped`).
   * The key says `hinted` because saves players hold are written with it. */
  hinted?: boolean;
  /** Whether the solver was used on this board (drives "solved-with-help"):
   * the midend's record, since no game's state keeps one, for the play since
   * the last restart before the cursor. `v: 1` saves called it `usedSolve` and
   * are upgraded on read. */
  cheated: boolean;
  /** Serialized `Ui` state that must survive a save but cannot be rebuilt by
   * replaying the move log (upstream `encode_ui`; Mines' death counter).
   * Present only for a game with an `encodeUi` hook. */
  ui?: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function encodeSave(envelope: SaveEnvelope): Uint8Array<ArrayBuffer> {
  const bytes = encoder.encode(JSON.stringify(envelope));
  // Return a Uint8Array over a plain ArrayBuffer (Comlink-transferable).
  const out = new Uint8Array(bytes.length);
  out.set(bytes);
  return out;
}

/**
 * Bring an older envelope up to the current shape, or return it unchanged.
 *
 * `v: 1` spelled `cheated` as `usedSolve`. That is the only difference, the two
 * mean the same thing, and the whole migration is one key — so a save a player
 * already has keeps working rather than being thrown away for a rename.
 *
 * `v: 2` had no restart in its log, since a restart emptied the log. It is a
 * `v: 3` envelope with no `restarts`; the number went up so that a build
 * which would replay a restart's `null` as a move refuses the save instead.
 *
 * Runs *before* validation, so `isSaveEnvelope` only ever describes the current
 * shape and cannot drift into blessing both.
 */
function upgrade(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  let v = value as Record<string, unknown>;
  if (v["v"] === 1) {
    const { usedSolve, ...rest } = v;
    v = { ...rest, v: 2, cheated: usedSolve };
  }
  if (v["v"] === 2) v = { ...v, v: 3 };
  return v;
}

function isRestartList(value: unknown, moves: number): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value)) return false;
  return value.every((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) return false;
    const { at, cheated, elapsed, hinted } = entry as Record<string, unknown>;
    return (
      typeof at === "number" &&
      Number.isInteger(at) &&
      at >= 0 &&
      at < moves &&
      typeof cheated === "boolean" &&
      (elapsed === undefined ||
        (typeof elapsed === "number" && Number.isFinite(elapsed) && elapsed >= 0)) &&
      (hinted === undefined || typeof hinted === "boolean")
    );
  });
}

/** An entry joins the one before it, so the first never does. */
function isJoinedList(value: unknown, moves: number): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value)) return false;
  return value.every(
    (at: unknown) =>
      typeof at === "number" && Number.isInteger(at) && at > 0 && at < moves,
  );
}

function isSaveEnvelope(value: unknown): value is SaveEnvelope {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    v["v"] === 3 &&
    typeof v["puzzleId"] === "string" &&
    typeof v["params"] === "string" &&
    typeof v["desc"] === "string" &&
    // Optional: only a desc-superseding game writes it.
    (v["privDesc"] === undefined || typeof v["privDesc"] === "string") &&
    Array.isArray(v["moves"]) &&
    isRestartList(v["restarts"], v["moves"].length) &&
    isJoinedList(v["joined"], v["moves"].length) &&
    (v["position"] === undefined || isPlayed(v["position"])) &&
    (v["from"] === undefined || isPlayed(v["from"])) &&
    typeof v["pos"] === "number" &&
    typeof v["timerElapsed"] === "number" &&
    (v["hinted"] === undefined || typeof v["hinted"] === "boolean") &&
    typeof v["cheated"] === "boolean" &&
    (v["ui"] === undefined || typeof v["ui"] === "string")
  );
}

export function decodeSave(
  data: Uint8Array,
  upgrades: MoveUpgrades = MOVE_UPGRADES,
): SaveEnvelope {
  const text = decoder.decode(data);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("this file is not a saved game.");
  }
  const upgraded = upgrade(parsed);
  if (!isSaveEnvelope(upgraded)) {
    throw new Error("this version of the app cannot read this saved game.");
  }
  // A restart's `null` is no move and passes through.
  return { ...upgraded, moves: upgraded.moves.map((m) => upgradeMove(m, upgrades)) };
}
