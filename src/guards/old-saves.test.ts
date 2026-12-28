/**
 * A save written by an earlier build opens in this one.
 *
 * `__fixtures__/saves/<id>.json` holds, for each game, a save as the build of
 * the day wrote it and every position its history stood on then, and
 * `<id>.<what>.json` another, for what the first holds none of. This opens each
 * save, walks the history again and compares. `save-round-trip.test.ts` saves
 * and loads within one build, so it follows a change to a move's shape; this
 * does not.
 *
 * **A committed save is never rewritten to make this pass.** A move whose shape
 * changed is upgraded on read (`engine/midend/move-upgrades.ts`). A game with
 * no save has one written by `npm run save-fixtures`, which writes only what is
 * missing.
 *
 * A position is what a player sees and marks: the text copy of the board and
 * the fields of the board that hold what the player did ({@link PLAYER_FIELDS}).
 * A change to how one of those
 * is held is read through {@link positionOf}, not recorded again. The marks
 * only a mode keeps are listed apart ({@link marksOf}), where a save holds any.
 */

import { describe, expect, it } from "vitest";
import { modeField } from "../engine/fill/state.ts";
import { BOARD_STATES } from "../engine/fill/states.ts";
import { takesNotes } from "../engine/input/key-labels.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_RELEASE,
  PENCIL_MODE_BUTTON,
} from "../engine/input/pointer.ts";
import { Midend } from "../engine/midend/midend.ts";
import { encodeSave, type SaveEnvelope } from "../engine/midend/save.ts";
import { randomNew } from "../engine/random/index.ts";
import { type AnyMidend, broadPlay } from "../engine/testing/broad-play.ts";
import { observeMidend } from "../engine/testing/drive-midend.ts";
import { type AnyGame, REGISTERED_GAMES } from "../engine/testing/enrollment.ts";

interface Fixture {
  save: SaveEnvelope;
  /** The position saved at, then each from the end of the history back to
   * its start. */
  positions: string[][];
  /** The mode's own marks at each of those positions, where they differ. */
  marks?: string[];
}

/** Set by `npm run save-fixtures`. Read off `globalThis`, the app's tsconfig
 * having no Node types. */
const WRITING = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env?.["WRITE_SAVES"],
);

const committed = import.meta.glob<Fixture>("./__fixtures__/saves/*.json", {
  import: "default",
  eager: true,
});

/** The fields of a state that hold what the player did to the board: a fill
 * board's arrays of values and marks, a position board's position. */
const PLAYER_FIELDS = [
  "values",
  "pencil",
  "fixed",
  "mark",
  "squares",
  "turned",
  "dividers",
  "joins",
  "chain",
  "order",
  "done",
  "kept",
  "position",
  "count",
] as const;

/** A field a fill mode holds in its own slot of the board, under the name the
 * committed positions call it by. */
const MODE_FIELDS: Readonly<Record<string, string>> = {
  chain: modeField("follow"),
  joins: modeField("sequence"),
  turned: modeField("turning"),
};

/** The modes whose own field no position names: their marks are compared
 * beside the positions, so that one is added without writing those again. */
const APART = BOARD_STATES.map((s) => s.name).filter(
  (name) => !Object.values(MODE_FIELDS).includes(modeField(name)),
);

function marksOf(m: AnyMidend): string {
  const state = m["state"] as Readonly<Record<string, unknown>>;
  return APART.flatMap((name) => {
    const value = state[modeField(name)];
    return value === undefined ? [] : [`${name} ${plain(value)}`];
  }).join("; ");
}

function plain(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    ArrayBuffer.isView(v) || v instanceof Set || v instanceof Map
      ? Array.from(v as Iterable<unknown>)
      : v,
  );
}

/** The layers a position gained after its save was written, which hold nothing
 * on a board as it then was: named in no committed position, and so compared
 * only where they hold something. */
const GAINED: Readonly<Record<string, readonly string[]>> = {
  knots: ["home", "fixed"],
};

/** `value`, a board's field, without the layers it gained that are all 0. */
function asSaved(game: string, value: unknown): unknown {
  const gained = GAINED[game];
  if (gained === undefined || typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).filter(
      ([layer, v]) =>
        !gained.includes(layer) ||
        Array.from(v as ArrayLike<number>).some((x) => x !== 0),
    ),
  );
}

function positionOf(game: string, m: AnyMidend, status: string): string[] {
  const state = m["state"] as Readonly<Record<string, unknown>>;
  const held = PLAYER_FIELDS.flatMap((name) => {
    const value = state[MODE_FIELDS[name] ?? name];
    return value === undefined || value === null
      ? []
      : [`${name} ${plain(asSaved(game, value))}`];
  });
  return [status, ...(m.formatAsText()?.split("\n") ?? []), ...held];
}

/** Open `save` and stand on every position of its history. */
function walk(game: AnyGame, save: SaveEnvelope): Omit<Fixture, "save"> {
  const obs = observeMidend(new Midend(game));
  const m = obs.midend;
  expect(m.loadGame(encodeSave(save)), `${game.id}: the save was refused`).toBeNull();
  const now = () => {
    const change = obs.last("game-state-change");
    if (change === null) throw new Error(`${game.id}: no state was reported`);
    return change;
  };
  const positions: string[][] = [];
  const marks: string[] = [];
  const here = () => {
    positions.push(positionOf(game.id, m, now().status));
    marks.push(marksOf(m));
  };
  here();
  while (now().canRedo) m.redo();
  here();
  while (now().canUndo) {
    m.undo();
    here();
  }
  return new Set(marks).size > 1 ? { positions, marks } : { positions };
}

// --- writing a missing save -------------------------------------------------

/** What a move is made of: its keys and the words that say its kind, at every
 * depth. */
