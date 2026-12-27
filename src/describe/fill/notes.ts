/**
 * A fill board's candidate notes (`engine/fill/notes.ts`): whether it keeps
 * them, what the walk of the notes reads, and what a technique must say for
 * a step of the walk to be named.
 */

import {
  PART_STEPS,
  REPEAT_STEPS,
  WALK_STEPS,
  WHOLE_BOARD,
  walkStepsOf,
} from "../../engine/fill/walk-steps.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import { clauseOf } from "../compile-stated.ts";
import { concludes } from "../compile-technique.ts";
import { type Description, type DescriptionJson, noteMarkOf } from "../description.ts";
import { conjuncts, type Expr, names, type parse } from "../expr.ts";
import { probesRows } from "./row-score.ts";

/** The kinds whose moves the walk of notes makes itself: a placement's strikes
 * from its peers, and the singles. Their techniques need no words. */
const WALK_MAKES: ReadonlySet<string> = new Set([
  "peer.placed",
  "one.cell",
  "one.place",
]);

/**
 * Whether the board keeps notes, and the dealt partitions whose parts the
 * walk of the notes reads. Refuses a technique the walk cannot name a step
 * of, notes on a board of buttons, a strike on a board of numbers that
 * keeps none (a technique's, or a click's), hint notes on a board without them or whose notes are full,
 * and `full` on a mark that is no candidate notes.
 */
export function notesOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
): { notes: boolean; fullNotes: boolean; distinctParts: string[] } {
  const p = json.play;
  // Notes are typed, a key a value, so only a board of numbers keeps them.
  const mark = noteMarkOf(json);
  const notes = mark !== null;
  for (const [name, m] of Object.entries(json.marks ?? {}))
    if (m.full === true && name !== mark)
      throw new CompileError(`marks ${name}: full, and it is no candidate notes`);
  const fullNotes = mark !== null && json.marks?.[mark]?.full === true;
  if (fullNotes && p?.hintNotes !== undefined)
    throw new CompileError(
      "play hintNotes: the notes are full, so the hint never reads a square with none",
    );
  if (notes) for (const t of d.techniques) checkWalkNames(t, p, env);
  for (const t of d.techniques) checkShown(t, json, notes, env);
  if (notes && p?.numbers === undefined)
    throw new CompileError(
      "marks: candidate notes are a board of numbers', and play has no `numbers`",
    );
  if (!notes) checkNoNotes(json, d, env);
  const distinctParts = notes ? distinctPartsOf(json, env) : [];
  return { notes, fullNotes, distinctParts };
}

type Technique = Description["techniques"][number];

/** The walk of notes names a step by the arm that held, each a rung the
 * description gives the technique, or by its one rung: refuse technique `t`
 * where it cannot. */
function checkWalkNames(t: Technique, p: DescriptionJson["play"], env: Env): void {
  if (t.id.includes(".")) return;
  // A part played whole is written by the placement itself.
  if (t.on !== null && !WALK_MAKES.has(t.kind ?? "") && p?.whole === undefined)
    throw new CompileError(
      `${t.id}: run on ${t.on === "place" ? "placing" : "striking"}, which the walk of notes never runs, so no hint would take its step: state it as a rung`,
    );
  if (t.says === null) {
    const makes =
      concludes(t.conclude, "place", env) || concludes(t.conclude, "strike", env);
    if (makes && !WALK_MAKES.has(t.kind ?? ""))
      throw new CompileError(
        `${t.id}: states no says, and the walk of notes has no words for its step`,
      );
    return;
  }
  const arms = t.says.variants.flatMap((v) => (v.name === null ? [] : [v.name]));
  if (arms.length === 0 && t.rungs.length > 1)
    throw new CompileError(
      `${t.id}: its steps are recorded under one rung, and it has ${t.rungs.length}: arms named for them choose`,
    );
  for (const arm of arms)
    if (t.rungs.length > 0 && !t.rungs.includes(arm))
      throw new CompileError(
        `${t.id}: a step of arm ${arm} is no rung of the technique's (${t.rungs.join(", ")})`,
      );
}

/** Refuse technique `t` saying a shown value or a shown whole where the
 * board keeps no notes, and a shown whole where a value it places rules
 * others out. */
