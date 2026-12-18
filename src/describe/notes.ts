/**
 * The comment a compiled module carries before a block, naming the line of
 * the description it came from and the formula as written. It is written as a
 * bare marker while the module is compiled, since the compiler reads the code
 * it has written for the names in it, and filled in at the end.
 */

import { originOf, position, textOf } from "./errors.ts";
import { children, type Expr } from "./expr.ts";

/** A formula of a block, by what it is: `techniques.forced.for`. */
export type Noted = readonly [label: string, node: object | null];

/** The most a comment's line holds. */
const WIDTH = 160;

const notes: string[][] = [];

/** The comment's line for `node`, where the loader registered it. It is one
 * line comment whatever the text holds: its spaces and breaks are collapsed. */
function lineOf([label, node]: Noted): string[] {
  const origin = node === null ? null : originOf(node);
  if (node === null || origin === null) return [];
  const found = position(origin);
  const at = found === null ? "" : `:${found.line}`;
  const text = textOf(node)?.replace(/\s+/g, " ").trim();
  const line = `// ${origin.source.file}${at} ${label}${text === undefined ? "" : `: ${text}`}`;
  return [line.length > WIDTH ? `${line.slice(0, WIDTH - 1)}…` : line];
}

/** The definitions the formulas `read` call, themselves or through one
 * another, in the order first met. */
export function readDefinitions(
  read: readonly (Expr | null)[],
  defs: ReadonlyMap<string, { readonly body: Expr }>,
): Noted[] {
  const met = new Set<string>();
  const walk = (e: Expr): void => {
    const called = e.k === "call" ? e.fn : e.k === "name" ? e.name : null;
    const def = called === null ? undefined : defs.get(called);
    if (def !== undefined && !met.has(called as string)) {
      met.add(called as string);
      walk(def.body);
    }
    for (const x of children(e)) walk(x);
  };
  for (const e of read) if (e !== null) walk(e);
  return [...met].map((name) => [`define.${name}`, defs.get(name)?.body ?? null]);
}

/** A marker to write where the comment over `parts` goes. */
export function noted(parts: readonly Noted[]): string {
  notes.push(parts.flatMap(lineOf));
  return `//~${notes.length - 1}`;
}

/** `module` with each marker replaced by its comment, at the marker's indent;
 * a block of no registered description is left with none. */
export function withNotes(module: string): string {
  return module.replace(/^([ \t]*)\/\/~(\d+)\n/gm, (_, indent: string, n: string) =>
    notes[Number(n)].map((line) => `${indent}${line}\n`).join(""),
  );
}
