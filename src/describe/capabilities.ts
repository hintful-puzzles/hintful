/**
 * What a description names for the engine to run, which is what a second game
 * can adopt: a key of `play`, of `deal`, of `deal.sample` or of `space` and
 * `space.grid` that the description schema names (a `deal` key it does not name
 * is prose, how a clue is dealt), each kind of drawing and of gesture that
 * `play` lists, a painter (`paint`), what it `produces` and its `freedom`. The compiler's builtins are not counted: each call is run on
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

/** Where a description lists things of several kinds, and the schema's kinds
 * there: each an arm of its `oneOf`, told by the first key the arm requires. */
export const CAPABILITY_KINDS: readonly {
  key: "draw" | "gestures";
  kinds: readonly string[];
}[] = (["draw", "gestures"] as const).map((key) => {
  const list = ((game["play"] as Json)["properties"] as Json)[key] as Json;
  const each = (list["items"] ?? list["additionalProperties"]) as Json;
  const arms = each["oneOf"] as readonly { readonly required: readonly string[] }[];
  return { key, kinds: arms.map((arm) => arm.required[0]) };
});

/** The kinds of drawing and of gesture `play` lists. */
const kindsListed = (play: Json): string[] =>
  CAPABILITY_KINDS.flatMap(({ key, kinds }) =>
    Object.values(play[key] ?? {}).flatMap((x) =>
      kinds
        .filter((kind) => isObject(x) && kind in x)
        .map((kind) => `play.${key}: ${kind}`),
    ),
  );

const fieldsOf = (x: unknown): unknown[] => (isObject(x) ? Object.values(x) : []);
const under = (x: unknown, key: string): unknown => (isObject(x) ? x[key] : undefined);

/** The painters `play` names. One is a single capability wherever it is named:
 * a value's, a given's, or a picture's. */
const paintersNamed = (play: Json): string[] =>
  [
    ...["values", "given"].flatMap((section) =>
      fieldsOf(play[section]).map((v) => under(v, "paint")),
    ),
    ...fieldsOf(under(under(play["numbers"], "pictures"), "paint")),
  ].flatMap((name) => (typeof name === "string" ? [`paint: ${name}`] : []));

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
    for (const kind of [...kindsListed(play), ...paintersNamed(play)]) out.add(kind);
  out.add(`produces: ${String(description["produces"])}`);
  const freedom = description["freedom"];
  if (isObject(freedom)) out.add(`freedom: ${String(freedom["kind"])}`);
  return out;
}