function checkShown(
  t: Technique,
  json: DescriptionJson,
  notes: boolean,
  env: Env,
): void {
  if (!notes && t.says?.byValue === true)
    throw new CompileError(`${t.id}: says shown value, and the board keeps no notes`);
  if (t.says?.whole !== true) return;
  if (!notes)
    throw new CompileError(`${t.id}: says shown whole, and the board keeps no notes`);
  // One move places the values, and culls nothing they rule out.
  if ((json.space?.units ?? []).length > 0 || concludes(t.conclude, "strike", env))
    throw new CompileError(
      `${t.id}: says shown whole, and a value it places rules others out: a step placing them at once is a board's whose units are none, and whose technique only places`,
    );
}

/** Refuse what reads or shows notes on a board that keeps none. */
function checkNoNotes(json: DescriptionJson, d: Description, env: Env): void {
  const p = json.play;
  // A board of numbers with no notes shows no strike, so a technique that only
  // strikes is made and never said: the walk takes its firing and shows no
  // step (`stepGroups`), and words for one would never be read. What it rules
  // out, a player has to find by looking, as they do the numbers.
  if (p?.numbers !== undefined)
    for (const t of d.techniques)
      if (
        t.on === null &&
        t.says !== null &&
        concludes(t.conclude, "strike", env) &&
        !concludes(t.conclude, "place", env)
      )
        throw new CompileError(
          `technique ${t.id}: it states says and only strikes, and a board of numbers shows a strike only in notes \`marks\` declares`,
        );
  if (typeof p?.click === "object" && p.click.strike !== undefined)
    throw new CompileError(
      "play click strike: it strikes a note, and `marks` declares none",
    );
  if (p?.hintNotes !== undefined)
    throw new CompileError(
      "play hintNotes: the hint reads notes, and `marks` declares none",
    );
}

/**
 * The dealt partitions a rule holds distinct, each stated as `forall r in P:
 * distinct(value(c) over c in cells(r))`: the walk of the notes reads a
 * value's places in each part, as in a row. A partition whose rule says more
 * (a cage's sum) is no such region, and is not listed. The whole board, held
 * distinct as `distinct(value(c) over c in cells)`, is the part `WHOLE_BOARD`.
 */
function distinctPartsOf(json: DescriptionJson, env: Env): string[] {
  const answer = Object.keys(json.answer);
  const parts = new Set<string>();
  /** Whether `t` is an answer read at the binder `c` alone. */
  const valueAt = (t: ReturnType<typeof parse> | null, c: string): boolean =>
    t !== null &&
    t.k === "call" &&
    answer.includes(t.fn) &&
    t.args.length === 1 &&
    t.args[0].k === "name" &&
    t.args[0].name === c;
  for (const src of [...(json.shape ?? []), ...Object.values(json.rules ?? {})]) {
    const e = src;
    if (
      e.k === "agg" &&
      e.fn === "distinct" &&
      e.where === null &&
      e.binders.length === 1 &&
      e.binders[0].kind === "in" &&
      e.binders[0].where === null &&
      e.binders[0].of.k === "name" &&
      e.binders[0].of.name === "cells" &&
      valueAt(e.term, e.binders[0].name)
    ) {
      parts.add(WHOLE_BOARD);
      continue;
    }
    if (e.k !== "quant" || e.q !== "forall" || e.binders.length !== 1) continue;
    const [r] = e.binders;
    if (r.kind !== "in" || r.where !== null || r.of.k !== "name") continue;
    if (!env.regions.has(r.of.name)) continue;
    const b = e.body;
    if (b.k !== "agg" || b.fn !== "distinct" || b.where !== null) continue;
    if (b.binders.length !== 1) continue;
    const [c] = b.binders;
    const over = c.of;
    if (c.kind !== "in" || c.where !== null || over.k !== "call") continue;
    if (over.fn !== "cells" || over.args.length !== 1) continue;
    const [of] = over.args;
    if (of.k !== "name" || of.name !== r.name) continue;
    if (!valueAt(b.term, c.name)) continue;
    parts.add(r.of.name);
  }
  return [...parts];
}

const isName = (e: Expr, name: string): boolean => e.k === "name" && e.name === name;

/** The partition `e` reads the part of `c` in, `area(c)`; `null` where it is
 * none of the dealt `regions`. */
