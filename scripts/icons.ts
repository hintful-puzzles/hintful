/**
 * The catalog's icons, drawn from the positions stored beside them:
 * `npm run icons` for every game, `npm run icons -- <game> ...` for those
 * named. After a restyle, this is all there is to do.
 *
 * A new position for one game, in place of the one stored:
 *
 *   npm run icons -- <game> --id <game id> [--steps <n>] [--square <x,y,side>]
 *   npm run icons -- <game> --save <file.sav> [--square <x,y,side>]
 *   npm run icons -- <game> --square <x,y,side>
 *
 * `--id` takes a board by its game ID, `<params>#<seed>` included, and takes
 * `--steps` of the hint's steps on it. `--save` takes a board you played, as
 * the app saves it to a file. The square is what the icon shows, in tiles from
 * the top left corner of the board as it is drawn, its margin included; alone,
 * it cuts the stored position anew. With none, it is the middle of the board.
 * `--from <file.json>` does the same for many games: an object of
 * `{"<game>": {"id": "...", "steps": 9, "square": {"x": 0, "y": 0, "side": 4}}}`.
 *
 * It writes `src/assets/icons/<game>-icon.json` and the four pictures, two
 * sizes in each color scheme. Look at them: nothing here judges a picture.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { IconSource, StoredIcon } from "../src/puzzle/testing/icon-picture.ts";
import { appInChrome } from "./app-in-chrome.ts";

const ICONS = path.resolve(import.meta.dirname, "../src/assets/icons");
/** Games drawn in one call, so that the run says how far it is. */
const BATCH = 10;

function usage(why: string): never {
  console.error(`icons: ${why}`);
  console.error(
    "usage: npm run icons -- [<game> ...] | <game> [--id <game id> [--steps <n>] | --save <file>] [--square <x,y,side>] | --from <file.json>",
  );
  process.exit(2);
}

type Square = StoredIcon["square"];
/** What is asked of one game: a new source, a new square for the position
 * stored, or neither. */
type Asked = Partial<{ id: string; steps: number; save: string; square: Square }>;

function squareOf(text: string): Square {
  const [x, y, side] = text.split(",").map(Number);
  if (![x, y, side].every(Number.isFinite) || side <= 0)
    usage("--square is x,y,side in tiles");
  return { x, y, side };
}

function askedFor(argv: readonly string[]): Map<string, Asked> {
  const games: string[] = [];
  const one: Asked = {};
  for (let i = 0; i < argv.length; i++) {
    const value = (): string => argv[++i] ?? usage(`${argv[i - 1]} needs a value`);
    if (argv[i] === "--id") one.id = value();
    else if (argv[i] === "--steps") one.steps = Number(value());
    else if (argv[i] === "--save") one.save = readFileSync(value(), "utf8");
    else if (argv[i] === "--square") one.square = squareOf(value());
    else if (argv[i] === "--from")
      return new Map(
        Object.entries(
          JSON.parse(readFileSync(value(), "utf8")) as Record<string, Asked>,
        ),
      );
    else if (argv[i].startsWith("-")) usage(`no option ${argv[i]}`);
    else games.push(argv[i]);
  }
  if (Object.keys(one).length > 0 && games.length !== 1) usage("name the one game");
  if (one.steps !== undefined && one.id === undefined) usage("--steps needs --id");
  if (one.id !== undefined && one.save !== undefined) usage("--id or --save, not both");
  return new Map(games.map((g) => [g, one]));
}

/** What the page is told to draw: a new source, or the icon stored, perhaps
 * cut anew. */
type Order = { source: IconSource } | { square: Square | null };

const orderOf = ({ id, steps = 0, save, square = undefined }: Asked): Order => {
  const cut = square ?? null;
  if (save !== undefined) return { source: { save, square: cut } };
  if (id !== undefined) return { source: { id, steps, square: cut } };
  return { square: cut };
};

type Drawn = Record<
  string,
  { stored: StoredIcon; files: Record<string, string> } | { error: string }
>;

/** Run in the page: the pictures of each game asked, or why there are none.
 * It is sent as source and names nothing outside itself. */
async function draw(orders: Record<string, Order> | null): Promise<string> {
  const at = "/src/puzzle/testing/icon-picture.ts";
  const icons = (await import(
    /* @vite-ignore */ at
  )) as typeof import("../src/puzzle/testing/icon-picture.ts");
  if (orders === null) return JSON.stringify([...icons.STORED_ICONS.keys()]);
  const { fontFamily, fontWeight, fontStyle } = getComputedStyle(document.body);
  await document.fonts.load(`${fontStyle} ${fontWeight} 40px ${fontFamily}`);
  const out: Drawn = {};
  for (const [game, order] of Object.entries(orders)) {
    try {
      const stored = icons.STORED_ICONS.get(game);
      if (!("source" in order) && stored === undefined)
        throw new Error("no position is stored: give it one with --id or --save");
      const position =
        "source" in order
          ? icons.positionFrom(game, order.source)
          : {
              ...(stored as StoredIcon),
              ...(order.square ? { square: order.square } : {}),
            };
      out[game] = await icons.drawIcon(game, position, {
        fontFamily,
        fontWeight,
        fontStyle,
      });
    } catch (e) {
      out[game] = { error: (e as Error).message };
    }
  }
  return JSON.stringify(out);
}

const asked = askedFor(process.argv.slice(2));
const app = await appInChrome("icons", mkdtempSync(path.join(tmpdir(), "icons-")));
const inPage = (orders: Record<string, Order> | null): unknown =>
  app.run(
    `async page => { if (page.url() === "about:blank") await page.goto(${JSON.stringify(app.origin)}, { waitUntil: "load" }); return page.evaluate(${draw.toString()}, ${JSON.stringify(orders)}); }`,
  );

const games = asked.size > 0 ? [...asked.keys()] : (inPage(null) as readonly string[]);
const drawn: Drawn = {};
for (let i = 0; i < games.length; i += BATCH) {
  const batch = games.slice(i, i + BATCH);
  Object.assign(
    drawn,
    inPage(Object.fromEntries(batch.map((g) => [g, orderOf(asked.get(g) ?? {})]))),
  );
  console.error(`icons: ${Math.min(i + BATCH, games.length)} of ${games.length} drawn`);
}

// Written together at the end: a file that changes under the dev server makes
// the page load again.
let failed = 0;
for (const [game, icon] of Object.entries(drawn)) {
  if ("error" in icon) {
    failed++;
    console.log(`${game}: ${icon.error}`);
    continue;
  }
  writeFileSync(
    path.join(ICONS, `${game}-icon.json`),
    `${JSON.stringify(icon.stored)}\n`,
  );
  for (const [name, png] of Object.entries(icon.files))
    writeFileSync(path.join(ICONS, name), Buffer.from(png, "base64"));
}
// As the formatter would have them, so that a redraw is a diff of what moved.
const biome = path.resolve(import.meta.dirname, "../node_modules/.bin/biome");
const tidied = spawnSync(biome, ["format", "--write", ICONS], { encoding: "utf8" });
if (tidied.status !== 0) throw new Error(`biome: ${tidied.stderr}`);
console.log(`icons: ${games.length - failed} written, ${failed} not`);
process.exit(failed === 0 ? 0 : 1);
