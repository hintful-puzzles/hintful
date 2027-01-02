/**
 * **A board that speaks each wording of a game's hint.** The scan behind
 * `npm run hint-read` (`scripts/hint-read.ts`, which says how to run it and
 * what it writes); the pins of `hint-scan` hold one position a rung, and a
 * rung states several wordings.
 *
 * **Which wording a step spoke is read off its sentence.** Every clause of the
 * game's compiled tables is given a tag for the length of the scan, a
 * character of the private use area at its end, and a sentence built from a
 * clause carries it. So a wording is told by what was said, through whatever
 * composed it, and nothing in the engine reports it. The tags come off before
 * a step is drawn, and the sentence written down is the one the midend shows.
 *
 * **What is walked**: the game's pins and hand-written positions, then boards
 * of its cases' params and its menu's, under each reading of its notes. Each
 * board is played three times: by the hint's first step, by a step of the plan
 * taken at random, and by a player who makes right moves of their own, marks of
 * every kind among them, and asks for hints between. Only the last meets a hint
 * that says what the player has already marked. It ends when
 * every wording has a position and a quarter of `HINT_READ_MS` is spent, when
 * half of it has met no new one, or when all of it is spent.
 *
 * **Each wording is drawn at its simplest, at its busiest, and after moves of
 * the player's own**: the board met with the fewest moves made, the one with the
 * most marks, and the one the player had done the most on. A sentence that
 * is followed over two arrows may be lost over four, and the first board to
 * speak a wording is nearly always a simple one.
 *
 * A step counts where the player meets it on asking: in the journey the plan
 * opens with. One met only further along the plan is kept until a better is.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { it } from "vitest";
import type { HintStep } from "../../src/engine/contract/game.ts";
import type { ConfigValues } from "../../src/engine/contract/types.ts";
import { referenceDefects } from "../../src/engine/hint/hint-reference.ts";
import {
  type RandomState,
  randomNew,
  randomUpto,
} from "../../src/engine/random/index.ts";
import { BORN_GAMES, type BornGame } from "../../src/engine/testing/born-games.ts";
import { dealsPromptly, dealt } from "../../src/engine/testing/dealt.ts";
import { parseGameCases } from "../../src/engine/testing/game-cases.ts";
import { gatePresets } from "../../src/engine/testing/hint-games.ts";
import { renderPinnedHint } from "../../src/engine/testing/render-scenario.ts";
import { rightMovesAfter } from "../../src/engine/testing/right-play.ts";
import { toSvg } from "../../src/engine/testing/svg-drawing.ts";
import * as latin from "../../src/generated/engine/solve/latin.compiled.ts";
import type { ReadReport, ReadWording } from "../hint-read-report.ts";

const env = (name: string): string | null => process.env[name] ?? null;
const GAME = env("HINT_READ_GAME");
const OUT = env("HINT_READ_OUT");
const BUDGET_MS = Number(env("HINT_READ_MS") ?? 240_000);
/** The longest one line of play may take, so a slow board leaves time for the
 * others. */
const LINE_MS = BUDGET_MS / 12;
const MAX_STEPS = 400;
/** In a line with moves of the player's own, how many steps of the hint go
 * between two runs of them, and the blind gestures of a run, most of which make
 * nothing or something wrong, which is undone. */
const OWN_EVERY = 4;
const OWN_GESTURES = 30;
const READINGS = ["implicit", "populate"] as const;

type Step = HintStep<unknown>;

/** The parts of a clause table's entry; `again` and `later` are what a
 * journey's later leg says, which is read as a wording of its own. */
const PARTS = new Set([
  ...["aim", "answers", "look", "follows", "move", "effect", "again", "later"],
]);
const LEG_PARTS = new Set(["again", "later"]);

interface Tagged {
  readonly name: string;
  /** The clauses as the description states them, for the key. */
  readonly stated: string;
  /** Whether it is the engine's, which a game may never speak. */
  readonly shared: boolean;
}

/** The clause objects under `node`, each named by its path. */
function clausesUnder(node: unknown, at: string): [string, Record<string, string>][] {
  if (typeof node !== "object" || node === null) return [];
  const entries = Object.entries(node);
  if (
    entries.length > 0 &&
    entries.every(([k, v]) => PARTS.has(k) && typeof v === "string")
  )
    return [[at, node as Record<string, string>]];
  return entries.flatMap(([k, v]) =>
    clausesUnder(v, k === "step" || k === "clauses" ? at : `${at}.${k}`),
  );
}