const partOf = (e: Expr, c: string, env: Env): string | null =>
  e.k === "call" && e.args.length === 1 && isName(e.args[0], c) && env.regions.has(e.fn)
    ? e.fn
    : null;

/** The partition whose parts the placing technique `t` strikes a placed value
 * from, and from nowhere else: its peers are `p in cells where area(p) =
 * area(c)`, or `p in cells(area(c))`. `null` where they are any others. */
function sharedPartOf(t: Technique, env: Env): string | null {
  const [group] = t.binders;
  const peer = t.binders[t.binders.length - 1];
  if (t.kind !== "peer.placed" || peer.kind !== "in" || group.kind !== "in")
    return null;
  const [c, p] = [group.name, peer.name];
  const parts: string[] = [];
  if (peer.of.k === "call" && peer.of.fn === "cells" && peer.of.args.length === 1) {
    const part = partOf(peer.of.args[0], c, env);
    if (part === null) return null;
    parts.push(part);
  } else if (!isName(peer.of, "cells")) return null;
  for (const e of peer.where === null ? [] : conjuncts(peer.where)) {
    if (e.k === "bin" && e.op === "!=" && isName(e.a, p) && isName(e.b, c)) continue;
    const part = e.k === "bin" && e.op === "=" ? partOf(e.a, p, env) : null;
    if (part === null || e.k !== "bin" || partOf(e.b, c, env) !== part) return null;
    parts.push(part);
  }
  return parts.length === 1 ? parts[0] : null;
}

/** A partition whose parts a placed value is struck from, with the variation
 * that adds the technique striking it. */
interface SharedPart {
  readonly name: string;
  readonly variation?: string;
}

/** The partitions whose parts the board's placing techniques strike a placed
 * value from, each with the variation that adds the technique, and why the
 * walk cannot say how far a placed value reaches by naming its regions, or
 * `null` where it can. */
function placedReach(
  json: DescriptionJson,
  d: Description,
  env: Env,
  distinctParts: readonly string[],
): { sharedParts: SharedPart[]; unsaid: string | null } {
  const sharedParts: SharedPart[] = [];
  let unsaid: string | null = distinctParts.includes(WHOLE_BOARD)
    ? "the whole board holds a value once"
    : null;
  for (const t of d.techniques) {
    if (t.on !== "place" || t.id === "latin.placed") continue;
    const name = sharedPartOf(t, env);
    if (name === null) {
      unsaid ??= `${t.id} strikes a placed value from cells that are no region`;
      continue;
    }
    const by = Object.entries(json.variations ?? {}).find(([, v]) =>
      v.add?.techniques?.some((x) => !("use" in x) && x.id === t.id),
    );
    sharedParts.push({ name, ...(by === undefined ? {} : { variation: by[0] }) });
  }
  // "Every other arrow" would claim a square's area holds one it never could.
  const domain = json.answer?.value?.domain;
  const reaches =
    d.json.space.units.length + distinctParts.length + sharedParts.length > 0;
  if (reaches && domain !== undefined && names(domain, "c"))
    unsaid ??= "what a cell may hold differs from cell to cell";
  return { sharedParts, unsaid };
}

/**
 * Holds a board of notes to the regions its walk reads: its units (rows,
 * columns, diagonals and the partition among them) and the parts of
 * partitions its rules hold distinct. The walk names the regions a placed
 * value may not repeat in itself; where its reach is no list of regions
 * (ABCD's neighbors), `unsaid` says why, and the
 * description words the walk's steps that say how far (`WALK_STEPS`), each
 * over the terms the walk supplies and the board's sizes; and where a unit
 * holds a value more than once, the step its cull says (`REPEAT_STEPS`).
 * Notes dealt full leave no cell unnoted, so their walk has no step about one.
 * Returns the partitions the walk names beside the units.
 */
