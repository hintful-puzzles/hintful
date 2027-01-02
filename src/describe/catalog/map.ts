/**
 * The home screen's map (`engine/contract/catalog-map.ts`), laid out from the
 * descriptions: a country for each family, a cell for each card, and among
 * them the capabilities the cards share. A game is on it by being described.
 *
 * The countries start from places written here and the cells from places their
 * ids give, so a game added moves its neighbors a little and the rest hardly.
 */
import { type PuzzleFamily, puzzleFamilies } from "../../engine/contract/catalog.ts";
import type { CatalogMap, MapSpot } from "../../engine/contract/catalog-map.ts";
import { LABELS, UNLABELED } from "./labels.ts";
import { centerOf, divide, type Point, type Polygon } from "./power-diagram.ts";

/** A card, with what the games under it name for the engine to run
 * (`../capabilities.ts`) and what their rules ask of a player (`traits.ts`). */
export interface MappedCard {
  readonly id: string;
  readonly family: PuzzleFamily;
  readonly capabilities: ReadonlySet<string>;
}

const WIDTH = 2000;
const HEIGHT = 1240;

/** Where each country begins, before its cells' room moves it. */
const PLACES: Readonly<Record<PuzzleFamily, Point>> = {
  lines: { x: 380, y: 330 },
  marking: { x: 900, y: 380 },
  hidden: { x: 1300, y: 240 },
  order: { x: 1680, y: 320 },
  latin: { x: 300, y: 880 },
  numbers: { x: 700, y: 980 },
  regions: { x: 1080, y: 960 },
  moves: { x: 1580, y: 830 },
};

/** How much room each kind of cell gets beside the others. */
const ROOM = { title: 1.7, card: 1.35, shared: 0.8 };

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** The coast: convex, since a cell is cut from it by straight lines. */
function coast(): Polygon {
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62;
  return Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * 2 * Math.PI;
    return {
      x: WIDTH / 2 + (WIDTH / 2 - 6) * round(Math.cos(a)),
      y: HEIGHT / 2 + (HEIGHT / 2 - 6) * round(Math.sin(a)),
    };
  });
}

/** A place inside `area` that `id` alone decides. */
function startOf(id: string, area: Polygon): Point {
  let hash = 2166136261;
  for (const ch of id) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619) >>> 0;
  const middle = centerOf(area);
  const corner = area[hash % area.length];
  const t = Math.sqrt(((hash >>> 8) % 1000) / 1000) * 0.9;
  return {
    x: middle.x + (corner.x - middle.x) * t,
    y: middle.y + (corner.y - middle.y) * t,
  };
}

/** What `shape` leaves free across, at the height `y`. */
function spanAt(shape: Polygon, y: number): { left: number; right: number } {
  const xs = shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length];
    return a.y <= y === b.y <= y ? [] : [a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)];
  });
  return { left: Math.min(...xs), right: Math.max(...xs) };
}

/** Half the height of what a cell says: a capability's words, a card's picture
 * over its name, and a whole country's name where the map is drawn small. */
const SAID = { shared: 20, card: 42, country: 60 };

const pathOf = (shape: Polygon): string =>
  `M${shape.map((p) => `${Math.round(p.x)} ${Math.round(p.y)}`).join("L")}Z`;

/** Where `shape` says its words: at its middle's height, and midway across what
 * it leaves free all the way down them, which its middle need not be. */
const spotOf = (shape: Polygon, said: number): MapSpot => {
  const { y } = centerOf(shape);
  const spans = [-said, 0, said].map((dy) => spanAt(shape, y + dy));
  const left = Math.max(...spans.map((s) => s.left));
  const right = Math.min(...spans.map((s) => s.right));
  return {
    x: Math.round((left + right) / 2),
    y: Math.round(y),
    room: Math.round(right - left),
    path: pathOf(shape),
  };
};

