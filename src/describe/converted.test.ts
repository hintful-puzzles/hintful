/**
 * A description written in TypeScript says what its YAML says: the same tree,
 * and the same compiled module, byte for byte. Deleted with the YAML.
 */

import { describe, expect, it } from "vitest";
import { parseClause } from "../language/clause-notation.ts";
import type { DescriptionFile } from "./description.ts";
import { parse, parseBinders } from "./expr.ts";
import { loadDescriptionFile } from "./load.ts";
import { compileSource } from "./sources.ts";

const yaml = import.meta.glob<string>("../**/*.description.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});
const modules = import.meta.glob<DescriptionFile>("../**/*.description.ts", {
  import: "default",
  eager: true,
});

/** `src/games/x.description.yaml`, as the compiler names a source. */
const source = (path: string): string => path.replace(/^\.\.\//, "src/");

const loaded = new Map(
  Object.entries(yaml).map(([path, text]) => [
    source(path),
    loadDescriptionFile(text, source(path)),
  ]),
);

/** A sum of its own member is stated with and without its term. */
function ownTerm(_: string, v: unknown): unknown {
  const agg = v as {
    k?: string;
    fn?: string;
    term?: { k: string; name?: string } | null;
    binders?: { name: string }[];
  } | null;
  if (agg?.k !== "agg" || ["count", "set", "the"].includes(agg.fn ?? "")) return v;
  return agg.term?.k === "name" && agg.term.name === agg.binders?.at(-1)?.name
    ? { ...agg, term: null }
    : v;
}

/** A tree as this test compares it. */
const plain = (tree: unknown): unknown => JSON.parse(JSON.stringify(tree), ownTerm);

/** A loaded file as a module states it: without the phrases and the kinds'
 * words, which the module holds as constants, and with each plant and each
 * break's words a tree. */
function asStated(file: DescriptionFile): unknown {
  const {
    phrases: _p,
    kindWords: _k,
    ...rest
  } = file as unknown as Record<string, unknown>;
  const stated = JSON.parse(JSON.stringify(rest), (key, v: unknown) => {
    if (typeof v !== "object" || v === null) return v;
    if (key === "breaks")
      return Object.fromEntries(
        Object.entries(v as Record<string, { look: string }>).map(([head, b]) => [
          head,
          { ...b, look: parseClause(b.look) },
        ]),
      );
    if (key !== "plant") return v;
    const { for: binders, conclude } = v as { for?: string; conclude?: string };
    return {
      ...(binders === undefined ? {} : { for: parseBinders(binders) }),
      ...(conclude === undefined ? {} : { conclude: parse(conclude) }),
    };
  });
  return plain(stated);
}

describe("a description written in TypeScript says what its YAML says", () => {
  it.each(Object.keys(modules).map(source))("%s", (path) => {
    const module = modules[path.replace(/^src\//, "../")];
    const from = path.replace(/\.ts$/, ".yaml");
    const stated = loaded.get(from) as DescriptionFile;
    expect(plain(module)).toEqual(asStated(stated));
    expect(compileSource(from, new Map(loaded).set(from, module))).toBe(
      compileSource(from, loaded),
    );
  });
});
