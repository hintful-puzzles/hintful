/**
 * What a description names for the engine to run, which is what a second game
 * can adopt: a key of `play`, of `deal`, of `deal.sample` or of `space` and
 * `space.grid` that the description schema names (a `deal` key it does not name
 * is prose, how a clue is dealt), a painter (`paint`), what it `produces` and
 * its `freedom`. The compiler's builtins are not counted: each call is run on
 * boards by the soundness check of the technique that makes it
 * (`docs/descriptions.md` § "Checking a technique sound").
 */

import schema from "./description.schema.json" with { type: "json" };

type Json = Readonly<Record<string, unknown>>;

const isObject = (x: unknown): x is Json =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/** The property names a schema node gives, through its `oneOf`, `anyOf` and
 * `allOf`. */
function named(node: unknown): Set<string> {
  const out = new Set<string>();
  const walk = (n: unknown): void => {
    if (!isObject(n)) return;
    if (isObject(n["properties"]))
      for (const k of Object.keys(n["properties"])) out.add(k);
    for (const k of ["oneOf", "anyOf", "allOf"])
      for (const m of (n[k] as unknown[] | undefined) ?? []) walk(m);
  };
  walk(node);
  return out;
}

const game = (schema.$defs.game as Json)["properties"] as Json;
const deal = game["deal"] as Json;
/** Where a description names capabilities, and the schema's names there. */
export const CAPABILITY_SECTIONS: readonly {
  path: readonly string[];
  keys: Set<string>;
}[] = [
  { path: ["play"], keys: named(game["play"]) },
  { path: ["deal"], keys: named(deal) },
  { path: ["deal", "sample"], keys: named((deal["properties"] as Json)["sample"]) },
  { path: ["space"], keys: named(schema.$defs.space) },
  {
    path: ["space", "grid"],
    keys: named(((schema.$defs.space as Json)["properties"] as Json)["grid"]),
  },
];

/** What `description` names for the engine to run. */
export function capabilities(description: Json): Set<string> {
  const out = new Set<string>();
  for (const { path, keys } of CAPABILITY_SECTIONS) {
    const at = path.reduce<unknown>(
      (o, k) => (isObject(o) ? o[k] : undefined),
      description,
    );
    if (!isObject(at)) continue;
    for (const k of Object.keys(at)) if (keys.has(k)) out.add([...path, k].join("."));
  }
  const play = description["play"];
  if (isObject(play))
    for (const section of ["values", "given"])
      if (isObject(play[section]))
        for (const v of Object.values(play[section]))
          if (isObject(v) && typeof v["paint"] === "string")
            out.add(`paint: ${v["paint"]}`);
  // A painter is one capability wherever it is named: a value's, a given's,
  // or a picture's.
  const numbers = isObject(play) ? play["numbers"] : undefined;
  const pictures = isObject(numbers) ? numbers["pictures"] : undefined;
  const painted = isObject(pictures) ? pictures["paint"] : undefined;
  if (isObject(painted))
    for (const name of Object.values(painted))
      if (typeof name === "string") out.add(`paint: ${name}`);
  out.add(`produces: ${String(description["produces"])}`);
  const freedom = description["freedom"];
  if (isObject(freedom)) out.add(`freedom: ${String(freedom["kind"])}`);
  return out;
}