function shapesOf(value: unknown, into: Set<string>): Set<string> {
  if (Array.isArray(value)) for (const item of value) shapesOf(item, into);
  else if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value);
    const kind = entries.filter(([k]) => k === "type" || k === "kind");
    into.add(`${JSON.stringify(kind)}:${entries.map(([k]) => k).sort()}`);
    for (const [, v] of entries) shapesOf(v, into);
  } else if (value === null) into.add("restart");
  return into;
}

/** Moves a save keeps at least, where the play made as many. */
const FEWEST = 10;

/** The log's first moves, as far as the last that is made as none before. */
function keptLength(moves: readonly unknown[]): number {
  const seen = new Set<string>();
  let kept = Math.min(FEWEST, moves.length);
  moves.forEach((move, at) => {
    const before = seen.size;
    if (shapesOf(move, seen).size > before) kept = Math.max(kept, at + 1);
  });
  return kept;
}

/** A save of a dealt board: a move or two, Solve, Start over, then the broad
 * play and some notes, cut to the moves worth keeping, one of them undone. */
function writeFixture(game: AnyGame): Fixture {
  const { id } = game;
  const params = game.defaultParams();
  const desc = game.newDesc(params, randomNew(`old-save-${id}`)).desc;
  const obs = observeMidend(new Midend(game));
  const m = obs.midend;
  m.newGameFromId(`${game.encodeParams(params, true)}:${desc}`);

  // One press shows the cursor, and the next two are made in one place: a move,
  // and what takes it back.
  for (let k = 0; k < 3; k++) m.processInput(0, 0, CURSOR_SELECT);
  const size = game.computeSize(params, game.preferredTileSize);
  for (const at of [0.5, 0.3]) {
    m.processInput(size.w * at, size.h * at, LEFT_BUTTON);
    m.processInput(size.w * at, size.h * at, LEFT_RELEASE);
  }
  m.solve();
  m.restartGame();
  broadPlay(m, game, params, id);
  if (takesNotes(m["state"], m["ui"], game)) {
    m.restartGame();
    m.processInput(0, 0, PENCIL_MODE_BUTTON);
    for (const key of game.input?.requestKeys?.(params) ?? []) {
      for (const step of [CURSOR_RIGHT, CURSOR_RIGHT, CURSOR_DOWN, CURSOR_SELECT])
        m.processInput(0, 0, step);
      m.processInput(0, 0, key.button);
    }
  }

  const full = JSON.parse(new TextDecoder().decode(m.saveGame())) as SaveEnvelope;
  const length = keptLength(full.moves);
  const restarts = full.restarts?.filter((r) => r.at < length);
  const joined = full.joined?.filter((at) => at < length);
  const cut: SaveEnvelope = {
    ...full,
    moves: full.moves.slice(0, length),
    restarts: restarts?.length ? restarts : undefined,
    joined: joined?.length ? joined : undefined,
    pos: length,
  };
  // Written by this build, not edited by hand: opened, undone once, saved.
  expect(m.loadGame(encodeSave(cut)), `${id}: the cut save was refused`).toBeNull();
  m.undo();
  const save = JSON.parse(new TextDecoder().decode(m.saveGame())) as SaveEnvelope;
  return { save, ...walk(game, save) };
}

/** Write a game's first save. `toMatchFileSnapshot` writes a file that is not
 * there, and this is asked only of one that is not. */
if (WRITING) {
  for (const [id, game] of REGISTERED_GAMES) {
    if (committed[`./__fixtures__/saves/${id}.json`]) continue;
    it(`${id}: writes its save`, async () => {
      await expect(
        `${JSON.stringify(writeFixture(game), null, 2)}\n`,
      ).toMatchFileSnapshot(`./__fixtures__/saves/${id}.json`);
    });
  }
}

describe("a save written by an earlier build opens at the position it was saved at", () => {
  const names = new Set([
    ...REGISTERED_GAMES.map(([id]) => id),
    ...Object.keys(committed).map((path) => path.replace(/^.*\/|\.json$/g, "")),
  ]);
  for (const name of names) {
    const id = name.split(".")[0];
    const game = REGISTERED_GAMES.find(([other]) => other === id)?.[1];
    // A save being written by this run is read by the next.
    const fixture = committed[`./__fixtures__/saves/${name}.json`];
    // Not titled `<id>: …`, which a commit narrows to the games it stages
    // (`engine/testing/game-scope.ts`): an engine change stages none, and is
    // what this is for. Every game's case together takes under two seconds.
    it.skipIf(WRITING && !fixture)(`the committed save of ${name}`, () => {
      expect(game, `${name}.json is the save of no game`).toBeDefined();
      expect(
        fixture,
        `${id} has no committed save: run \`npm run save-fixtures\``,
      ).toBeDefined();
      const { save, ...recorded } = fixture;
      // Vacuity: a history whose ends look alike would hide a move that did
      // nothing.
      expect(save.moves.length, `${name}: the save holds no moves`).toBeGreaterThan(1);
      expect(
        new Set(recorded.positions.map((p) => p.join("\n"))).size,
        `${name}: the recorded history shows no change`,
      ).toBeGreaterThan(1);
      expect(walk(game as AnyGame, save), `${name}: the save opens elsewhere`).toEqual(
        recorded,
      );
    });
  }

  it("holds every mark a mode's edit writes", () => {
    const written = new Set(
      Object.values(committed).flatMap(({ save }) =>
        save.moves.flatMap((move) => Object.keys(move ?? {})),
      ),
    );
    const owed = BOARD_STATES.flatMap((s) => s.fields ?? []);
    expect(owed.filter((field) => !written.has(field))).toEqual([]);
  });
});
