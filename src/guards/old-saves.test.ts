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
 * `__fixtures__/positions/<name>.json` is the same game saved with its position,
 * its log one that no build plays, at the cursor and wherever else its history
 * holds a layer (`contract/played.ts`) not seen before: each opens at the
 * position of that history. **None is rewritten either**: a layer that is
 * renamed or held otherwise is read by its old name as well.
 *
 * A position is what a player sees and marks: the text copy of the board and
 * the fields of the board that hold what the player did ({@link PLAYER_FIELDS}).
 * A change to how one of those
 * is held is read through {@link positionOf}, not recorded again. The marks
 * only a mode keeps are listed apart ({@link marksOf}), where a save holds any.
 */

import { describe, expect, it } from "vitest";
import { modeField } from "../engine/fill/state.ts";
import { ALL_PARTS } from "../engine/fill/states.ts";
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
import { expectReadBack } from "../engine/testing/played-state.ts";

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

/** A save whose log no build plays, made at `at` of the positions of a
 * committed save's history. */
interface Left {
  at: number;
  save: SaveEnvelope;
}

/** By the name of the save each was. */
const positions = import.meta.glob<Left[]>("./__fixtures__/positions/*.json", {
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

/** A field a fill mode or extra holds in its own slot of the board, under the
 * name the committed positions call it by. */
const MODE_FIELDS: Readonly<Record<string, string>> = {
  chain: modeField("follow"),
  dividers: modeField("dividers"),
  order: modeField("order"),
  joins: modeField("sequence"),
  squares: modeField("squares"),
  tie: modeField("tie"),
  turned: modeField("turning"),
};

/** The modes whose own field no position names: their marks are compared
 * beside the positions, so that one is added without writing those again. */
const APART = ALL_PARTS.map((s) => s.name).filter(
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

/** The layers a position no longer has, which its committed saves hold. */
const DROPPED: Readonly<Record<string, readonly string[]>> = {
  // The fills a limit was measured against.
  flood: ["moves"],
};

/** The games that count other moves than they did when their save was written,
 * so that a history played again counts itself afresh. */
const RECOUNTED: ReadonlySet<string> = new Set(["sokoban"]);

/** The games whose text copy writes a square otherwise than it did when their
 * save was written, each square's old text with its new. */
const REWRITTEN: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  // The sea was what was shaded.
  nurikabe: { "###": " ~ ", " x ": "###" },
};

const rewritten = (squares: Readonly<Record<string, string>>, line: string): string =>
  line.startsWith("|")
    ? line
        .split("|")
        .map((square) => squares[square] ?? square)
        .join("|")
    : line;

/** The lines of a committed position as this build has it. */
function asNow(game: string, lines: readonly string[]): string[] {
  const dropped = DROPPED[game] ?? [];
  const squares = REWRITTEN[game] ?? {};
  return lines
    .map((line) => rewritten(squares, line))
    .filter((line) => !(RECOUNTED.has(game) && line.startsWith("count ")))
    .map((line) =>
      dropped.length > 0 && line.startsWith("position ")
        ? `position ${JSON.stringify(without(JSON.parse(line.slice(9)), dropped))}`
        : line,
    );
}

const without = (value: object, names: readonly string[]): object =>
  Object.fromEntries(Object.entries(value).filter(([name]) => !names.includes(name)));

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
    if (name === "count" && RECOUNTED.has(game)) return [];
    const value = state[MODE_FIELDS[name] ?? name];
    return value === undefined || value === null
      ? []
      : [`${name} ${plain(asSaved(game, value))}`];
  });
  return [status, ...(m.formatAsText()?.split("\n") ?? []), ...held];
}

/** A position's line without the turn its last move animates, which is gone
 * with the move. */
const still = (line: string): string =>
  line.replace(/"spun":\[[^\]]*\]/, '"spun":null');

/** Open `save` and stand on every position of its history: the one saved at,
 * then each from the end back to the start. */
function standOnEach(
  game: AnyGame,
  save: SaveEnvelope,
  stand: (m: AnyMidend, status: string) => void,
): void {
  const obs = observeMidend(new Midend(game));
  const m = obs.midend;
  expect(m.loadGame(encodeSave(save)), `${game.id}: the save was refused`).toBeNull();
  const now = () => {
    const change = obs.last("game-state-change");
    if (change === null) throw new Error(`${game.id}: no state was reported`);
    return change;
  };
  const here = () => stand(m, now().status);
  here();
  while (now().canRedo) m.redo();
  here();
  while (now().canUndo) {
    m.undo();
    here();
  }
}

