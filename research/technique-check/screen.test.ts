/**
 * The screen: what a game's rules alone say of whether it is worth building,
 * before any technique is written. `SCREEN=<game>[,<game>...]` draws small
 * boards from each description's rules and says how many have one answer with
 * every clue shown, a size at a time, and with none, the control.
 *
 * A share near none means the clues do not settle the answer, and no dealer
 * will. A share near all says boards can be dealt, and nothing of whether they
 * are any good to solve. Regions grown at random seldom settle a board and
 * mending them often does, so a game that grows them is asked both ways; one
 * whose deal chooses its clues another way (Rectangles) may show none here and
 * deal well.
 *
 * A game whose deal samples its answer is drawn and counted by the engine
 * (`screen-deal.ts`), and any other, or one that draws no board so, by z3.
 * The boards the engine drew that have one answer are then given to the
 * techniques of the game's family (`screen-ladder.ts`). One idea that finishes
 * them all by itself says the game is shallow, where its deal hides no clue.
 * The last line of a game's report says which of these it came to.
 *
 * `SCREEN_BY` is `dealer` or `z3` to ask one alone, `SCREEN_SECONDS` the time
 * each gets, `SCREEN_ORDERS` the sizes (`3,4,5`) and `SCREEN_BOARDS` the boards
 * a size. Games run a few at a time, each in a process of its own.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { globSync } from "tinyglobby";
import { it } from "vitest";
import { CompileError } from "../../src/describe/compile-sorts.ts";
import {
  type DescriptionFile,
  type DescriptionJson,
  isFormal,
  isLibrary,
} from "../../src/describe/description.ts";
import { loadDescriptionFile } from "../../src/describe/load.ts";
import type { BornModule } from "../../src/engine/fill/game.ts";
import { randomNew } from "../../src/engine/random/index.ts";
import { say } from "../progress.ts";
import {
  allowsAnswer,
  drawBoard,
  onlyAnswer,
  regionCells,
  type Sample,
  sizings,
  type World,
  worldsOf,
} from "./describe-check.ts";
import { familySources } from "./inherit.ts";
import { compiledModule, dealer, rulesAlone } from "./screen-deal.ts";
import { familyLadder, type Known, type Ladder } from "./screen-ladder.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const ORDERS = process.env["SCREEN_ORDERS"]?.split(",").map(Number) ?? [3, 4, 5];
const BOARDS = Number(process.env["SCREEN_BOARDS"] ?? 20);
const SECONDS = Number(process.env["SCREEN_SECONDS"] ?? 60);
const BY = process.env["SCREEN_BY"];
/** The seconds a game may take beyond its time, to start and to stop. */
const GRACE = 60;

const paths = globSync(
  ["src/**/*.description.yaml", "research/**/candidates/*.description.yaml"],
  { cwd: ROOT },
).sort();
const files: DescriptionFile[] = paths.map((s) =>
  loadDescriptionFile(readFileSync(`${ROOT}${s}`, "utf8"), s),
);
const fixtures = new Set(files.filter((_, i) => paths[i].includes("/fixtures/")));

/** The same boards every run. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** `s` with every clue hidden: the control, a board that is to have many
 * answers. One that has a single answer owes it to its rules and size alone, and
 * says nothing of its clues. */
const unclued = (s: Sample): Sample => ({
  ...s,
  clues: new Map(
    [...s.clues].map(([kind, list]) => [
      kind,
      list.map((c) => ({ ...c, present: false })),
    ]),
  ),
});

/** One size of `world`'s boards, as a line of the report. */
async function screenSize(world: World, order: number, by: number): Promise<string> {
  const { d } = world;
  const sizes = sizings(d, order)[0];
  if (sizes === undefined) return "no such board";
  const size = { order, sizes, cells: await regionCells(d, order, sizes) };
  const random = seeded(order);
  let drawn = 0;
  let one = 0;
  let open = 0;
  let bare = 0;
  while (drawn < BOARDS && performance.now() < by) {
    const board = await drawBoard(d, size, random, by);
    if (board === null) break;
    const only = await onlyAnswer(d, size, board, by);
    drawn++;
    if (only === null) open++;
    else if (only) one++;
    const hidden = unclued(board);
    if (
      (await onlyAnswer(d, size, hidden, by)) === true &&
      (await allowsAnswer(d, size, hidden, by))
    )
      bare++;
  }
  if (drawn === 0) return "no board the rules allow, or none in time";
  return `one answer on ${one} of ${drawn}${open > 0 ? `, ${open} not settled` : ""}; with no clue shown, on ${bare}`;
}

