/**
 * **Which engine modules does one game run?** One game's half of
 * `npm run fan-in` (`scripts/fan-in.ts`, which says how to run it and how to
 * read the report). This builds and plays the game under V8's precise
 * coverage; the script watches it, because a deal or a hint is synchronous and
 * one that never ends can only be stopped from outside.
 *
 * **Built and ran are told apart by when.** Every counted module is loaded
 * first, so no module's own top level is counted. Coverage is then taken
 * around the import of this game's module alone, which is what building the
 * game runs, and again after each configuration played.
 *
 * **It can be killed and started again.** The configuration in flight is in
 * the state file, so a run that finds one there on starting records that it
 * took the last run down (`FAN_IN_DIED` says how) and goes on after it.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Session } from "node:inspector/promises";
import path from "node:path";
import { it } from "vitest";
import type { ParamConfigItem } from "../../src/engine/contract/game.ts";
import type {
  ChangeNotification,
  ConfigValues,
} from "../../src/engine/contract/types.ts";
import { paramsError } from "../../src/engine/game-id/params.ts";
import * as pointer from "../../src/engine/input/pointer.ts";
import { Midend } from "../../src/engine/midend/midend.ts";
import { getTsGame } from "../../src/engine/midend/registry.ts";
import { randomNew, randomUpto } from "../../src/engine/random/index.ts";
import { dealsPromptly } from "../../src/engine/testing/dealt.ts";
import { leafPresets } from "../../src/engine/testing/presets.ts";
import { RecordingDrawing } from "../../src/engine/testing/recording-drawing.ts";
import { emptyState, type FanInState } from "../fan-in-report.ts";

const GAME = process.env["FAN_IN_GAME"] ?? null;
const STATE = process.env["FAN_IN_STATE"] ?? null;
const DIED = process.env["FAN_IN_DIED"] ?? "the run died";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SEEDS = 3;
const CUSTOM = 3;
/** A walk still going after this many steps is going round in a circle. */
const HINT_STEPS = 20_000;
const BACKGROUND: [number, number, number] = [0.9, 0.9, 0.9];

// biome-ignore lint/suspicious/noExplicitAny: a deliberately game-agnostic probe.
import type { AnyGame } from "../../src/engine/testing/enrollment.ts";

type AnyMidend = Midend<unknown, unknown, unknown, unknown, unknown>;
type Params = Record<string, unknown>;

/** One board type, with the preference it is played under. */
interface Config {
  label: string;
  params: Params;
  seed: string;
  prefs: ConfigValues;
}

const COUNTED_MODULE = /\/(src\/engine\/(?:fill|position)\/(?:[^?]+))\.ts$/;

class Coverage {
  private readonly session = new Session();

  async start(): Promise<void> {
    this.session.connect();
    await this.session.post("Profiler.enable");
    await this.session.post("Profiler.startPreciseCoverage", {
      callCount: false,
      detailed: false,
    });
    await this.take();
  }

  /** The counted modules with a function that has run since the last take. */
  async take(): Promise<string[]> {
    const { result } = await this.session.post("Profiler.takePreciseCoverage");
    const out: string[] = [];
    for (const script of result) {
      const match = COUNTED_MODULE.exec(script.url);
      if (!match || match[1].endsWith(".test")) continue;
      if (script.functions.some((f) => f.ranges.some((r) => r.count > 0)))
        out.push(`${match[1]}.ts`);
    }
    return out;
  }
}

/** A value of `item` near its low end, or any of a closed set. */
function drawField(
  item: ParamConfigItem<Params>,
  p: Params,
  draw: (n: number) => number,
) {
  if (item.type === "boolean") item.set(p, draw(2) === 1);
  else if (item.type === "choices") item.set(p, draw(item.choices.length));
  else if (item.bounds?.min !== undefined) {
    const max = item.bounds.max ?? item.bounds.min + 6;
    item.set(p, String(item.bounds.min + draw(Math.min(max - item.bounds.min, 6) + 1)));
  }
}

/** Params a Custom dialog could deal: a preset with each field drawn again
 * half the time, kept where the game accepts and promptly deals them. */
function customParams(game: AnyGame, presets: Params[]): Params[] {
  const rng = randomNew(`fan-in-custom-${game.id}`);
  const draw = (n: number): number => randomUpto(rng, n);
  const out = new Map<string, Params>();
  const taken = new Set(presets.map((p) => game.encodeParams(p, true)));
  for (let tries = 0; tries < 400 && out.size < CUSTOM; tries++) {
    const p = { ...presets[draw(presets.length)] };
    for (const item of game.paramConfig as ParamConfigItem<Params>[])
      if (draw(2) === 1) drawField(item, p, draw);
    if (paramsError(game, p, true) !== null) continue;
    const label = game.encodeParams(p, true);
    if (taken.has(label) || out.has(label) || !dealsPromptly(game, p)) continue;
    out.set(label, p);
  }
  return [...out.values()];
}

