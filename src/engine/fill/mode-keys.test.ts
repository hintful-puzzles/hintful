/**
 * Every key a mode takes (`MODE_TAKES`) is one the mode reads: a board that
 * states it is played with the key and without, and something the player sees
 * differs. The compiler refuses every other key, so a key left in a mode's list
 * that the mode ignores is the one way a description can still say what does
 * nothing.
 */

import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import type { PresetMenuEntry } from "../contract/types.ts";
import { Midend } from "../midend/midend.ts";
import { randomNew } from "../random/index.ts";
import { GESTURE_KINDS, randomGesture } from "../testing/input-probe.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { type BornModule, fillGame } from "./game.ts";
import { EVERY, MODE_TAKES, type ModeName } from "./mode-keys.ts";
import { modeOf } from "./modes.ts";

const modules = import.meta.glob<Readonly<Record<string, unknown>>>(
  [
    "../../generated/engine/testing/fixtures/*/*.compiled.ts",
    "../../generated/games/*/*.compiled.ts",
  ],
  { eager: true },
);
const texts = import.meta.glob<string>(
  ["../testing/fixtures/*/*.description.yaml", "../../games/*/*.description.yaml"],
  { query: "?raw", import: "default", eager: true },
);

interface Board {
  readonly id: string;
  readonly module: BornModule;
  readonly mode: ModeName;
  /** Whether its description's `play:`, or its module's, has `key`. */
  states(key: string): boolean;
}

/** Every fill board, the fixtures' first: theirs are the smaller. */
const BOARDS: readonly Board[] = Object.entries(modules)
  .sort(([a], [b]) => Number(a.includes("/games/")) - Number(b.includes("/games/")))
  .flatMap(([path, compiled]) => {
    const module = compiled as unknown as BornModule;
    if (!("answerSort" in compiled) || !("menu" in compiled)) return [];
    const id = path.split("/").at(-2) as string;
    const text = Object.entries(texts).find(([p]) =>
      p.endsWith(`/${id}/${id}.description.yaml`),
    )?.[1];
    const { play } = parse(text ?? "", { version: "1.2", schema: "core" });
    return [
      {
        id,
        module,
        mode: modeOf(module).name,
        states: (key: string) => key in play || without(module, key) !== null,
      },
    ];
  });

const MODES = Object.keys(MODE_TAKES) as ModeName[];
const ownOf = (mode: ModeName): readonly string[] =>
  MODE_TAKES[mode].filter((k) => !(EVERY as readonly string[]).includes(k));

/** The modes drawn on the grid by one renderer, and those of them played as a
 * board of buttons: a key read on one is read on the others that take it. */
const ALIKE: readonly (readonly ModeName[])[] = [
  ["buttons", "numbers", "trace", "shaping", "pieces"],
];

/** `module` without the key `key` of its `play`, or of the part of it the
 * compiler puts the key in; `null` where the module holds it nowhere. */
function without(module: BornModule, key: string): BornModule | null {
  const play = module.play as unknown as Readonly<Record<string, unknown>>;
  if (key in play) {
    const { [key]: _, ...rest } = play;
    return { ...module, play: rest } as BornModule;
  }
  for (const part of ["tiling", "trace", "links"]) {
    const of = play[part] as Readonly<Record<string, unknown>> | undefined;
    if (of === undefined || !(key in of)) continue;
    const { [key]: _, ...rest } = of;
    return { ...module, play: { ...play, [part]: rest } } as BornModule;
  }
  return null;
}

const GESTURES = 36;
const STEPS = 120;

/** What a player sees of the board `id`: its frames, status line, keys,
 * reference aid and text as one run of blind gestures is played on it, with every
 * preference as it comes or, `flipped`, the other way. A look at a time, since
 * a key that tells does so in the first few, and the rest need no playing. */
function* seen(
  module: BornModule,
  name: string,
  id: string,
  flipped: boolean,
): Generator<string> {
  const m = new Midend(fillGame(name, module));
  let status = "";
  m.setCallbacks(
    (n) => {
      if (n.type === "status-bar-change") status = JSON.stringify(n);
    },
    () => {},
  );
  const refused = m.newGameFromId(id);
  if (refused !== null) throw new Error(refused);
  if (flipped)
    m.setPreferences(
      Object.fromEntries(
        Object.entries(m.getPreferences()).map(([k, v]) => [
          k,
          typeof v === "boolean" ? !v : typeof v === "number" ? Number(v === 0) : v,
        ]),
      ),
    );
  const size = m.preferredSize();
  m.size(size);
  const look = (): string => {
    const dr = new RecordingDrawing(m.getColorPalette());
    m.forceRedraw(dr);
    return JSON.stringify([
      dr.ops,
      status,
      m.requestKeys(),
      m.getReference(),
      m.formatAsText(),
    ]);
  };
  yield look();
  // The hint, to the board's end: its words, and that the board is solved.
  for (let step = 0; step < STEPS && m.hint() === null; step++) {
    yield look();
    if (m.executeHint() !== null) break;
    m.timer(5);
  }
  yield look();
  m.newGameFromId(id);
  const rs = randomNew("mode-keys");
  for (let i = 0; i < GESTURES; i++) {
    randomGesture(m as never, size, rs, GESTURE_KINDS[i % GESTURE_KINDS.length]);
    m.timer(5);
    yield look();
  }
  m.findMistakes();
  yield look();
}

