/**
 * Draws the collection as a map: a country for each kind of game, a cell for
 * each game, and among them the capabilities the games share.
 *
 *     node research/capability-map/map.ts <file.html>
 *
 * The page is one file, its icons inside it. The countries are read off
 * each description's `freedom` and `produces`, never off the catalog's family,
 * which the page shows beside them: how far the two agree is what the map was
 * first drawn to show.
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { capabilities } from "../../src/describe/capabilities.ts";
import { loadDescriptionFile } from "../../src/describe/load.ts";
import { puzzleFamilies } from "../../src/engine/contract/catalog.ts";
import { catalog } from "../../src/generated/catalog.ts";
import { LABELS } from "./labels.ts";
import {
  type Cell,
  centerOf,
  divide,
  type Point,
  type Polygon,
} from "./power-diagram.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WIDTH = 2000;
const HEIGHT = 1240;

interface Game {
  id: string;
  name: string;
  /** What the home screen files it under; a listed ruleset's is its game's. */
  family: string;
  country: string;
  caps: string[];
  /** Its icon, as a data URI. */
  icon: string;
}

const COUNTRIES = [
  { id: "latin", name: "Latin squares" },
  { id: "numbers", name: "Numbers and letters" },
  { id: "marking", name: "Marking squares" },
  { id: "lines", name: "Lines and loops" },
  { id: "regions", name: "Regions" },
  { id: "moves", name: "Moves and plans" },
  { id: "order", name: "Sliding into order" },
  { id: "hidden", name: "Hidden answers" },
] as const;

const FILLED: Readonly<Record<string, string>> = {
  latin: "latin",
  numbers: "numbers",
  shading: "marking",
  code: "marking",
  lines: "lines",
  links: "lines",
  regions: "regions",
  coloring: "regions",
};

function countryOf(freedom: string, produces: string): string {
  if (freedom === "query") return "hidden";
  if (freedom === "permute" || produces === "tiles in order") return "order";
  if (freedom === "transition") return "moves";
  const country = FILLED[produces];
  if (country === undefined) throw new Error(`no country for a game of ${produces}`);
  return country;
}

function readGame(id: string): Game {
  const file = path.join(ROOT, "src/games", id, `${id}.description.yaml`);
  const caps = capabilities(
    loadDescriptionFile(readFileSync(file, "utf8"), file) as unknown as Record<
      string,
      unknown
    >,
  );
  const said = (what: string) =>
    [...caps].find((c) => c.startsWith(`${what}: `))?.slice(what.length + 2) ?? "";
  const entry = catalog[id];
  const card = "family" in entry ? entry : catalog[entry.ruleset.of];
  if (!("family" in card)) throw new Error(`${id} is listed under no card`);
  return {
    id,
    name: "family" in entry ? entry.name : `${card.name}: ${entry.ruleset.name}`,
    family: card.family,
    country: countryOf(said("freedom"), said("produces")),
    caps: [...caps].sort(),
    icon: `data:image/png;base64,${readFileSync(
      path.join(ROOT, "src/assets/icons", `${id}-128d8.png`),
    ).toString("base64")}`,
  };
}

/** The same numbers every run, so the map moves only when a game does. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** The coast: convex, since a cell is cut from it by straight lines. */
function coast(): Polygon {
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62;
  return Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * 2 * Math.PI;
    return {
      x: WIDTH / 2 + (WIDTH / 2 - 60) * round(Math.cos(a)),
      y: HEIGHT / 2 + (HEIGHT / 2 - 50) * round(Math.sin(a)),
    };
  });
}

/** Something with a cell: a country's title, a game or a capability. */
interface Site {
  kind: "title" | "game" | "cap";
  id: string;
  size: number;
}