function configs(game: AnyGame): Config[] {
  const presets = leafPresets(game).map((l) => l.params as Params);
  const out: Config[] = [];
  const add = (params: Params, seeds: number): void => {
    const label = game.encodeParams(params, true);
    for (let s = 0; s < seeds; s++)
      out.push({ label: `${label}#${s}`, params, seed: `fan-in-${s}`, prefs: {} });
  };
  for (const p of presets) add(p, SEEDS);
  for (const p of customParams(game, presets)) add(p, SEEDS);

  const midend = new Midend(game);
  const now = midend.getPreferences();
  const first = game.encodeParams(presets[0], true);
  for (const [id, item] of Object.entries(midend.getPreferencesConfig().items)) {
    let others: (boolean | number)[] = [];
    if (item.type === "boolean") others = [!now[id]];
    else if (item.type === "choices")
      others = item.choicenames.map((_, i) => i).filter((i) => i !== now[id]);
    for (const value of others)
      out.push({
        label: `${first}#0 with ${id}=${value}`,
        params: presets[0],
        seed: "fan-in-0",
        prefs: { [id]: value },
      });
  }
  return out;
}

/** One board, driven through everything a player can ask of it. */
class Drive {
  private status = "ongoing";
  private readonly midend: AnyMidend;
  private size = { w: 0, h: 0 };

  constructor(
    private readonly game: AnyGame,
    private readonly config: Config,
    private readonly state: FanInState,
    private readonly say: (step: string) => void,
  ) {
    this.midend = new Midend(game) as AnyMidend;
    this.midend.setCallbacks(
      (n: ChangeNotification) => {
        if (n.type === "game-state-change") this.status = n.status;
      },
      () => {},
      () => {},
    );
  }

  private step(name: string, body: () => void): boolean {
    this.say(name);
    try {
      body();
      return true;
    } catch (e) {
      const message = e instanceof Error ? (e.stack ?? e.message) : String(e);
      this.state.errors.push({
        config: this.config.label,
        step: name,
        message: message.split("\n").slice(0, 6).join("\n"),
      });
      return false;
    }
  }

  private frame(): void {
    this.midend.redraw(new RecordingDrawing(this.game.colors(BACKGROUND)));
  }

  /** A frame part-way through whatever animates, then one at rest. */
  private settle(): void {
    this.frame();
    this.midend.timer(0.05);
    this.frame();
    this.midend.timer(10);
    this.frame();
  }

  private stroke(
    buttons: readonly [number, number, number],
    from: [number, number],
    to: [number, number],
  ): void {
    this.midend.processInput(from[0], from[1], buttons[0]);
    this.frame();
    if (from[0] !== to[0] || from[1] !== to[1]) {
      this.midend.processInput(to[0], to[1], buttons[1]);
      this.frame();
    }
    this.midend.processInput(to[0], to[1], buttons[2]);
    this.settle();
  }

  private pointers(): void {
    const left = [
      pointer.LEFT_BUTTON,
      pointer.LEFT_DRAG,
      pointer.LEFT_RELEASE,
    ] as const;
    const right = [
      pointer.RIGHT_BUTTON,
      pointer.RIGHT_DRAG,
      pointer.RIGHT_RELEASE,
    ] as const;
    const n = 7;
    const at = (i: number, span: number): number => Math.round(((i + 0.5) * span) / n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const from: [number, number] = [at(x, this.size.w), at(y, this.size.h)];
        const along: [number, number] =
          (x + y) % 2 === 0
            ? [at(x + 1, this.size.w), from[1]]
            : [from[0], at(y + 1, this.size.h)];
        this.stroke(left, from, from);
        this.stroke(right, from, from);
        this.stroke(left, from, along);
        this.stroke(right, from, along);
        this.midend.processHover({ x: from[0], y: from[1] });
      }
  }

  private keys(): void {
    const arrows = [
      pointer.CURSOR_UP,
      pointer.CURSOR_UP + 1,
      pointer.CURSOR_UP + 2,
      pointer.CURSOR_UP + 3,
    ];
    const offered = this.midend.requestKeys().map((k) => k.button);
    const typed = [..."0123456789aehmnx"].map((c) => c.charCodeAt(0));
    const acting = [
      ...new Set([
        pointer.CURSOR_SELECT,
        pointer.CURSOR_SELECT2,
        8,
        ...offered,
        ...typed,
      ]),
    ];
    for (const [i, key] of acting.entries()) {
      for (const k of [arrows[i % 4], key, arrows[(i + 1) % 4], key]) {
        this.midend.processInput(0, 0, k);
        this.settle();
      }
    }
    this.midend.processInput(0, 0, 27);
    this.frame();
  }