const FIRST_TAG = 0xe000;
const TAGS = /[\ue000-\uf8ff]/g;

/** Tags every clause of `born`, and returns what each tag is and how to take
 * them off. */
function tagClauses(born: BornGame): { tagged: Tagged[]; untag: () => void } {
  const tagged: Tagged[] = [];
  const undo: (() => void)[] = [];
  const add = (tables: unknown, prefix: string, shared: boolean): void => {
    for (const [name, clauses] of clausesUnder(tables, prefix))
      for (const leg of [false, true]) {
        const parts = Object.entries(clauses).filter(([k]) => LEG_PARTS.has(k) === leg);
        if (parts.length === 0) continue;
        const tag = String.fromCharCode(FIRST_TAG + tagged.length);
        tagged.push({
          name: `${name.replace(/^\./, "")}${leg ? " (later leg)" : ""}`,
          stated: parts.map(([k, v]) => `${k}: ${v}`).join("\n"),
          shared,
        });
        for (const [k, v] of parts) {
          clauses[k] = `${v}${tag}`;
          undo.push(() => {
            clauses[k] = v;
          });
        }
      }
  };
  for (const table of ["STATED", "STEPS", "probed"])
    add(born.compiled[table], "", false);
  add(latin.STATED, "latin", true);
  add(latin.STEPS, "latin", true);
  return {
    tagged,
    untag: () => {
      for (const f of undo) f();
    },
  };
}

interface Found {
  readonly id: string;
  readonly moves: readonly unknown[];
  readonly index: number;
  readonly reading: number | null;
  /** Whether the step is in the journey the plan opens with. */
  readonly opening: boolean;
  /** How many marks its words name. */
  readonly marks: number;
  /** How many moves before it were the player's own. */
  readonly own: number;
}

/** How many marks a step's words name, each once. */
const marksOf = (step: Step): number =>
  new Set(
    (step.words?.refs ?? []).flatMap((r) =>
      r.elements.map((e) => `${r.role} ${r.kind.name} ${r.kind.key(e)}`),
    ),
  ).size;

/** How many positions a wording keeps, for one the midend does not show as
 * the scan met it. */
const KEPT = 4;

class Scan {
  readonly found = new Map<string, Found[]>();
  /** The opening position of each wording with the most marks. */
  readonly busiest = new Map<string, Found>();
  /** The opening position of each with the most of the player's own moves. */
  readonly afterOwn = new Map<string, Found>();
  /** What is wrong with a sentence's references, and a board that shows it. */
  readonly defects = new Map<string, string>();
  private readonly started = Date.now();
  readonly ends = this.started + BUDGET_MS;
  positions = 0;
  boards = 0;
  /** When a wording was last met for the first time. */
  private news = Date.now();

  constructor(
    private readonly born: BornGame,
    private readonly tagged: readonly Tagged[],
  ) {}

  /** Whether every wording the game states has an opening position. */
  get done(): boolean {
    return this.tagged.every(
      (t) => t.shared || (this.found.get(t.name)?.some((f) => f.opening) ?? false),
    );
  }

  get over(): boolean {
    const now = Date.now();
    return (
      (this.done && now - this.started > BUDGET_MS / 4) ||
      now > this.ends ||
      now - this.news > BUDGET_MS / 2
    );
  }

  private keep(name: string, at: Found): void {
    const was = this.found.get(name) ?? [];
    if (was.length === 0) this.news = Date.now();
    // Openings first, then the fewest moves played.
    const next = [...was, at].sort(
      (a, b) =>
        Number(b.opening) - Number(a.opening) || a.moves.length - b.moves.length,
    );
    this.found.set(name, next.slice(0, KEPT));
    if (at.opening && at.marks > (this.busiest.get(name)?.marks ?? 0))
      this.busiest.set(name, at);
    if (at.opening && at.own > (this.afterOwn.get(name)?.own ?? 0))
      this.afterOwn.set(name, at);
  }

  private tally(
    steps: readonly Step[],
    at: Omit<Found, "index" | "opening" | "marks">,
  ): void {
    this.positions++;
    let opening = true;
    for (const [index, step] of steps.entries()) {
      if (index > 0 && step.continuesPrevious !== true) opening = false;
      if (step.explanation === "") continue;
      if (step.words !== undefined)
        for (const d of referenceDefects(step.words, this.born.game.hint.marks))
          this.defects.set(`${step.rung}: ${d.replace(TAGS, "")}`, at.id);
      const tags = [...new Set(step.explanation.match(TAGS) ?? [])];
      const names = tags.map((t) => this.tagged[t.charCodeAt(0) - FIRST_TAG].name);
      // The engine's own sentences (the candidate walk's setup) state no
      // clause: they are told by rung.
      if (names.length === 0) names.push(`engine's words: ${step.rung}`);
      for (const name of names)
        this.keep(name, { ...at, index, opening, marks: marksOf(step) });
    }
  }