/** What is in each country. A capability lies where most of its games are. */
function sitesOf(games: readonly Game[]): Map<string, Site[]> {
  const sites = new Map<string, Site[]>(
    COUNTRIES.map(({ id }) => [id, [{ kind: "title", id, size: 1.7 }]]),
  );
  for (const g of games)
    sites.get(g.country)?.push({ kind: "game", id: g.id, size: 1.35 });
  for (const id of Object.keys(LABELS)) {
    const users = games.filter((g) => g.caps.includes(id));
    if (users.length < 2) continue;
    const here = (c: string) => users.filter((g) => g.country === c).length;
    const home = COUNTRIES.map((c) => c.id).reduce((a, b) =>
      here(b) > here(a) ? b : a,
    );
    sites.get(home)?.push({ kind: "cap", id, size: 0.8 });
  }
  return sites;
}

/** The countries, laid out so that those sharing most capabilities touch. */
function layCountries(
  games: readonly Game[],
  sites: ReadonlyMap<string, readonly Site[]>,
): Cell[] {
  const shared = COUNTRIES.map((a) =>
    COUNTRIES.map(
      (b) =>
        Object.keys(LABELS).filter((cap) =>
          [a, b].every((c) =>
            games.some((g) => g.country === c.id && g.caps.includes(cap)),
          ),
        ).length,
    ),
  );
  const pull = (at: readonly Point[]) =>
    at.reduce(
      (sum, a, i) =>
        sum + at.reduce((s, b, j) => (j > i ? s + shared[i][j] * far(a, b) : s), 0),
      0,
    );
  const sizes = COUNTRIES.map(({ id }) =>
    (sites.get(id) ?? []).reduce((sum, s) => sum + s.size, 0),
  );
  const tries = Array.from({ length: 40 }, (_, seed) =>
    divide(coast(), sizes, seeded(seed + 1), pull),
  );
  const longest = (cells: readonly Cell[]) =>
    Math.max(
      ...cells.map(({ at, shape }) => {
        const r = shape.map((p) => far(p, at));
        return Math.max(...r) / Math.min(...r);
      }),
    );
  return tries.reduce((a, b) => (longest(b) < longest(a) ? b : a));
}

/** One country's cells: a game near the capabilities it has, and the title
 * near the middle of the top. */
function layCountry(
  area: Polygon,
  sites: readonly Site[],
  games: readonly Game[],
): (Site & Cell)[] {
  const byId = new Map(games.map((g) => [g.id, g]));
  const joined = sites.flatMap((a, i) =>
    a.kind === "cap"
      ? sites.flatMap((b, j) =>
          b.kind === "game" && byId.get(b.id)?.caps.includes(a.id) ? [[i, j]] : [],
        )
      : [],
  );
  const top = { x: centerOf(area).x, y: Math.min(...area.map((p) => p.y)) };
  const pull = (at: readonly Point[]) =>
    joined.reduce((sum, [i, j]) => sum + far(at[i], at[j]), 3 * far(at[0], top));
  const cells = divide(
    area,
    sites.map((s) => s.size),
    seeded(7),
    pull,
  );
  return sites.map((s, i) => ({ ...s, ...cells[i] }));
}

function main(out?: string): void {
  if (out === undefined) throw new Error("usage: map.ts <file.html>");
  const games = readdirSync(path.join(ROOT, "src/games")).map(readGame);
  const sites = sitesOf(games);
  const countries = layCountries(games, sites).map(({ shape }, i) => ({
    ...COUNTRIES[i],
    shape,
    cells: layCountry(shape, sites.get(COUNTRIES[i].id) ?? [], games),
  }));
  const data = {
    width: WIDTH,
    height: HEIGHT,
    games,
    countries,
    labels: LABELS,
    families: puzzleFamilies,
  };
  const page = readFileSync(path.join(import.meta.dirname, "page.html"), "utf8");
  const json = JSON.stringify(data, (_, v: unknown) =>
    typeof v === "number" ? Math.round(v * 10) / 10 : v,
  );
  writeFileSync(
    out,
    page.replace("/*DATA*/ null", () => json.replaceAll("<", "\\u003c")),
  );
  process.stdout.write(`${games.length} games, ${out}\n`);
}

main(process.argv[2]);