function walk(game: AnyGame, save: SaveEnvelope): Omit<Fixture, "save"> {
  const positions: string[][] = [];
  const marks: string[] = [];
  standOnEach(game, save, (m, status) => {
    positions.push(positionOf(game.id, m, status));
    marks.push(marksOf(m));
  });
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
  if (takesNotes(game.atHand(m["state"], m["ui"]))) {
    m.restartGame();
    m.processInput(0, 0, PENCIL_MODE_BUTTON);
    for (const key of game.input.requestKeys?.(params) ?? []) {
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

const namesOf = (files: Readonly<Record<string, unknown>>): string[] =>
  Object.keys(files).map((path) => path.replace(/^.*\/|\.json$/g, ""));

const savedBy = (m: AnyMidend): SaveEnvelope =>
  JSON.parse(new TextDecoder().decode(m.saveGame())) as SaveEnvelope;

/** What the positions of `save`'s history are saved as, without their log. */
function leftAt(game: AnyGame, save: SaveEnvelope): Left[] {
  const seen = new Set<string>();
  const left: Left[] = [];
  let at = 0;
  standOnEach(game, save, (m) => {
    const { restarts: _restarts, joined: _joined, ...rest } = savedBy(m);
    const layers = Object.keys(rest.position ?? {});
    if (at === 0 || layers.some((layer) => !seen.has(layer)))
      left.push({ at, save: { ...rest, moves: ["__no_move__"], pos: 1 } });
    for (const layer of layers) seen.add(layer);
    at++;
  });
  return left;
}

const HELD = Object.entries(committed).map(([path, fixture]) => {
  const [name] = namesOf({ [path]: fixture });
  const id = name.split(".")[0];
  const game = REGISTERED_GAMES.find(([other]) => other === id)?.[1] as AnyGame;
  return {
    name,
    id,
    game,
    fixture,
    left: positions[path.replace("/saves/", "/positions/")],
  };
});

if (WRITING) {
  for (const { name, game, fixture, left } of HELD) {
    if (left) continue;
    it(`${name}: writes its positions`, async () => {
      await expect(
        `${JSON.stringify(leftAt(game, fixture.save), null, 2)}\n`,
      ).toMatchFileSnapshot(`./__fixtures__/positions/${name}.json`);
    });
  }
}

describe("a save whose moves no longer play opens as it was left", () => {
  for (const { name, id, game, fixture, left } of HELD) {
    it.skipIf(WRITING && !left)(`the committed positions of ${name}`, () => {
      expect(left, `${name}: run \`npm run save-fixtures\``).toBeDefined();
      for (const { at, save } of left) {
        const obs = observeMidend(new Midend(game));
        const m = obs.midend;
        expect(m.loadGame(encodeSave(save)), `${name} at ${at}: refused`).toBeNull();
        expect(
          obs.last("undo-lost"),
          `${name} at ${at}: the log played`,
        ).not.toBeNull();
        const change = obs.last("game-state-change");
        expect(change).toMatchObject({ canUndo: false, totalMoves: 0 });
        expect(positionOf(id, m, change?.status ?? "").map(still)).toEqual(
          asNow(id, fixture.positions[at]).map(still),
        );
        if (fixture.marks) expect(marksOf(m)).toBe(fixture.marks[at]);

        // A link says the board and the position alone.
        const linked = new Midend(game);
        const board = `${save.params}:${save.desc}`;
        expect(linked.newGameFromId(board, save.position), name).toBeNull();
        expect(linked.playedOn(), name).toEqual(
          without(save.position ?? {}, DROPPED[id] ?? []),
        );
      }
    });
  }

  // A layer a description names is its own game's to reach; the engine's are
  // the same in every game, so one game's position holds each for all.
  it.skipIf(WRITING)("holds every layer the engine names", () => {
    const asked = new Set<string>();
    const recorder = new Proxy(
      {},
      {
        getOwnPropertyDescriptor(_target, name) {
          asked.add(String(name));
          return undefined;
        },
      },
    );
    for (const { game, fixture } of HELD) {
      const params = game.decodeParams(fixture.save.params);
      const board = game.newState(params, fixture.save.desc) as object;
      if ("position" in board)
        for (const layer of ["#count", "#waits"]) asked.add(layer);
      else game.played.read(board, recorder);
    }
    const held = new Set(
      HELD.flatMap(({ left }) =>
        left.flatMap(({ save }) => Object.keys(save.position ?? {})),
      ),
    );
    // The clues marked done are one layer, whatever a game's kinds are called.
    const engines = (layers: Iterable<string>) =>
      new Set([...layers].map((layer) => layer.replace(/^done .*/, "done")));
    const [owed, had] = [engines(asked), engines(held)];
    expect(owed.size).toBeGreaterThan(20);
    expect([...owed].filter((layer) => !had.has(layer))).toEqual([]);
  });

  it("gives back every state of the histories, whole", () => {
    for (const { game, fixture } of HELD)
      standOnEach(game, fixture.save, (m) => expectReadBack(game, m, m["state"]));
  });

  it.skipIf(WRITING)("holds every layer the histories write", () => {
    const layersOf = (saves: readonly SaveEnvelope[]) =>
      saves.flatMap((save) => Object.keys(save.position ?? {}));
    for (const { name, game, fixture, left } of HELD) {
      const written = new Set<string>();
      standOnEach(game, fixture.save, (m) => {
        for (const layer of layersOf([savedBy(m)])) written.add(layer);
      });
      const held = new Set(layersOf(left.map(({ save }) => save)));
      expect(
        [...written].filter((layer) => !held.has(layer)),
        name,
      ).toEqual([]);
    }
  });
});

describe("a save written by an earlier build opens at the position it was saved at", () => {
  const names = new Set([...REGISTERED_GAMES.map(([id]) => id), ...namesOf(committed)]);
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
      expect(walk(game as AnyGame, save), `${name}: the save opens elsewhere`).toEqual({
        ...recorded,
        positions: recorded.positions.map((lines) => asNow(id, lines)),
      });
    });
  }

  it("holds every mark a mode's edit writes", () => {
    const written = new Set(
      Object.values(committed).flatMap(({ save }) =>
        save.moves.flatMap((move) => Object.keys(move ?? {})),
      ),
    );
    const owed = ALL_PARTS.flatMap((s) => s.fields ?? []);
    expect(owed.filter((field) => !written.has(field))).toEqual([]);
  });
});