/** The most positions a count of answers tries on one board. */
const BUDGET = 100_000;
/** The draws the rules may refuse, a size, before it is given up. */
const REFUSED = 100 * BOARDS;

/** One size of a game's boards by the engine's dealer, as a line of the
 * report; those of one answer are added to `known`. */
function dealSize(
  module: BornModule,
  order: number,
  by: number,
  known: Known[],
): string {
  const d = dealer(module, order, order, randomNew(`screen ${order}`));
  let drawn = 0;
  let one = 0;
  let open = 0;
  let bare = 0;
  let controlled = false;
  let refused = 0;
  while (drawn < BOARDS && refused < REFUSED && performance.now() < by) {
    const board = d.draw();
    if (board === null) {
      refused++;
      continue;
    }
    drawn++;
    const count = d.count(board.g, board.clues, BUDGET);
    if (count === "open") open++;
    else if (count === "one") {
      one++;
      known.push({ board: d.board(board.clues), g: board.g });
    }
    const control = d.bare(board.g, board.clues, BUDGET);
    if (control !== null) controlled = true;
    if (control === true) bare++;
  }
  if (drawn === 0) return "no board drawn that the rules allow";
  const parts = [
    `one answer on ${one} of ${drawn}${open > 0 ? `, ${open} not settled` : ""}`,
  ];
  if (controlled) parts.push(`with no clue shown, on ${bare}`);
  if (d.mends !== null) parts.push(mendedShare(d, by, known));
  return parts.join("; ");
}

/** How many draws come to a board of one answer once their regions or digits
 * are mended. */
function mendedShare(d: ReturnType<typeof dealer>, by: number, known: Known[]): string {
  let tried = 0;
  let mended = 0;
  let refused = 0;
  while (tried < BOARDS && refused < REFUSED && performance.now() < by) {
    const board = d.mended();
    if (board === null) {
      refused++;
      continue;
    }
    tried++;
    if (board === "unmended" || d.count(board.g, board.clues, BUDGET) !== "one")
      continue;
    mended++;
    known.push({ board: d.board(board.clues), g: board.g });
  }
  return `its ${d.mends} mended, on ${mended} of ${tried}`;
}

/** The module of `file`'s rules, or why the engine deals it no boards. */
async function dealtBy(file: DescriptionJson): Promise<BornModule | string> {
  if (file.deal?.sample === undefined) return "its deal samples no answer";
  if (file.play === undefined) return "it states no play";
  try {
    const module = await compiledModule(rulesAlone(file), files.filter(isLibrary));
    return module.menu === undefined ? "its play states no boards" : module;
  } catch (e) {
    if (e instanceof CompileError) return e.message;
    throw e;
  }
}

/** The share of boards one technique finishes alone from which a game is
 * called shallow. */
const NEARLY_ALL = 0.9;

/** What the boards of one answer, `of`, and the techniques that finish them say
 * of `file`'s game. A deal that hides clues poses harder boards than these,
 * which show them all: Salad's fall to one hidden single. */
function verdict(file: DescriptionJson, of: number, ladder: Ladder): string {
  if (of === 0)
    return "no board has one answer: its clues do not settle it, unless its deal chooses or mends them in a way the screen does not";
  const [first] = ladder.fires;
  if (first !== undefined && first.alone >= NEARLY_ALL * of)
    return file.deal?.hide === undefined
      ? `shallow at these sizes: ${first.id} alone finishes ${first.alone} of ${of}`
      : `${first.id} alone finishes ${first.alone} of ${of} with every clue shown, and its deal hides some: not settled here`;
  return `boards can be dealt, and its family finishes ${ladder.finished} of ${of}: the rest needs ideas of its own`;
}

/** What the techniques of `file`'s family make of the boards of one answer. A
 * fixture is no game, and lends nothing. */