  private uiFor(state: unknown, reading: number | null): unknown {
    const ui = this.born.game.newUi(state);
    return reading === null
      ? ui
      : { ...(ui as object), candidateReading: READINGS[reading] };
  }

  /** The readings of its notes the game offers, or its one way. */
  readings(state: unknown): (number | null)[] {
    const ui = this.born.game.newUi(state) as { candidateReading?: unknown };
    return typeof ui.candidateReading === "string" ? [0, 1] : [null];
  }

  /** Plays a board on from `moves`, by the plan's first step, or with `rng` by
   * any step that opens a journey, and where `own`, with right moves of the
   * player's between the steps. */
  line(
    id: string,
    moves: readonly unknown[],
    reading: number | null,
    rng: RandomState | null,
    own = false,
  ): void {
    const { game } = this.born;
    const colon = id.indexOf(":");
    let state = game.newState(
      game.decodeParams(id.slice(0, colon)),
      id.slice(colon + 1),
    );
    for (const m of moves) state = game.executeMove(state, m);
    const played = [...moves];
    const until = Math.min(this.ends, Date.now() + LINE_MS);
    const ui = this.uiFor(state, reading);
    let made = 0;
    for (let n = 0; n < MAX_STEPS && Date.now() < until; n++) {
      if (own && rng !== null && n % OWN_EVERY === 0) {
        const more = rightMovesAfter(game, id, played, rng, OWN_GESTURES).slice(
          played.length,
        );
        for (const m of more) state = game.executeMove(state, m);
        played.push(...more);
        made += more.length;
      }
      if (game.status(state) !== "ongoing") return;
      const plan = game.hint.plan(state, undefined, ui);
      if (!plan.ok || plan.steps.length === 0) return;
      this.tally(plan.steps, { id, moves: [...played], reading, own: made });
      const heads = plan.steps.filter((s, i) => i > 0 && s.continuesPrevious !== true);
      let next = plan.steps[0].move;
      if (rng !== null && heads.length > 0) {
        const pick = heads[randomUpto(rng, heads.length)].move;
        // A later step may rest on the ones before it.
        try {
          game.executeMove(state, pick);
          next = pick;
        } catch {}
      }
      state = game.executeMove(state, next);
      played.push(next);
    }
  }
}

function log(line: string): void {
  process.stderr.write(`${line}\n`);
}

function scanGame(born: BornGame, scan: Scan): void {
  const { game } = born;
  const cases =
    born.cases === null ? null : parseGameCases(born.cases.text, born.cases.path);
  const report = (what: string): void =>
    log(
      `${born.id}: ${what}: ${scan.found.size} wordings met, ${scan.positions} positions, ${Math.round((scan.ends - Date.now()) / 1000)} s left`,
    );
  const from = (
    id: string,
    moves: readonly unknown[],
    rng: RandomState | null,
    own = false,
  ): void => {
    const colon = id.indexOf(":");
    const start = game.newState(
      game.decodeParams(id.slice(0, colon)),
      id.slice(colon + 1),
    );
    for (const reading of scan.readings(start)) scan.line(id, moves, reading, rng, own);
  };
  for (const pin of Object.values(cases?.hint?.pins ?? {})) {
    if (scan.over) return;
    if (typeof pin === "string") from(pin, [], null);
    else from(pin.id, pin.moves, null);
  }
  for (const p of cases?.positions ?? []) {
    if (scan.over) return;
    // A position may be one the game refuses, or be over.
    try {
      from(p.id, p.moves, null);
    } catch {}
  }
  report("its pins and positions");
  const params = [
    ...(cases?.hint?.params ?? []).map((p) =>
      game.decodeParams(game.encodeParams(p, true)),
    ),
    ...gatePresets(game).map((p) => p.params),
  ].filter((p) => dealsPromptly(game, p));
  for (let n = 0; !scan.over; n++)
    for (const p of params) {
      if (scan.over) return;
      const id = `${game.encodeParams(p, true)}:${dealt(game, p, n).desc}`;
      scan.boards++;
      from(id, [], null);
      from(id, [], randomNew(`hint-read-${n}`));
      from(id, [], randomNew(`hint-read-own-${n}`), true);
      report(`board ${scan.boards}, ${game.encodeParams(p, true)}`);
    }
}

