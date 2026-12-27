/**
 * Words that tell apart squares a hint's sentence would otherwise name alike.
 *
 * A number is named by its value (docs/hints.md § "Name a square by its
 * value"), and a step that reasons from two numbers of one value would say
 * "the 3" of both. Where each sits among the others says which: "the upper 3"
 * and "the lower 3".
 */

import type { Point } from "../contract/types.ts";

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth"];

const pointKey = (p: Point): string => `${p.x},${p.y}`;

/** What stands along a line of two, three or four, from its first end. */
const ALONG = {
  vertical: {
    2: ["upper", "lower"],
    3: ["top", "middle", "bottom"],
    4: ["top", "upper middle", "lower middle", "bottom"],
  },
  level: {
    2: ["left", "right"],
    3: ["left", "middle", "right"],
    4: ["left", "left middle", "right middle", "right"],
  },
} as const;

/** The columns or the rows `values` take, first to last. */
const taken = (values: readonly number[]): number[] =>
  [...new Set(values)].sort((a, b) => a - b);

/** Where `p` sits among `same`, in two rows and two columns: its corner. */
function cornerOf(p: Point, xs: readonly number[], ys: readonly number[]): string {
  return `${p.y === ys[0] ? "upper" : "lower"} ${p.x === xs[0] ? "left" : "right"}`;
}

/** What the `i`th of `count` squares along a line is called, from the top
 * (`vertical`) or the left. */
function alongLine(i: number, count: number, vertical: boolean): string {
  if (count === 2 || count === 3 || count === 4)
    return ALONG[vertical ? "vertical" : "level"][count][i];
  return `${ORDINALS[i] ?? `${i + 1}th`} from the ${vertical ? "top" : "left"}`;
}

/** Where each of several squares of one name sits among them, said before the
 * name: upper and lower, or left and right, for two; its corner, where three
 * or four stand in two rows and two columns; top, middle and bottom, or left
 * to right, for others; and for five or more, its order from the top or the
 * left, said after the name. */
function positions(same: readonly Point[]): Map<string, string> {
  const xs = taken(same.map((p) => p.x));
  const ys = taken(same.map((p) => p.y));
  const vertical = ys.length === same.length;
  const cornered = same.length > 2 && xs.length === 2 && ys.length === 2;
  const sorted = [...same].sort((p, q) =>
    vertical ? p.y - q.y : p.x - q.x || p.y - q.y,
  );
  return new Map(
    sorted.map((p, i) => [
      pointKey(p),
      cornered ? cornerOf(p, xs, ys) : alongLine(i, same.length, vertical),
    ]),
  );
}

/**
 * How one step's sentence names each of `things`: by `name` alone where no
 * other shares it, and with its position where one does ("upper 3", "middle
 * 3"). Built over every such thing the sentence names, since a name is shared
 * or not among those. A thing named twice counts once.
 */
export function apartByPosition<T>(
  things: readonly T[],
  at: (thing: T) => Point,
  name: (thing: T) => string,
): (thing: T) => string {
  const byName = new Map<string, Map<string, Point>>();
  for (const t of things) {
    const same = byName.get(name(t)) ?? new Map<string, Point>();
    same.set(pointKey(at(t)), at(t));
    byName.set(name(t), same);
  }
  const where = new Map<string, string>();
  for (const same of byName.values())
    if (same.size > 1)
      for (const [k, q] of positions([...same.values()])) where.set(k, q);
  return (t) => {
    const q = where.get(pointKey(at(t)));
    if (q === undefined) return name(t);
    return q.includes(" from ") ? `${name(t)} ${q}` : `${q} ${name(t)}`;
  };
}
