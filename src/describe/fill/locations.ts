/**
 * Where a fill game's clues sit, as the compiler reads them: the elements
 * each kind's clues are dealt at (`engine/fill/game-id.ts`'s `Universe`),
 * and how the clues at each place are drawn, at a corner and a part with a
 * sign (`engine/fill/discs.ts`), at a point on a disc there as at a corner, at an edge in its gap
 * (`engine/fill/gaps.ts`), and at a line or a slot in the margins
 * (`engine/fill/slots.ts`, `engine/fill/value-margin.ts`).
 */

import { entryOf } from "../../engine/contract/entry-of.ts";
import { needAt } from "../../engine/contract/need.ts";
import type { FillRecords } from "../../engine/fill/game-id.ts";
import { EDGE_PAINTERS } from "../../engine/render/pieces/edge.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import { kindsRead } from "../compile-terms.ts";
import {
  type Description,
  type DescriptionJson,
  type PlayJson,
  spelledKindsOf,
  tallyKindOf,
} from "../description.ts";
import type { Expr } from "../expr.ts";
import { isElement, valuesOf } from "./values.ts";

/** The elements a clue may sit at, as the description names them. */
export const UNIVERSE: Readonly<Partial<Record<string, string>>> = {
  cell: "cells",
  line: "lines",
  edge: "edges",
  slot: "slots",
  corner: "corners",
  point: "points",
  center: "centers",
  face: "faces",
};

/** The elements each kind the deal deals sits at, by kind: a clue a fill
 * game deals sits at a cell, a line, a slot beyond a line's end, an edge, a
 * corner or a dealt partition's part, or is a clue at the board of records
 * the answer derives; the tally, the params' clue at the board, is none it
 * deals. */
export function universesOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
): Record<string, string> {
  return Object.fromEntries(
    [...d.clueKinds]
      .filter(([k]) => k !== tallyKindOf(json) && !(k in spelledKindsOf(json)))
      .map(([k, c]) => {
        const u = env.regions.has(c.at)
          ? "parts"
          : c.at === "board"
            ? "board"
            : UNIVERSE[c.at];
        if (u === undefined)
          throw new CompileError(
            `clue ${k}: a fill game's clue sits at a cell, a line, a slot, an edge, a corner, a point, a center or a part`,
          );
        return [k, u];
      }),
  );
}

/** The deal's `records`, the records each clue at the board the deal derives
 * may hold: every value of every field but the last, the first field's
 * slowest, each field's values a `range` of numbers. */
export function recordsOfKinds(
  d: Description,
  universes: Record<string, string>,
  measured: (e: Expr) => Expr,
  bound: ReadonlySet<string> = new Set(),
  rowed: ReadonlySet<string> = new Set(),
): { records?: Record<string, FillRecords> } {
  const out: Record<string, FillRecords> = {};
  for (const [k, c] of d.clueKinds) {
    // A tally and a spelled kind are no kind of the deal's.
    // Nor is a kind the player's rows are kept in, which no ID writes.
    if (universes[k] !== "board" || rowed.has(k)) continue;
    const fields = [...c.fields];
    // Records read a binding are as many as the board deals: one list
    // field, each member a digit, as the ID writes it.
    if (bound.has(k)) {
      const [only, ...more] = fields;
      const r = only?.[1].list === true ? measured(only[1].value) : null;
      const [lo, hi] = r?.k === "call" && r.fn === "range" ? r.args : [];
      if (more.length > 0 || lo?.k !== "num" || hi?.k !== "num" || lo.v < 0 || hi.v > 9)
        throw new CompileError(
          `clue ${k}: records the deal reads a binding are one list field of digits, a range within 0 to 9`,
        );
      out[k] = { fields: [only[0]], keys: [], bound: { least: lo.v, most: hi.v } };
      continue;
    }
    let keys: number[][] = [[]];
    for (const [f, x] of fields.slice(0, -1)) {
      const r = measured(x.value);
      const [lo, hi] = r.k === "call" && r.fn === "range" ? r.args : [];
      if (lo?.k !== "num" || hi?.k !== "num")
        throw new CompileError(
          `clue ${k} ${f}: a clue at the board the deal derives keys its records by a range of numbers`,
        );
      keys = keys.flatMap((t) =>
        Array.from({ length: hi.v - lo.v + 1 }, (_, i) => [...t, lo.v + i]),
      );
    }
    out[k] = { fields: fields.map(([f]) => f), keys };
  }
  return Object.keys(out).length === 0 ? {} : { records: out };
}

/** The deal's `partsOf`, the partition each kind at parts sits at, where
 * any kind does. */
export function partsOfKinds(
  d: Description,
  universes: Record<string, string>,
): { partsOf?: Record<string, string> } {
  const partsOf = Object.fromEntries(
    [...d.clueKinds]
      .filter(([k]) => universes[k] === "parts")
      .map(([k, c]) => [k, c.at]),
  );
  return Object.keys(partsOf).length === 0 ? {} : { partsOf };
}

