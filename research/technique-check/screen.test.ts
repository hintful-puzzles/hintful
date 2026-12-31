/**
 * The screen: what a game's rules alone say of whether it is worth building,
 * before any technique is written. `SCREEN=<game>[,<game>...]` draws small
 * boards from each description's rules and says how many have one answer with
 * every clue shown, a size at a time, and with none, the control.
 *
 * A share near none means the clues do not settle the answer, and no dealer
 * will. A share near all says boards can be dealt, and nothing of whether they
 * are any good to solve. `SCREEN_SECONDS` is the time a game gets.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { globSync } from "tinyglobby";
import { it } from "vitest";
import {
  type DescriptionFile,
  isFormal,
  isLibrary,
} from "../../src/describe/description.ts";
import { loadDescriptionFile } from "../../src/describe/load.ts";
import { say } from "../progress.ts";
import {
  drawBoard,
  onlyAnswer,
  regionCells,
  type Sample,
  sizings,
  type World,
  worldsOf,
} from "./describe-check.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const ORDERS = [3, 4, 5];
const BOARDS = 20;
const SECONDS = Number(process.env["SCREEN_SECONDS"] ?? 60);

const files: DescriptionFile[] = globSync("src/**/*.description.yaml", { cwd: ROOT })
  .sort()
  .map((s) => loadDescriptionFile(readFileSync(`${ROOT}${s}`, "utf8"), s));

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
    if ((await onlyAnswer(d, size, unclued(board), by)) === true) bare++;
  }
  if (drawn === 0) return "no board the rules allow, or none in time";
  return `one answer on ${one} of ${drawn}${open > 0 ? `, ${open} not settled` : ""}; with no clue shown, on ${bare}`;
}

for (const name of process.env["SCREEN"]?.split(",") ?? [])
  it(`screens ${name}`, async () => {
    const file = files.find((f) => isFormal(f) && f.game === name);
    if (file === undefined || !isFormal(file))
      throw new Error(`no description of ${name}`);
    const [world] = worldsOf(file, files.filter(isLibrary), say);
    if (world === undefined) throw new Error(`${name}: no world the checker builds`);
    const start = performance.now();
    for (const [i, order] of ORDERS.entries()) {
      const by = start + (SECONDS * 1000 * (i + 1)) / ORDERS.length;
      const line = await screenSize(world, order, by).catch((e: unknown) => String(e));
      say(
        `${world.where} at ${order}: ${line} (${((performance.now() - start) / 1000).toFixed(0)}s)`,
      );
    }
  });

it.skipIf(process.env["SCREEN"] !== undefined)("has a game to screen", () => {
  say("SCREEN=<game> names one");
});