export function checkWalkSteps(
  json: DescriptionJson,
  d: Description,
  env: Env,
  {
    distinctParts,
    fullNotes,
  }: { readonly distinctParts: readonly string[]; readonly fullNotes: boolean },
): readonly SharedPart[] {
  const { sharedParts, unsaid } = placedReach(json, d, env, distinctParts);
  // Notes beside rows are dealt full too, and see no value placed, so their
  // walk has no step about an unnoted cell or a note to clean.
  const dealtFull = fullNotes || probesRows(json);
  const walkSteps = walkStepsOf(dealtFull);
  const sizes = Object.keys(json.sizes ?? {}).filter((s) => s !== "w" && s !== "h");
  // A variation the player switches on is a flag by its name: Solo's X adds
  // the diagonals to how far a placed value reaches.
  const flags = Object.entries(json.settings ?? {})
    .filter(([, s]) => s.gives === "variation")
    .map(([id]) => id);
  const check = (
    table: Readonly<Record<string, Readonly<Record<string, string>>>>,
    why: string,
    marks: readonly string[],
  ): void => {
    for (const [id, supplied] of Object.entries(table))
      checkWalkStep(d, id, supplied, why, marks, { sizes, flags });
  };
  if (unsaid !== null) check(walkSteps, unsaid, []);
  else
    for (const id of Object.keys(WALK_STEPS))
      if (d.steps.some((s) => s.id === id))
        throw new CompileError(
          `steps ${id}: the walk says it by the regions a placed value may not repeat in`,
        );
  if (json.answer?.value?.repeat !== undefined)
    check(REPEAT_STEPS, "a unit holds a value more than once", ["outline"]);
  // Optional: worded only where a part's hidden single needs its own reason.
  if (distinctParts.length > 0 && d.steps.some((s) => s.id === "hiddenSingle"))
    check(PART_STEPS, "a part is worded", ["stripes"]);
  refuseUnspokenSteps(d, walkSteps, distinctParts.length > 0, dealtFull);
  return unsaid === null ? sharedParts : [];
}

/** Refuses a step the walk never speaks: it reads the `walkSteps`, a repeated
 * value's cull, and in a board of `parts` a part's hidden single. */
function refuseUnspokenSteps(
  d: Description,
  walkSteps: Readonly<Record<string, unknown>>,
  parts: boolean,
  dealtFull: boolean,
): void {
  // The walk speaks every other step in the engine's words (its singles are
  // the Latin library's), so a step worded under another name is words the
  // player never sees.
  const spokenBy = new Set(
    d.steps.flatMap((s) => s.terms.flatMap((t) => clauseOf(t.kind) ?? [])),
  );
  for (const s of d.steps)
    if (
      !Object.hasOwn(walkSteps, s.id) &&
      !Object.hasOwn(REPEAT_STEPS, s.id) &&
      !(parts && Object.hasOwn(PART_STEPS, s.id)) &&
      !spokenBy.has(s.id)
    )
      throw new CompileError(
        `steps ${s.id}: the walk reads no step of that name${dealtFull && Object.hasOwn(WALK_STEPS, s.id) ? " where the notes are full" : ""}, and speaks it in the engine's words (it reads ${[...Object.keys(walkSteps), ...Object.keys(REPEAT_STEPS), ...(parts ? Object.keys(PART_STEPS) : [])].join(", ")})`,
      );
}

/** Holds the description's step `id` to the terms the walk `supplied` it
 * beside the sizes and the variations' flags, and to the roles of `marks`,
 * each of a cell, where it is required because `why`. */
function checkWalkStep(
  d: Description,
  id: string,
  supplied: Readonly<Record<string, string>>,
  why: string,
  marks: readonly string[],
  board: { readonly sizes: readonly string[]; readonly flags: readonly string[] },
): void {
  const { sizes, flags } = board;
  const step = d.steps.find((s) => s.id === id);
  if (step === undefined)
    throw new CompileError(`steps: ${id} is unworded, and ${why}`);
  if (step.ring !== "cell")
    throw new CompileError(`steps ${id}: the walk rings a cell`);
  for (const m of step.marks)
    if (!marks.includes(m.role) || m.sort !== "cell")
      throw new CompileError(
        `steps ${id}: the walk marks ${marks.length === 0 ? "nothing" : `a cell, as ${marks.join(", ")}`}`,
      );
  for (const t of step.terms) {
    const kind = Object.hasOwn(supplied, t.name)
      ? supplied[t.name]
      : sizes.includes(t.name)
        ? "number"
        : flags.includes(t.name)
          ? "flag"
          : null;
    if (kind === null)
      throw new CompileError(
        `steps ${id}: the walk supplies no term ${t.name} (${[...Object.keys(supplied), ...sizes, ...flags].join(", ")})`,
      );
    if (t.kind !== kind)
      throw new CompileError(`steps ${id}: term ${t.name} is a ${kind}`);
  }
}