/**
 * Refuses `play.signs` that leave a clue undrawn or name one not drawn with
 * a sign. A clue at a part is drawn at its first cell, with its sign where
 * it has one (Solo's Killer totals have none), on a board of numbers, whose
 * cells hold no number of their own; one at a corner on a disc where its
 * cells meet, with its sign. A list is a word a value, from the least, of a
 * range the sizes do not move.
 */
export function checkSigns(p: PlayJson, d: Description, env: Env): void {
  const signed = (at: string): boolean => env.regions.has(at) || at === "corner";
  for (const [k, c] of d.clueKinds) {
    if (env.regions.has(c.at) && p.numbers === undefined)
      throw new CompileError(`clue ${k}: a clue at a part, on a board of buttons`);
    if (c.at === "corner" && p.signs?.[k] === undefined)
      throw new CompileError(
        `clue ${k}: a clue at a corner, and no sign in play signs`,
      );
  }
  for (const [k, sign] of Object.entries(p.signs ?? {})) {
    if (!signed(d.clueKinds.get(k)?.at ?? ""))
      throw new CompileError(`play signs: ${k} is no clue kind at a part or a corner`);
    if (p.numbers === undefined)
      throw new CompileError(
        "play signs: a clue drawn with a sign on a board of buttons",
      );
    if (typeof sign === "string") continue;
    const [lo, hi] = valuesOf(d, k) ?? [0, -1];
    if (sign.length !== hi - lo + 1)
      throw new CompileError(
        `play signs: ${k}'s words, a value each, and its values are not ${sign.length} fixed numbers`,
      );
  }
}

/** Refuses a clue at an edge that nothing draws, which `play.gaps` does in
 * the gap between its cells and `play.walls` as the wall it reads, and a painter of a clue
 * valued otherwise than it draws. */
export function checkGaps(p: PlayJson, d: Description, env: Env): void {
  const walled =
    p.walls === undefined ? new Set<string>() : kindsRead(p.walls, env.defs);
  for (const [k, c] of d.clueKinds)
    if (
      c.at === "edge" &&
      p.gaps?.[k] === undefined &&
      !walled.has(k) &&
      // A board numbered along one path draws its links itself.
      p.sequence?.links?.clue !== k &&
      // A board of turned pieces draws its walls itself.
      p.turns?.wall !== k
    )
      throw new CompileError(
        `clue ${k}: a clue at an edge, and no painter in play gaps and no wall in play walls`,
      );
  for (const [k, painter] of Object.entries(p.gaps ?? {})) {
    if (d.clueKinds.get(k)?.at !== "edge")
      throw new CompileError(`play gaps: ${k} is no clue kind at an edge`);
    const of = entryOf(EDGE_PAINTERS, painter)?.of;
    if (of === undefined)
      throw new CompileError(`play gaps: no edge painter ${painter}`);
    if ((of === "end") !== isElement(env, k))
      throw new CompileError(
        `play gaps: ${painter} draws a clue valued ${of === "end" ? "one of its ends" : "a number"}, and ${k} is not`,
      );
  }
}

/** `lineClues`, `slotClues`, `lineLists` and `valueMargins`, the kinds
 * drawn in the margins. A clue at a slot is refused beside a line's, which
 * the same margins draw; a line's clue one a value beside a list or the
 * lines' labels (`labeled`), which take the margin before the lines' start
 * it is drawn in. */
export function marginsOf(d: Description, env: Env, labeled: boolean): string[] {
  const atLines = [...d.clueKinds].filter(([, c]) => c.at === "line").map(([k]) => k);
  const kindOf = (k: string) => needAt(env.clues, k, "the clue kind");
  const lineClues = atLines.filter((k) => !kindOf(k).list && !kindOf(k).per);
  const lineLists = atLines.filter((k) => kindOf(k).list);
  const valueMargins = atLines.filter((k) => kindOf(k).per);
  const slotClues = [...d.clueKinds].filter(([, c]) => c.at === "slot").map(([k]) => k);
  if (slotClues.length > 0 && atLines.length > 0)
    throw new CompileError(
      `clue ${slotClues[0]}: a clue at a slot is drawn in the margins, where a line's clue is`,
    );
  if (valueMargins.length > 0 && (lineLists.length > 0 || labeled))
    throw new CompileError(
      `clue ${valueMargins[0]}: a clue one a value is drawn before the lines' start, where a list or a label is`,
    );
  return [
    "",
    "/** The clue kinds at lines, drawn past each line's end. */",
    `export const lineClues = ${JSON.stringify(lineClues)} as const;`,
    ...(slotClues.length === 0
      ? []
      : [
          "",
          "/** The clue kinds at slots, each drawn in the margin beyond its line's end. */",
          `export const slotClues = ${JSON.stringify(slotClues)} as const;`,
        ]),
    ...(lineLists.length === 0
      ? []
      : [
          "",
          "/** The list kinds at lines, each list drawn stacked before its line's start. */",
          `export const lineLists = ${JSON.stringify(lineLists)} as const;`,
        ]),
    ...(valueMargins.length === 0
      ? []
      : [
          "",
          "/** The clue kinds at lines one a value, each line's drawn before its start, a tile a value. */",
          `export const valueMargins = ${JSON.stringify(valueMargins)} as const;`,
        ]),
  ];
}