/** How many boards a ruleset is dealt at most: a key that orders a hint's steps
 * tells on few (Tents' `askBefore`, one in nine). */
const DEALS = 24;

/** The game IDs of the `n`th boards of `b`, one a ruleset its menu offers, as a
 * key may be read under a variation alone; none where its deal, a sampler's test
 * alone, makes none. */
const dealt = new Map<string, string | null>();
function* idsOf({ id, module }: Board, n: number): Generator<string> {
  const game = fillGame(id, module);
  const flat = (e: readonly PresetMenuEntry[]): string[] =>
    e.flatMap((x) =>
      "submenu" in x && x.submenu ? flat(x.submenu) : [x.params ?? ""],
    );
  const presets = flat(new Midend(game).getPresets()).filter((p) => p !== "");
  const rulesets = new Map<string, string>();
  for (const p of presets) {
    // A ruleset is the params but for their numbers.
    const ruleset = p.replace(/\d+/g, "");
    if (!rulesets.has(ruleset)) rulesets.set(ruleset, p);
  }
  for (const p of rulesets.values()) {
    const at = `${id} ${p} ${n}`;
    if (!dealt.has(at)) dealt.set(at, dealOf(game, p, n));
    const made = dealt.get(at) ?? null;
    if (made !== null) yield made;
  }
}

function dealOf(
  game: ReturnType<typeof fillGame>,
  preset: string,
  n: number,
): string | null {
  try {
    const p = game.decodeParams(preset);
    return `${game.encodeParams(p, true)}:${game.newDesc(p, randomNew(`mode-keys${n || ""}`)).desc}`;
  } catch {
    return null;
  }
}

/** Whether one of `boards` is played otherwise without `key`, or not at all. A
 * deal of each is asked before another of any, as one of them may never show a
 * key that the next shows at once. */
function reads(boards: readonly Board[], key: string): boolean {
  for (let n = 0; n < DEALS; n++)
    if (boards.some((b) => readsAt(b, key, n))) return true;
  return false;
}

function readsAt(b: Board, key: string, n: number): boolean {
  const at = `${b.id} ${key} ${n}`;
  const known = read.get(at) ?? differs(b, key, n);
  read.set(at, known);
  return known;
}

/** What {@link readsAt} found, as modes alike ask it of the same boards. */
const read = new Map<string, boolean>();

function differs(b: Board, key: string, n: number): boolean {
  const bare = without(b.module, key);
  if (bare === null) return false;
  for (const id of idsOf(b, n))
    for (const flipped of [false, true]) {
      const whole = seen(b.module, b.id, id, flipped);
      const others = seen(bare, b.id, id, flipped);
      for (;;) {
        const was = whole.next();
        let now: typeof was;
        try {
          now = others.next();
        } catch {
          return true;
        }
        if (was.done === true && now.done === true) break;
        if (was.value !== now.value) return true;
      }
    }
  return false;
}

/** The keys the compiler turns to functions or data of its own, so that no
 * module's `play` holds them. Their compiling is their reading. */
const COMPILED = new Set(
  MODES.flatMap(ownOf).filter((k) =>
    BOARDS.every((b) => without(b.module, k) === null),
  ),
);

describe("the keys each mode takes", () => {
  it("has a board of every mode, and few keys compiled away", () => {
    expect(new Set(BOARDS.map((b) => b.mode))).toEqual(new Set(MODES));
    expect([...COMPILED].sort()).toEqual(["labels", "shape"]);
  });

  it.each(MODES)("%s reads each of its own", { timeout: 60_000 }, (mode) => {
    const alike = ALIKE.find((g) => g.includes(mode)) ?? [mode];
    const unread = ownOf(mode).filter((key) => {
      const stating = BOARDS.filter((b) => b.states(key));
      const own = stating.filter((b) => b.mode === mode);
      // A key none of the mode's boards states is held by a mode alike.
      const by = own.length > 0 ? own : stating.filter((b) => alike.includes(b.mode));
      return COMPILED.has(key) ? by.length === 0 : !reads(by, key);
    });
    expect(unread).toEqual([]);
  });
});