async function sayLadder(
  file: DescriptionJson,
  module: BornModule,
  known: readonly Known[],
): Promise<void> {
  const games = files.filter((f) => !fixtures.has(f));
  const of = known.length;
  const ladder = await familyLadder(
    rulesAlone(file),
    module,
    familySources(file, games),
    files.filter(isLibrary),
    known,
  );
  const { wrong, idle, fires, refused, unstated, unread, finished } = ladder;
  const tell = (line: string) =>
    say(`${file.game}, by its family's techniques: ${line}`);
  tell(`${finished} of ${of} boards of one answer finished with no guess`);
  for (const { id, alone } of fires)
    tell(`${id} moves some, and alone finishes ${alone}`);
  tell(`never moved: ${idle.join(", ") || "none"}`);
  tell(`wrong here: ${wrong.join(", ") || "none"}`);
  tell(`${unstated} not in its words`);
  tell(`rules that none of those that move reads: ${unread.join(", ") || "none"}`);
  for (const why of refused) tell(`not run: ${why}`);
  say(`${file.game}, in short: ${verdict(file, of, ladder)}`);
}

/** Runs `one` at each size, each with its share of the game's time, and says
 * what it came to; whether any size drew a board. */
async function eachSize(
  where: string,
  one: (order: number, by: number) => string | Promise<string>,
): Promise<boolean> {
  const start = performance.now();
  let any = false;
  for (const [i, order] of ORDERS.entries()) {
    const by = start + (SECONDS * 1000 * (i + 1)) / ORDERS.length;
    let line: string;
    try {
      line = await one(order, by);
    } catch (e) {
      line = String(e);
    }
    any ||= line.startsWith("one answer");
    const took = ((performance.now() - start) / 1000).toFixed(0);
    say(`${where} at ${order}: ${line} (${took}s)`);
  }
  return any;
}

async function screen(name: string): Promise<void> {
  const file = files.find((f) => isFormal(f) && f.game === name);
  if (file === undefined || !isFormal(file))
    throw new Error(`no description of ${name}`);
  if (BY !== "z3") {
    const where = `${name}, by the dealer`;
    const module = await dealtBy(file);
    if (typeof module === "string") say(`${where}: ${module}`);
    else {
      const known: Known[] = [];
      const deal = (order: number, by: number) => dealSize(module, order, by, known);
      if (await eachSize(where, deal)) return sayLadder(file, module, known);
    }
    if (BY === "dealer") return;
  }
  const [world] = worldsOf(file, files.filter(isLibrary), say);
  if (world === undefined) say(`${name}, by z3: no world the checker builds`);
  else
    await eachSize(`${world.where}, by z3`, (order, by) =>
      screenSize(world, order, by),
    );
}

/** `name` screened in a process of its own, which running out of memory ends
 * and nothing else: how it ended, or `null` where it ended well. */
function apart(name: string): Promise<string | null> {
  const args = [
    `${ROOT}node_modules/vitest/vitest.mjs`,
    "run",
    "-c",
    "research/technique-check/vitest.config.ts",
    "research/technique-check/screen.test.ts",
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: ROOT,
      env: { ...process.env, SCREEN: name, SCREEN_APART: "1" },
      stdio: ["ignore", "ignore", "pipe"],
      // A group of its own, so that its workers end with it.
      detached: true,
    });
    child.on("error", reject);
    const { pid } = child;
    let late = false;
    const timer = setTimeout(
      () => {
        late = true;
        if (pid !== undefined) process.kill(-pid, "SIGKILL");
      },
      (GRACE + 2 * SECONDS) * 1000,
    );
    let memory = false;
    createInterface({ input: child.stderr }).on("line", (line) => {
      memory ||= /out of memory/i.test(line);
      if (line.startsWith(name) || line.startsWith("--")) say(line);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (late) resolve("stopped, past its time");
      else if (memory) resolve("ran out of memory");
      else resolve(code === 0 ? null : `ended with ${code}`);
    });
  });
}

for (const name of process.env["SCREEN"]?.split(",") ?? [])
  it.concurrent(`screens ${name}`, async () => {
    if (process.env["SCREEN_APART"] !== undefined) return screen(name);
    const ended = await apart(name);
    if (ended !== null) say(`${name}: ${ended}`);
  });

it.skipIf(process.env["SCREEN"] !== undefined)("has a game to screen", () => {
  say("SCREEN=<game> names one");
});