  private history(): void {
    for (let i = 0; i < 5; i++) {
      this.midend.undo();
      this.settle();
    }
    for (let i = 0; i < 5; i++) {
      this.midend.redo();
      this.settle();
    }
    this.midend.check();
    this.midend.findMistakes();
    this.frame();
    this.midend.formatAsText();
    const saved = this.midend.saveGame();
    const refused = this.midend.loadGame(saved);
    if (refused !== null) throw new Error(`its own save was refused: ${refused}`);
    this.size = this.midend.size({ w: 600, h: 600 });
    this.settle();
  }

  private asides(): void {
    const reference = this.midend.getReference();
    if (reference !== null) {
      this.midend.selectReference(null);
      this.frame();
    }
    for (const [i, words] of this.midend.callouts().entries()) {
      if (words === null) continue;
      this.midend.showCallout(i);
      this.frame();
      this.midend.showCallout(null);
    }
    this.midend.describeParams(this.midend.getParams());
  }

  private hints(): void {
    for (let i = 0; this.status === "ongoing"; i++) {
      if (i === HINT_STEPS) throw new Error(`no end after ${HINT_STEPS} hint steps`);
      if (i % 25 === 0) this.say(`hint step ${i}`);
      if (this.midend.hint() !== null) return;
      this.midend.hintLooking();
      this.midend.explainHint();
      this.frame();
      if (this.midend.executeHint() !== null) return;
      this.settle();
    }
    if (this.status === "solved") this.state.solvedByHint++;
  }

  run(): void {
    const { game, config } = this;
    const dealt = this.step("deal", () => {
      this.midend.setPreferences({ ...this.midend.getPreferences(), ...config.prefs });
      const refused = this.midend.newGameFromId(
        `${game.encodeParams(config.params, true)}#${config.seed}`,
      );
      if (refused !== null) throw new Error(refused);
      this.size = this.midend.size({ w: 600, h: 600 });
      this.settle();
    });
    if (!dealt) return;
    this.state.boards++;
    const restart = (): void => {
      this.midend.restartGame();
      this.status = "ongoing";
      this.settle();
    };
    this.step("asides", () => this.asides());
    this.step("hints", () => this.hints());
    this.step("history", () => this.history());
    this.step("restart", restart);
    this.step("pointer", () => this.pointers());
    this.step("keys", () => this.keys());
    this.step("history after input", () => this.history());
    this.step("hint after input", () => {
      this.midend.hint();
      this.frame();
    });
    this.step("solve", () => {
      restart();
      this.midend.solve();
      this.settle();
    });
  }
}

function gameModule(id: string): string {
  const own = path.join(ROOT, `src/games/${id}/index.ts`);
  return existsSync(own)
    ? own
    : path.join(ROOT, `src/generated/games/${id}/${id}.game.ts`);
}

async function measure(id: string, statePath: string): Promise<void> {
  const state: FanInState = existsSync(statePath)
    ? (JSON.parse(readFileSync(statePath, "utf8")) as FanInState)
    : emptyState();
  const save = (): void => writeFileSync(statePath, JSON.stringify(state));
  if (state.inFlight !== null) {
    state.errors.push({ ...state.inFlight, message: DIED });
    state.finished.push(state.inFlight.config);
    state.inFlight = null;
  }
  state.inFlight = { config: "(build)", step: "load" };
  save();

  // Every counted module, loaded before coverage starts counting.
  const modules = import.meta.glob(
    [
      "../../src/engine/fill/**/*.ts",
      "../../src/engine/position/**/*.ts",
      "!**/*.test.ts",
    ],
    { eager: true },
  );
  if (Object.keys(modules).length === 0)
    throw new Error("no counted module was loaded");
  const coverage = new Coverage();
  await coverage.start();
  await import(/* @vite-ignore */ gameModule(id));
  state.built = await coverage.take();
  const game = getTsGame(id) as AnyGame | null;
  if (game === null) throw new Error(`${gameModule(id)} registered no game ${id}`);

  state.inFlight = { config: "(configurations)", step: "list" };
  save();
  const all = configs(game);
  const ran = new Set(state.ran);
  for (const config of all) {
    if (state.finished.includes(config.label)) continue;
    const say = (step: string): void => {
      state.inFlight = { config: config.label, step };
      save();
    };
    new Drive(game, config, state, say).run();
    for (const m of await coverage.take()) ran.add(m);
    state.ran = [...ran].sort();
    state.finished.push(config.label);
  }
  state.inFlight = null;
  state.done = true;
  save();
}

it("measures which engine modules one game runs", async () => {
  // Collected with the other advisory checks, and only the script runs it.
  if (GAME === null || STATE === null) return;
  await measure(GAME, STATE);
});