/** The preferences a position is shown under. */
const preferencesOf = (at: Found): ConfigValues =>
  at.reading === null ? {} : { "hint-notes": at.reading };

/** Draws the first of a wording's positions that the midend shows as the scan
 * met it, and says what stood in the way of the others. */
async function drawn(
  born: BornGame,
  wording: { name: string; stated: string },
  positions: readonly Found[],
  file: string,
): Promise<ReadWording> {
  const { game } = born;
  const failed: string[] = [];
  for (const at of positions) {
    const colon = at.id.indexOf(":");
    let state = game.newState(
      game.decodeParams(at.id.slice(0, colon)),
      at.id.slice(colon + 1),
    );
    for (const m of at.moves) state = game.executeMove(state, m);
    const ui = {
      ...(game.newUi(state) as object),
      ...(at.reading === null ? {} : { candidateReading: READINGS[at.reading] }),
    };
    const plan = game.hint.plan(state, undefined, ui);
    if (!plan.ok) {
      failed.push("the plan is refused without the tags");
      continue;
    }
    const step = plan.steps[at.index];
    try {
      const { recording, size } = renderPinnedHint(
        game,
        { id: at.id, moves: at.moves, step, index: at.index },
        { settle: true, preferences: preferencesOf(at) },
      );
      const svg = toSvg(recording.ops, size);
      const scale = Math.max(1, 900 / Math.max(size.w, size.h));
      await sharp(Buffer.from(svg), { density: 72 * scale })
        .flatten({ background: "#d3d3d3" })
        .png()
        .toFile(file);
    } catch (e) {
      failed.push(e instanceof Error ? e.message : String(e));
      continue;
    }
    // The legs the player has read before a later one.
    let first = at.index;
    while (first > 0 && plan.steps[first].continuesPrevious === true) first--;
    return {
      ...wording,
      said: step.explanation,
      before: plan.steps.slice(first, at.index).map((s) => s.explanation),
      rung: step.rung,
      at: { id: at.id, moves: at.moves, step: at.index },
      failed,
    };
  }
  return { ...wording, said: null, before: [], rung: null, at: null, failed };
}

it.runIf(GAME !== null && OUT !== null)("finds a board for each wording", async () => {
  const born = BORN_GAMES.find((b) => b.id === GAME);
  if (born === undefined) throw new Error(`${GAME} is no game with a description`);
  const out = OUT as string;
  mkdirSync(path.join(out, "reader"), { recursive: true });
  const { tagged, untag } = tagClauses(born);
  const scan = new Scan(born, tagged);
  try {
    scanGame(born, scan);
  } finally {
    untag();
  }
  const statedAs = new Map(tagged.map((t) => [t.name, t.stated]));
  // In the order the description states them, then the engine's.
  const names = [
    ...tagged.filter((t) => !t.shared || scan.found.has(t.name)).map((t) => t.name),
    ...[...scan.found.keys()].filter((n) => !statedAs.has(n)),
  ];
  const wordings: ReadWording[] = [];
  let shown = 0;
  for (const name of names) {
    const file = path.join(out, "reader", `${shown + 1}.png`);
    const stated = statedAs.get(name) ?? "";
    const positions = scan.found.get(name) ?? [];
    const w = await drawn(born, { name, stated }, positions, file);
    if (w.said !== null) shown++;
    wordings.push(w);
    if (w.at === null) continue;
    const simple = positions.find((f) => f.id === w.at?.id && f.index === w.at.step);
    const busiest = scan.busiest.get(name);
    const afterOwn = scan.afterOwn.get(name);
    const others: [string, Found][] = [];
    if (busiest !== undefined && simple !== undefined && busiest.marks > simple.marks)
      others.push(["at its busiest", busiest]);
    if (afterOwn !== undefined && afterOwn !== busiest && afterOwn !== simple)
      others.push(["after moves of the player's own", afterOwn]);
    for (const [when, at] of others) {
      const other = await drawn(
        born,
        { name: `${name}, ${when}`, stated },
        [at],
        path.join(out, "reader", `${shown + 1}.png`),
      );
      if (other.said === null) continue;
      shown++;
      wordings.push(other);
    }
  }
  const report: ReadReport = {
    game: born.id,
    boards: scan.boards,
    positions: scan.positions,
    defects: Object.fromEntries(scan.defects),
    wordings,
  };
  writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 1));
});