function boxOf(shape: Polygon) {
  const xs = shape.map((p) => p.x);
  const ys = shape.map((p) => p.y);
  const x = Math.floor(Math.min(...xs));
  const y = Math.floor(Math.min(...ys));
  return {
    x,
    y,
    width: Math.ceil(Math.max(...xs)) - x,
    height: Math.ceil(Math.max(...ys)) - y,
  };
}

/** A labeled capability more than one card has, and the cards. */
interface Shared {
  readonly capability: string;
  readonly label: string;
  readonly users: readonly MappedCard[];
}

const usersOf = (capability: string, cards: readonly MappedCard[]) =>
  cards.filter((c) => c.capabilities.has(capability));

/** The shared capabilities, by the family most of their cards are of. */
function sharedBy(cards: readonly MappedCard[]): Map<PuzzleFamily, Shared[]> {
  const out = new Map<PuzzleFamily, Shared[]>(puzzleFamilies.map(({ id }) => [id, []]));
  for (const [capability, label] of Object.entries(LABELS)) {
    const users = usersOf(capability, cards);
    if (users.length < 2) continue;
    const here = (f: PuzzleFamily) => users.filter((c) => c.family === f).length;
    const home = puzzleFamilies
      .map(({ id }) => id)
      .reduce((a, b) => (here(b) > here(a) ? b : a));
    out.get(home)?.push({ capability, label, users });
  }
  return out;
}

/** One country's cells: a card near the capabilities it has, and the title at
 * the top. */
function layCountry(
  area: Polygon,
  family: PuzzleFamily,
  cards: readonly MappedCard[],
  shared: readonly Shared[],
) {
  const sites = [
    { start: family, room: ROOM.title },
    ...cards.map(({ id }) => ({ start: id, room: ROOM.card })),
    ...shared.map(({ capability }) => ({ start: capability, room: ROOM.shared })),
  ];
  const joined = shared.flatMap(({ users }, i) =>
    cards.flatMap((c, j) => (users.includes(c) ? [[1 + cards.length + i, 1 + j]] : [])),
  );
  const top = { x: centerOf(area).x, y: Math.min(...area.map((p) => p.y)) };
  const cells = divide(
    area,
    sites.map((s) => s.room),
    sites.map((s) => startOf(s.start, area)),
    (at) =>
      joined.reduce((sum, [i, j]) => sum + far(at[i], at[j]), 3 * far(at[0], top)),
  ).map((cell, i) =>
    spotOf(cell, i > 0 && i <= cards.length ? SAID.card : SAID.shared),
  );
  return {
    family,
    ...spotOf(area, SAID.country),
    box: boxOf(area),
    title: cells[0],
    cards: cards.map(({ id }, i) => ({ id, ...cells[1 + i] })),
    shared: shared.map(({ label, users }, i) => ({
      label,
      users: users.map((c) => c.id),
      ...cells[1 + cards.length + i],
    })),
  };
}

export function layMap(cards: readonly MappedCard[]): CatalogMap {
  const shared = sharedBy(cards);
  const families = puzzleFamilies
    .map(({ id }) => ({
      id,
      cards: cards.filter((c) => c.family === id),
      shared: shared.get(id) ?? [],
    }))
    .filter((f) => f.cards.length > 0);
  const areas = divide(
    coast(),
    families.map(
      (f) => ROOM.title + f.cards.length * ROOM.card + f.shared.length * ROOM.shared,
    ),
    families.map(({ id }) => PLACES[id]),
    null,
  );
  return {
    width: WIDTH,
    height: HEIGHT,
    countries: families.map((f, i) => layCountry(areas[i], f.id, f.cards, f.shared)),
  };
}

/** Each capability more than one card has that `labels.ts` does not speak of:
 * one a new game has just given its second user. */
export function unspoken(cards: readonly MappedCard[]): readonly string[] {
  const all = new Set(cards.flatMap((c) => [...c.capabilities]));
  return [...all]
    .filter((c) => !Object.hasOwn(LABELS, c) && !UNLABELED.has(c))
    .filter((c) => usersOf(c, cards).length > 1)
    .sort();
}
