/**
 * A game's test data, `<game>.cases.yaml` beside its description, and the
 * engine's check of each case: what a born game ships in place of a test file
 * (the `testing` spec's "A born game's tests are data the engine reads").
 * The file is read here and nowhere else; `guards/born-game-cases.test.ts`
 * runs it for every game born from its description.
 *
 * Every section is optional:
 *
 * - `values`: names for the game's cell values, so a case writes `shaded`
 *   where the board holds 1. A name stands for its number anywhere in a
 *   case's moves and in an array it expects.
 * - `hint`: the pinned positions `describeHintPins` takes (`params`, `seeds`,
 *   `unreached`, `pins`), and `kinds`, each a step shape ({@link KindShape}).
 *   `npm run hint-scan -- <the cases file>` writes `pins`.
 * - `tiers`: `absent` and `dealt`, the cells `describeAbsentTiers` and
 *   `describeDealtTiers` take. An absent cell written
 *   `{ cell, exhaustive: true }` is shown absent over every answer of its
 *   size in place of the generator's tries, with `unfinished` the count of
 *   those no lower tier finishes (`every-answer.ts`).
 * - `wins`: params of a board whose answer is a listed word. The hint,
 *   followed from its first step, wins a spread of the list's answers on
 *   each run, and every one of them in the slow tier.
 * - `ids`: a game ID, what it opens as (`opens`, the params the midend then
 *   holds, or `refused`), what its desc reads as (`holds`), refused or
 *   not, and whether the desc is written back byte for byte (`writesBack`).
 * - `params`: a params string read, with what it is written back as
 *   (`full`, `brief`), its menu `label`, and whether it is `refused` when a
 *   board is to be dealt (or read at all) or `loads` when one arrives with
 *   its desc. `wide: true` says the board draws wider than tall because of
 *   what it is, with why no taller board is the same puzzle in a comment.
 * - `positions`: a game ID, `moves` played on it and `solve` after them, and
 *   what the engine reports there: `status`, `text`, `statusbar`, `breaks`
 *   (the rules the live errors name), `mistakes` (what Check & Save
 *   counts), the hint's `steps` (from the first, or each at the `step` it
 *   names), `within` (how many moves finish the board at most, each the first
 *   of a hint asked afresh, so where it is the least there are, each is one
 *   move nearer), `undo` (the words a dead end refuses the hint with,
 *   `says`, and the cells they `outlines`), `holds`, `brings` (what the last
 *   move's placement rules out, `Game.rulesOut`), `draws` (ops counted by
 *   shape and color: a role, or one of the collection's colors) and
 *   `circled` (the text inside each circle the hint draws), the frame drawn
 *   under the `preferences` given, and with the hint shown where it says
 *   `showHint`. One that says `slow: true` runs in the slow tier alone
 *   (`slow.ts`), and the file says what checks the rest on every commit.
 * - `input`: a game ID, `moves` played on it, the `cursor` it starts on,
 *   and `events` sent in turn (`input-cases.ts`), each a `key` by name or a
 *   `press`, `drag`, `release` or `click` at a cell or the `margin`, and
 *   what holds once it is sent: `values`, `holds`, `cursor`, `returns` and
 *   `preferences`. An entry with no event says what holds as it stands.
 * - `wordings`: a technique's stated wording, or a planning game's step's,
 *   rendered from `terms`, on cells
 *   numbered on a grid `width` wide (`ring`, and `marks` by role), the
 *   values it crosses out (`struck`), and what it `says`, in the
 *   description's nouns: for a wording no walk reaches.
 *
 * A message expected is written whole, as `/a pattern/`, or as the name of a
 * refusal constant (`DESC_NOT_UNIQUE`). An expectation the engine wrote,
 * rather than one known apart from it, says `recorded: true`.
 *
 * Dev/test-only; never imported by production code.
 */

import { describe, expect, it } from "vitest";
import {
  isMap,
  isNode,
  isScalar,
  isSeq,
  LineCounter,
  type Node,
  parseDocument,
} from "yaml";
import * as collection from "../color/colors.ts";
import { INK } from "../color/palette.ts";
import * as roles from "../color/roles.ts";
import * as descErrors from "../contract/desc-error.ts";
import { loadDesc, readBoard } from "../contract/desc-error.ts";
import type { HintStep } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, ConfigValues, Point } from "../contract/types.ts";
import {
  boardSizeOf,
  type FillBoard,
  type FillModule,
  spaceOf,
} from "../fill/board.ts";
import { encodeDesc } from "../fill/desc.ts";
import type { FillDeal } from "../fill/game-id.ts";
import { type FillHintModule, pairPieces } from "../fill/hint.ts";
import { writeTiling } from "../fill/tessellation.ts";
import { describeParams } from "../game-id/param-label.ts";
import { paramsError, UnreadableParams } from "../game-id/params.ts";
import { statedSentence } from "../hint/stated.ts";
import type { Voice } from "../hint/step-voice.ts";
import { targetOf } from "../midend/hint-target.ts";
import { Midend } from "../midend/midend.ts";
import { statusWords } from "../midend/status-line.ts";
import type { PositionState } from "../position/board.ts";
import { type ColorsDraw, colorWordOf } from "../position/colors-draw.ts";

const colored = (draw: object): draw is ColorsDraw => "colors" in draw;

import { encodePosition, type PositionSegment } from "../position/desc.ts";
import type { Layers } from "../position/position-runtime.ts";
import { describeAbsentTiers, describeDealtTiers } from "./absent-tiers.ts";
import { holdsDiffers } from "./case-fields.ts";
import type { AnyGame } from "./enrollment.ts";
import { everyAnswer, followEveryAnswer } from "./every-answer.ts";
import { deadEndBindingDefects } from "./hint-binding.ts";
import { describeHintPins, type HintKind } from "./hint-positions.ts";
import {
  checkInput,
  type InputCase,
  type InputEvent,
  type InputStep,
  keyButton,
  POINTER,
} from "./input-cases.ts";
import { walkHint } from "./plan-walk.ts";
import type { DrawOp } from "./recording-drawing.ts";
import { renderScenario } from "./render-scenario.ts";
import { itSlow, seedBudget } from "./slow.ts";

/** A message as a case expects it. */
export type Said =
  | { readonly exact: string }
  | { readonly pattern: RegExp }
  | { readonly constant: string; readonly text: string };

/** Where a case is written, for its test's name and its failure. */
export interface At {
  readonly line: number;
}

/** A hint step as a kind or an expectation names it: its rung, the cells
 * and values it sets, whether it only marks, and what it says. */
export interface StepShape {
  readonly rung?: string;
  /** The step's `set` as written, or `false` for a step that sets nothing. */
  readonly set?: readonly number[] | false;
  /** A value some set cell takes. */
  readonly sets?: number;
  /** Whether the step marks something. */
  readonly marks?: boolean;
  readonly says?: Said;
}

/** A step of a plan expected, and which step it is, counted from 1. */
export type PlanStep = StepShape & { readonly step: number };

/** A further kind of hint position, by its step's shape. */
export type KindShape = StepShape & {
  /** Held by any step of the plan, not only its first. */
  readonly leg?: boolean;
};

export interface HintCases extends At {
  readonly params: readonly Record<string, unknown>[];
  readonly seeds: number | null;
  readonly unreached: Readonly<Record<string, string>>;
  readonly kinds: Readonly<Record<string, KindShape>>;
  readonly pins: Readonly<Record<string, string | { id: string; moves: unknown[] }>>;
}

export interface IdCase extends At {
  readonly id: string;
  readonly opens: string | null;
  readonly refused: Said | null;
  readonly holds: Readonly<Record<string, unknown>>;
  /** Whether the desc is written back byte for byte. */
  readonly writesBack: boolean;
  readonly recorded: boolean;
}

export interface ParamsCase extends At {
  readonly read: string;
  readonly full: string | null;
  readonly brief: string | null;
  readonly label: string | null;
  /** The refusal when a board is to be dealt; `false`, accepted. */
  readonly refused: Said | false | null;
  /** Whether a board that arrives with its desc loads at these params. */
  readonly loads: boolean | null;
  /** Whether these params draw wider than tall because of what the board is;
   * `guards/orientation.test.ts` holds it to what is drawn. */
  readonly wide: boolean;
}

/** A count of ops: a number, or `> n`. */
export type Count = { readonly exactly: number } | { readonly over: number };

export interface PositionCase extends At {
  readonly id: string;
  readonly moves: readonly unknown[];
  readonly solve: boolean;
  readonly status: string | null;
  /** The text written, `null` where the game writes none; absent, not
   * checked. */
  readonly text?: string | null;
  /** The status bar's words, `null` where the game shows none; absent, not
   * checked. */
  readonly statusbar?: string | null;
  readonly breaks: readonly string[] | null;
  readonly mistakes: number | null;
  readonly steps: readonly PlanStep[] | null;
  /** The most moves that finish the board, each the first step of a hint
   * asked afresh. */
  readonly within: number | null;
  /** The words the hint refuses with where the game proves no line finishes
   * (`NoSolutionProof.noSolution`), and the cells they outline, in reading order. */
  readonly undo: { readonly says: Said; readonly outlines: readonly number[] } | null;
  /** Whether the case runs in the slow tier alone. */
  readonly slow: boolean;
  readonly holds: Readonly<Record<string, unknown>>;
  /** What the last of `moves` brings (`Game.rulesOut`), `null` for nothing;
   * absent, not checked. */
  readonly brings?: unknown;
  /** By `<op> <color role>`, as `polygon error`, or `<op> any` for every op
   * of the shape, whatever its color: a piece in the game's own colors. */
  readonly draws: Readonly<Record<string, Count>>;
  /** The preferences the frame is drawn under, keyed as the Preferences
   * dialog keys them. */
  readonly preferences: ConfigValues;
  /** Whether the frame `draws` counts is drawn with the hint shown. */
  readonly showHint: boolean;
  /** The text drawn at the center of each unfilled circle, sorted: what the
   * hint circles, where it circles a number. Read with the hint shown. */
  readonly circled: readonly string[] | null;
  readonly recorded: boolean;
}

/** A technique's stated wording rendered from terms, for a wording no walk
 * reaches. Its cells are numbered on a grid `width` wide. */
export interface WordingCase extends At {
  readonly technique: string;
  /** Which of the technique's step wordings, from 0. */
  readonly wording: number;
  readonly width: number;
  readonly ring: readonly number[];
  /** The cells each other role marks, by role. */
  readonly marks: Readonly<Record<string, readonly number[]>>;
  readonly terms: Readonly<Record<string, number | boolean>>;
  /** The values the step crosses out, which `{struck}` and `{struckOr}` say. */
  readonly struck: readonly number[];
  readonly says: Said;
}

/** A size refused a tier. Where `every` is given its absence is shown over
 * every answer of the size ({@link everyAnswer}) in place of the
 * generator's tries, and `unfinished` is how many of them no lower tier
 * finishes, where the file states it. */
export interface AbsentCell {
  readonly cell: string;
  readonly every: { readonly unfinished: number | null } | null;
  readonly line: number;
}

/** Params whose every listed answer the hint is to win. */
export interface WinsCase extends At {
  readonly cell: string;
}

export interface GameCases {
  readonly path: string;
  readonly values: Readonly<Record<string, number>>;
  readonly hint: HintCases | null;
  readonly tiers: {
    readonly absent: readonly AbsentCell[];
    readonly dealt: readonly string[];
  };
  readonly wins: readonly WinsCase[];
  readonly ids: readonly IdCase[];
  readonly params: readonly ParamsCase[];
  readonly positions: readonly PositionCase[];
  readonly input: readonly InputCase[];
  readonly wordings: readonly WordingCase[];
}

/** Where the cases of the description at `source` are. */
export const casesPath = (source: string): string => {
  if (!source.endsWith(".description.yaml"))
    throw new Error(`${source} is not a description`);
  return source.replace(/\.description\.yaml$/, ".cases.yaml");
};

/** The refusal constants a case may name, by name. */
const CONSTANTS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(descErrors).flatMap(([name, v]) =>
    /^DESC_[A-Z_]+$/.test(name) && typeof v === "string" ? [[name, v]] : [],
  ),
);

/** The color roles a `draws` key may name, by the name after `COL_`. */
const COLORS: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(roles).flatMap(([k, v]) =>
    k.startsWith("COL_") && typeof v === "number"
      ? [[k.slice(4).toLowerCase().replaceAll("_", "-"), v]]
      : [],
  ),
);

/** The collection's colors a `draws` key may name instead (`yellow-wash`),
 * for a surface a game paints in one with no role: matched by the palette
 * slot holding that very color. The board's ink is one of them. */
const NAMED: Readonly<Record<string, Color>> = Object.fromEntries(
  Object.entries({ ...collection, INK }).flatMap(([k, v]) =>
    /^[A-Z_]+$/.test(k) &&
    Array.isArray(v) &&
    v.length === 3 &&
    v.every(Number.isFinite)
      ? [[k.toLowerCase().replaceAll("_", "-"), v]]
      : [],
  ),
);

const SECTIONS = [
  "values",
  "hint",
  "tiers",
  "wins",
  "ids",
  "params",
  "positions",
  "input",
  "wordings",
] as const;

/** A cases file as it is read: its path, where each node's line is, and the
 * value names it declares. */
interface CaseReader {
  readonly path: string;
  readonly lines: LineCounter;
  readonly values: Record<string, number>;
}

/** Read `text`, the cases file at `path`. A malformed entry throws, naming
 * the file and the line. */
export function parseGameCases(text: string, path: string): GameCases {
  const lines = new LineCounter();
  const doc = parseDocument(text, {
    version: "1.2",
    schema: "core",
    uniqueKeys: true,
    lineCounter: lines,
  });
  if (doc.errors.length > 0) throw new Error(`${path}: ${doc.errors[0].message}`);
  const r: CaseReader = { path, lines, values: {} };
  const top = entries(r, doc.contents, path, SECTIONS);
  for (const [name, node] of entries(r, top.get("values"), "values", null))
    r.values[name] = num(r, node, `values.${name}`);
  const { values } = r;
  const hintNode = top.get("hint");
  const hint = hintNode === undefined ? null : hintCases(r, hintNode);
  const tiers = tierCases(r, top.get("tiers"));
  const ids = items(r, top.get("ids"), "ids").map((node, i) =>
    idCase(r, node, `ids[${i}]`),
  );
  const params = items(r, top.get("params"), "params").map((node, i) =>
    paramsCase(r, node, `params[${i}]`),
  );
  const positions = items(r, top.get("positions"), "positions").map((node, i) =>
    positionCase(r, node, `positions[${i}]`),
  );
  const wordings = items(r, top.get("wordings"), "wordings").map((node, i) =>
    wordingCase(r, node, `wordings[${i}]`),
  );
  const input = items(r, top.get("input"), "input").map((node, i) =>
    inputCase(r, node, `input[${i}]`),
  );
  const wins = items(r, top.get("wins"), "wins").map(
    (n, i): WinsCase => ({ cell: str(r, n, `wins[${i}]`), line: lineOf(r, n) }),
  );
  return { path, values, hint, tiers, wins, ids, params, positions, input, wordings };
}

function lineOf({ lines }: CaseReader, node: unknown): number {
  return node !== null && typeof node === "object" && "range" in node
    ? lines.linePos((node as Node).range?.[0] ?? 0).line
    : 1;
}

function fail(r: CaseReader, node: unknown, message: string): never {
  throw new Error(`${r.path}:${lineOf(r, node)}: ${message}`);
}

/** A map node's entries, each key a string, with only `allowed` keys. */
function entries(
  r: CaseReader,
  node: unknown,
  where: string,
  allowed: readonly string[] | null,
): Map<string, Node> {
  if (node === null || node === undefined) return new Map();
  if (!isMap(node)) return fail(r, node, `${where} is not a map`);
  const out = new Map<string, Node>();
  for (const pair of node.items) {
    const key = isScalar(pair.key) ? String(pair.key.value) : null;
    if (key === null) return fail(r, pair.key, `${where} has a key that is not a name`);
    if (allowed !== null && !allowed.includes(key))
      return fail(
        r,
        pair.key,
        `${where} has no "${key}" (it takes ${allowed.join(", ")})`,
      );
    out.set(key, pair.value as Node);
  }
  return out;
}

function items(r: CaseReader, node: unknown, where: string): Node[] {
  if (node === null || node === undefined) return [];
  if (!isSeq(node)) return fail(r, node, `${where} is not a list`);
  return node.items as Node[];
}

function js(node: unknown): unknown {
  return node !== null && typeof node === "object" && "toJSON" in node
    ? (node as Node).toJSON()
    : node;
}

function str(r: CaseReader, node: unknown, where: string): string {
  const v = js(node);
  if (typeof v !== "string") return fail(r, node, `${where} is not a string`);
  return v;
}

function num(r: CaseReader, node: unknown, where: string): number {
  const v = js(node);
  if (typeof v !== "number" || !Number.isInteger(v))
    return fail(r, node, `${where} is not a whole number`);
  return v;
}

function bool(r: CaseReader, node: unknown, where: string): boolean {
  const v = js(node);
  if (typeof v !== "boolean") return fail(r, node, `${where} is not true or false`);
  return v;
}

function opt<T>(node: unknown, read: (n: Node) => T): T | null {
  return isNode(node) ? read(node) : null;
}

/** `key` of `e` as words, or `null` written for none; nothing where the key
 * is absent. */
function orNone<K extends string>(
  r: CaseReader,
  e: Map<string, Node>,
  key: K,
  where: string,
): Partial<Record<K, string | null>> {
  if (!e.has(key)) return {};
  const node = e.get(key);
  const v = js(node);
  return { [key]: v === null ? null : str(r, node, `${where}.${key}`) } as Partial<
    Record<K, string | null>
  >;
}

/** `v` with every value name in it read as its number. */
function named(r: CaseReader, v: unknown): unknown {
  const { values } = r;
  if (typeof v === "string" && v in values) return values[v];
  if (Array.isArray(v)) return v.map((x) => named(r, x));
  if (v !== null && typeof v === "object")
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, named(r, x)]));
  return v;
}

function said(r: CaseReader, node: Node, where: string): Said {
  const s = str(r, node, where);
  if (s.length > 1 && s.startsWith("/") && s.endsWith("/"))
    return { pattern: new RegExp(s.slice(1, -1)) };
  if (/^DESC_[A-Z_]+$/.test(s)) {
    const text = CONSTANTS[s];
    if (text === undefined) return fail(r, node, `${where}: no refusal ${s}`);
    return { constant: s, text };
  }
  return { exact: s };
}

function stepShape(
  r: CaseReader,
  node: Node,
  where: string,
  allowed: readonly string[],
): StepShape {
  const e = entries(r, node, where, allowed);
  const set = e.get("set");
  const setV = set === undefined ? undefined : named(r, js(set));
  if (setV !== undefined && setV !== false && !isNumbers(setV))
    return fail(r, set, `${where}.set is not a list of numbers or false`);
  const sets = e.get("sets");
  const setsV = sets === undefined ? undefined : named(r, js(sets));
  if (setsV !== undefined && typeof setsV !== "number")
    return fail(r, sets, `${where}.sets is not a value`);
  return {
    ...(e.has("rung") ? { rung: str(r, e.get("rung"), `${where}.rung`) } : {}),
    ...(setV === undefined ? {} : { set: setV as readonly number[] | false }),
    ...(setsV === undefined ? {} : { sets: setsV }),
    ...(e.has("marks") ? { marks: bool(r, e.get("marks"), `${where}.marks`) } : {}),
    ...(e.has("says") ? { says: said(r, e.get("says") as Node, `${where}.says`) } : {}),
  };
}

/** A plan's steps expected, each the one after the last unless it names its
 * `step`, counted from 1. */
function planSteps(r: CaseReader, node: unknown, where: string): PlanStep[] {
  let last = 0;
  return items(r, node, where).map((n, k) => {
    const at = `${where}[${k}]`;
    const step =
      isMap(n) && n.has("step") ? num(r, n.get("step", true), `${at}.step`) : last + 1;
    if (step <= last) return fail(r, n, `${at}.step ${step} is not after step ${last}`);
    last = step;
    return {
      step,
      ...stepShape(r, n, at, ["step", "rung", "set", "sets", "marks", "says"]),
    };
  });
}

function holds(r: CaseReader, node: unknown, where: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [field, v] of entries(r, node, where, null)) out[field] = named(r, js(v));
  return out;
}

function hintCases(r: CaseReader, hintNode: Node): HintCases {
  const h = entries(r, hintNode, "hint", [
    "params",
    "seeds",
    "unreached",
    "kinds",
    "pins",
  ]);
  const params = items(r, h.get("params"), "hint.params").map((n, i) => {
    const v = js(n);
    if (v === null || typeof v !== "object" || Array.isArray(v))
      return fail(r, n, `hint.params[${i}] is not a map`);
    return v as Record<string, unknown>;
  });
  if (params.length === 0) fail(r, hintNode, "hint.params names no params to deal");
  const unreached: Record<string, string> = {};
  for (const [rung, why] of entries(r, h.get("unreached"), "hint.unreached", null))
    unreached[rung] = str(r, why, `hint.unreached.${rung}`);
  const kinds: Record<string, KindShape> = {};
  for (const [kind, node] of entries(r, h.get("kinds"), "hint.kinds", null)) {
    const shape = stepShape(r, node, `hint.kinds.${kind}`, [
      "rung",
      "set",
      "sets",
      "marks",
      "leg",
    ]);
    const leg = entries(r, node, `hint.kinds.${kind}`, null).get("leg");
    kinds[kind] = leg === undefined ? shape : { ...shape, leg: bool(r, leg, "leg") };
  }
  const pins: Record<string, string | { id: string; moves: unknown[] }> = {};
  for (const [kind, node] of entries(r, h.get("pins"), "hint.pins", null)) {
    if (isScalar(node)) {
      pins[kind] = str(r, node, `hint.pins.${kind}`);
      continue;
    }
    const p = entries(r, node, `hint.pins.${kind}`, ["id", "moves"]);
    const moves = items(r, p.get("moves"), `hint.pins.${kind}.moves`).map((m) =>
      named(r, js(m)),
    );
    pins[kind] = { id: str(r, p.get("id"), `hint.pins.${kind}.id`), moves };
  }
  return {
    line: lineOf(r, hintNode),
    params,
    seeds: opt(h.get("seeds"), (n) => num(r, n, "hint.seeds")),
    unreached,
    kinds,
    pins,
  };
}

function tierCases(r: CaseReader, node: unknown): GameCases["tiers"] {
  const t = entries(r, node, "tiers", ["absent", "dealt"]);
  const absent = items(r, t.get("absent"), "tiers.absent").map((n, i): AbsentCell => {
    const where = `tiers.absent[${i}]`;
    if (!isMap(n)) return { cell: str(r, n, where), every: null, line: lineOf(r, n) };
    const e = entries(r, n, where, ["cell", "exhaustive", "unfinished"]);
    if (js(e.get("exhaustive")) !== true)
      return fail(r, n, `${where} is a map only to say exhaustive: true`);
    return {
      cell: str(r, e.get("cell"), `${where}.cell`),
      every: {
        unfinished: opt(e.get("unfinished"), (u) => num(r, u, `${where}.unfinished`)),
      },
      line: lineOf(r, n),
    };
  });
  const dealt = items(r, t.get("dealt"), "tiers.dealt").map((n, i) =>
    str(r, n, `tiers.dealt[${i}]`),
  );
  return { absent, dealt };
}

function idCase(r: CaseReader, node: Node, where: string): IdCase {
  const e = entries(r, node, where, [
    "id",
    "opens",
    "refused",
    "holds",
    "writesBack",
    "recorded",
  ]);
  const c: IdCase = {
    line: lineOf(r, node),
    id: str(r, e.get("id"), `${where}.id`),
    opens: opt(e.get("opens"), (n) => str(r, n, `${where}.opens`)),
    refused: opt(e.get("refused"), (n) => said(r, n, `${where}.refused`)),
    holds: holds(r, e.get("holds"), `${where}.holds`),
    writesBack:
      opt(e.get("writesBack"), (n) => bool(r, n, `${where}.writesBack`)) ?? false,
    recorded: opt(e.get("recorded"), (n) => bool(r, n, `${where}.recorded`)) ?? false,
  };
  if (c.opens !== null && c.refused !== null)
    fail(r, node, `${where} both opens and is refused`);
  return c;
}

function paramsCase(r: CaseReader, node: Node, where: string): ParamsCase {
  const e = entries(r, node, where, [
    "read",
    "full",
    "brief",
    "label",
    "refused",
    "loads",
    "wide",
  ]);
  const refused = e.get("refused");
  return {
    line: lineOf(r, node),
    read: str(r, e.get("read"), `${where}.read`),
    full: opt(e.get("full"), (n) => str(r, n, `${where}.full`)),
    brief: opt(e.get("brief"), (n) => str(r, n, `${where}.brief`)),
    label: opt(e.get("label"), (n) => str(r, n, `${where}.label`)),
    refused:
      refused === undefined
        ? null
        : js(refused) === false
          ? false
          : said(r, refused, `${where}.refused`),
    loads: opt(e.get("loads"), (n) => bool(r, n, `${where}.loads`)),
    wide: opt(e.get("wide"), (n) => bool(r, n, `${where}.wide`)) ?? false,
  };
}

const POSITION_KEYS = [
  "id",
  "moves",
  "solve",
  "status",
  "text",
  "statusbar",
  "breaks",
  "mistakes",
  "steps",
  "within",
  "undo",
  "slow",
  "holds",
  "brings",
  "draws",
  "preferences",
  "showHint",
  "circled",
  "recorded",
];

function positionCase(r: CaseReader, node: Node, where: string): PositionCase {
  const e = entries(r, node, where, POSITION_KEYS);
  const preferences: Record<string, string | boolean | number> = {};
  for (const [kw, n] of entries(
    r,
    e.get("preferences"),
    `${where}.preferences`,
    null,
  )) {
    const v = js(n);
    if (typeof v !== "string" && typeof v !== "boolean" && typeof v !== "number")
      fail(r, n, `${where}.preferences.${kw} is not a word, number, or true or false`);
    preferences[kw] = v;
  }
  const draws = drawsOf(r, e.get("draws"), `${where}.draws`);
  const breaks = e.get("breaks");
  return {
    line: lineOf(r, node),
    id: str(r, e.get("id"), `${where}.id`),
    moves: items(r, e.get("moves"), `${where}.moves`).map((m) => named(r, js(m))),
    solve: opt(e.get("solve"), (n) => bool(r, n, `${where}.solve`)) ?? false,
    status: opt(e.get("status"), (n) => str(r, n, `${where}.status`)),
    ...orNone(r, e, "text", where),
    ...orNone(r, e, "statusbar", where),
    breaks:
      breaks === undefined
        ? null
        : items(r, breaks, `${where}.breaks`).map((n, k) =>
            str(r, n, `${where}.breaks[${k}]`),
          ),
    mistakes: opt(e.get("mistakes"), (n) => num(r, n, `${where}.mistakes`)),
    steps:
      e.get("steps") === undefined
        ? null
        : planSteps(r, e.get("steps"), `${where}.steps`),
    within: opt(e.get("within"), (n) => num(r, n, `${where}.within`)),
    undo: opt(e.get("undo"), (n) => {
      const u = entries(r, n, `${where}.undo`, ["says", "outlines"]);
      return {
        says: said(r, u.get("says") as Node, `${where}.undo.says`),
        outlines: items(r, u.get("outlines"), `${where}.undo.outlines`).map((m, k) =>
          num(r, m, `${where}.undo.outlines[${k}]`),
        ),
      };
    }),
    slow: opt(e.get("slow"), (n) => bool(r, n, `${where}.slow`)) ?? false,
    holds: holds(r, e.get("holds"), `${where}.holds`),
    ...(e.has("brings") ? { brings: named(r, js(e.get("brings"))) } : {}),
    draws,
    preferences,
    showHint: opt(e.get("showHint"), (n) => bool(r, n, `${where}.showHint`)) ?? false,
    circled:
      e.get("circled") === undefined
        ? null
        : items(r, e.get("circled"), `${where}.circled`).map((n, k) =>
            str(r, n, `${where}.circled[${k}]`),
          ),
    recorded: opt(e.get("recorded"), (n) => bool(r, n, `${where}.recorded`)) ?? false,
  };
}

/** A position's `draws`: how many of each op it draws in each color. */
function drawsOf(r: CaseReader, node: unknown, where: string): Record<string, Count> {
  const draws: Record<string, Count> = {};
  for (const [key, n] of entries(r, node, where, null)) {
    const [op, color] = key.split(" ");
    if (
      op === undefined ||
      color === undefined ||
      !(color in COLORS || color in NAMED || color === "any")
    )
      fail(
        r,
        n,
        `${where}: "${key}" is not "<op> <color role, collection color or any>"`,
      );
    const v = js(n);
    const over = typeof v === "string" ? /^> (\d+)$/.exec(v) : null;
    if (over) draws[key] = { over: Number(over[1]) };
    else draws[key] = { exactly: num(r, n, `${where}.${key}`) };
  }
  return draws;
}

function cellList(r: CaseReader, node: unknown, where: string): number[] {
  return items(r, node, where).map((n, k) => num(r, n, `${where}[${k}]`));
}

function wordingCase(r: CaseReader, node: Node, where: string): WordingCase {
  const e = entries(r, node, where, [
    "technique",
    "wording",
    "width",
    "ring",
    "marks",
    "terms",
    "struck",
    "says",
  ]);
  const marks: Record<string, number[]> = {};
  for (const [role, n] of entries(r, e.get("marks"), `${where}.marks`, null))
    marks[role] = cellList(r, n, `${where}.marks.${role}`);
  const terms: Record<string, number | boolean> = {};
  for (const [term, n] of entries(r, e.get("terms"), `${where}.terms`, null)) {
    const v = named(r, js(n));
    if (typeof v !== "number" && typeof v !== "boolean")
      fail(r, n, `${where}.terms.${term} is not a number or true or false`);
    terms[term] = v;
  }
  const says = e.get("says");
  if (says === undefined) return fail(r, node, `${where} says nothing`);
  return {
    line: lineOf(r, node),
    technique: str(r, e.get("technique"), `${where}.technique`),
    wording: opt(e.get("wording"), (n) => num(r, n, `${where}.wording`)) ?? 0,
    width: num(r, e.get("width"), `${where}.width`),
    ring: cellList(r, e.get("ring"), `${where}.ring`),
    marks,
    terms,
    struck: opt(e.get("struck"), (n) => cellList(r, n, `${where}.struck`)) ?? [],
    says: said(r, says, `${where}.says`),
  };
}

function cell(r: CaseReader, node: unknown, where: string): [number, number] {
  const v = js(node);
  if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isInteger))
    return fail(r, node, `${where} is not a cell, [x, y]`);
  return [v[0], v[1]];
}

const POINTER_KINDS = Object.keys(POINTER) as (keyof typeof POINTER)[];

/** The event an input step sends: a key, a pointer's at a cell or the margin,
 * or none. */
function eventOf(
  r: CaseReader,
  s: Map<string, Node>,
  n: unknown,
  at: string,
): InputEvent | null {
  const kinds = ["key", ...POINTER_KINDS].filter((kind) => s.has(kind));
  if (kinds.length > 1) return fail(r, n, `${at} sends ${kinds.join(" and ")} at once`);
  if (s.has("key")) {
    const key = str(r, s.get("key"), `${at}.key`);
    const button = keyButton(key);
    if (button === null) return fail(r, s.get("key"), `${at}.key: no key "${key}"`);
    return { key, button };
  }
  if (kinds.length === 0) return null;
  const kind = kinds[0] as keyof typeof POINTER;
  const node = s.get(kind);
  const button = opt(s.get("button"), (b) => str(r, b, `${at}.button`)) ?? "left";
  if (button !== "left" && button !== "right")
    return fail(r, s.get("button"), `${at}.button is not left or right`);
  return {
    pointer: kind,
    right: button === "right",
    at: js(node) === "margin" ? "margin" : cell(r, node, `${at}.${kind}`),
  };
}

/** A step's preferences, each a word, a number, or true or false. */
function preferencesOf(
  r: CaseReader,
  node: unknown,
  where: string,
): Record<string, string | boolean | number> {
  const preferences: Record<string, string | boolean | number> = {};
  for (const [kw, p] of entries(r, node, where, null)) {
    const v = js(p);
    if (typeof v !== "string" && typeof v !== "boolean" && typeof v !== "number")
      return fail(r, p, `${where}.${kw} is not a word, number, or true or false`);
    preferences[kw] = v;
  }
  return preferences;
}

function inputCase(r: CaseReader, node: Node, where: string): InputCase {
  const e = entries(r, node, where, ["id", "moves", "cursor", "events"]);
  return {
    line: lineOf(r, node),
    id: str(r, e.get("id"), `${where}.id`),
    moves: items(r, e.get("moves"), `${where}.moves`).map((m) => named(r, js(m))),
    cursor: opt(e.get("cursor"), (n) => cell(r, n, `${where}.cursor`)),
    events: items(r, e.get("events"), `${where}.events`).map((n, k) =>
      inputStep(r, n, `${where}.events[${k}]`),
    ),
  };
}

function inputStep(r: CaseReader, n: Node, at: string): InputStep {
  const s = entries(r, n, at, [
    "key",
    ...POINTER_KINDS,
    "button",
    "values",
    "holds",
    "cursor",
    "returns",
    "preferences",
  ]);
  const event = eventOf(r, s, n, at);
  const returns = opt(s.get("returns"), (x) => str(r, x, `${at}.returns`));
  if (returns !== null && returns !== "move" && returns !== "ui" && returns !== "none")
    return fail(r, s.get("returns"), `${at}.returns is not move, ui or none`);
  const preferences = preferencesOf(r, s.get("preferences"), `${at}.preferences`);
  const values = s.get("values");
  const values_ = values === undefined ? undefined : named(r, js(values));
  if (values_ !== undefined && !isNumbers(values_))
    return fail(r, values, `${at}.values is not a list of values`);
  return {
    line: lineOf(r, n),
    event,
    ...(values_ === undefined ? {} : { values: values_ }),
    ...(s.has("holds") ? { holds: holds(r, s.get("holds"), `${at}.holds`) } : {}),
    ...(s.has("cursor")
      ? {
          cursor:
            js(s.get("cursor")) === null
              ? null
              : cell(r, s.get("cursor"), `${at}.cursor`),
        }
      : {}),
    ...(returns === null ? {} : { returns }),
    ...(Object.keys(preferences).length === 0 ? {} : { preferences }),
  };
}

/** A planning game's steps, spoken as its hint speaks them. */
interface PlannedWords {
  readonly STEPS: Readonly<
    Record<
      string,
      {
        readonly clauses: readonly unknown[];
        readonly when: readonly (
          | null
          | ((
              t: Readonly<Record<string, number | boolean>>,
              m: Readonly<Record<string, readonly Point[]>>,
              r: readonly Point[],
              s: Readonly<Record<string, readonly unknown[]>>,
            ) => boolean)
        )[];
      }
    >
  >;
  readonly play: { readonly draw: object };
  voice(v: Voice<Point>): {
    sentence(
      id: string,
      said: {
        ring: readonly Point[];
        terms: Readonly<Record<string, number | boolean>>;
        marks: Readonly<Record<string, readonly Point[]>>;
      },
    ): { readonly text: string };
  };
}

/** What of a wording case the compiled module's words do not say: a fill
 * game's technique, or a planning game's step, by the wording the case
 * names, which its terms and marks must choose. */
function checkWording(
  compiled: Readonly<Record<string, unknown>>,
  c: WordingCase,
): string[] {
  const at = (i: number): Point => ({ x: i % c.width, y: Math.floor(i / c.width) });
  if ("STEPS" in compiled) {
    const planned = compiled as unknown as PlannedWords;
    const step = planned.STEPS[c.technique];
    if (step?.clauses[c.wording] === undefined)
      return [`no wording ${c.wording} of the step ${c.technique} is stated`];
    const ring = c.ring.map(at);
    const marks = Object.fromEntries(
      Object.entries(c.marks).map(([role, cells]) => [role, cells.map(at)]),
    );
    const chosen = step.when.findIndex(
      (w) => w === null || w(c.terms, marks, ring, {}),
    );
    if (chosen !== c.wording) return [`its terms choose wording ${chosen}`];
    const speak = planned.voice({
      kind: CELL,
      // As the hint says a value on a board of colors.
      value: colored(planned.play.draw) ? colorWordOf(planned.play.draw) : String,
    });
    const { text } = speak.sentence(c.technique, { ring, terms: c.terms, marks });
    return saysAs(c.says, text) ? [] : [`says "${text}", not ${shown(c.says)}`];
  }
  const stated = (compiled as Pick<FillHintModule, "STATED">).STATED;
  const clauses = stated?.[c.technique]?.step?.[c.wording];
  if (clauses === undefined)
    return [`no wording ${c.wording} of ${c.technique} is stated`];
  const pieces = pairPieces((compiled as Pick<FillHintModule, "play">).play);
  // As the walk words a step (`fill/candidates.ts`): the description's nouns.
  const words = (compiled as { WORDS?: { cell?: string; value?: string } }).WORDS;
  const { text } = statedSentence(clauses, {
    kind: CELL,
    at,
    ring: c.ring.map(at),
    marks: Object.fromEntries(
      Object.entries(c.marks).map(([role, cells]) => [role, cells.map(at)]),
    ),
    terms: c.terms,
    value: String,
    struck: c.struck,
    ...(words?.cell === undefined ? {} : { noun: words.cell }),
    ...(words?.value === undefined ? {} : { valueNoun: words.value }),
    ...(pieces === null ? {} : { piece: (v: number) => pieces[v] }),
  });
  return saysAs(c.says, text) ? [] : [`says "${text}", not ${shown(c.says)}`];
}

const isNumbers = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((x) => typeof x === "number");

/** Whether `text` is what `want` says. */
const saysAs = (want: Said, text: string): boolean =>
  "pattern" in want
    ? want.pattern.test(text)
    : "exact" in want
      ? text === want.exact
      : text === want.text;

const shown = (want: Said): string =>
  "pattern" in want
    ? String(want.pattern)
    : "exact" in want
      ? JSON.stringify(want.exact)
      : want.constant;

/** Whether a hint step has the shape `want` names; the first difference, or
 * null. */
function stepDiffers(
  want: StepShape,
  step: HintStep<unknown, unknown, string>,
): string | null {
  const move = step.move as { set?: readonly number[]; mark?: unknown } | null;
  if (want.rung !== undefined && step.rung !== want.rung)
    return `rung ${step.rung}, not ${want.rung}`;
  const set = move?.set ?? [];
  if (want.set === false && set.length > 0) return `sets ${JSON.stringify(set)}`;
  if (want.set !== undefined && want.set !== false) {
    if (JSON.stringify(set) !== JSON.stringify(want.set))
      return `sets ${JSON.stringify(set)}, not ${JSON.stringify(want.set)}`;
  }
  if (want.sets !== undefined && !set.some((v, i) => i % 2 === 1 && v === want.sets))
    return `sets no cell to ${want.sets}`;
  if (want.marks !== undefined && (move?.mark !== undefined) !== want.marks)
    return want.marks ? "marks nothing" : "marks something";
  if (want.says !== undefined && !saysAs(want.says, step.explanation))
    return `says "${step.explanation}", not ${shown(want.says)}`;
  return null;
}

/** The board `id` deals, or the refusal. */
function load(game: AnyGame, id: string): { state: unknown } | { error: string } {
  const [params, desc] = splitId(id);
  const loaded = loadDesc(game, game.decodeParams(params), desc);
  return loaded.ok ? { state: loaded.value } : { error: loaded.error };
}

/** A game ID's params and desc. */
function splitId(id: string): [string, string] {
  const colon = id.indexOf(":");
  if (colon < 0) throw new Error(`${id} is not a game ID with a desc`);
  return [id.slice(0, colon), id.slice(colon + 1)];
}

/** The desc a born game writes for the board `desc` reads as under
 * `params`, through the codec its description compiles to; or why none. */
export function writtenBack(
  game: AnyGame,
  compiled: Readonly<Record<string, unknown>>,
  params: string,
  desc: string,
): string {
  const deal = compiled["deal"] as FillDeal | undefined;
  // A planning game's segments are with the rest of how it is played.
  const id = (compiled["play"] as { id?: readonly PositionSegment[] } | undefined)?.id;
  if (deal === undefined && id === undefined)
    return "nothing: no desc codec is compiled";
  const read = readBoard(game, game.decodeParams(params), desc);
  if (!read.ok) return `nothing: ${read.error}`;
  if (deal === undefined) {
    const { position, board } = read.value as PositionState<Layers, object>;
    return encodePosition(id ?? [], board.w, { position, ...board });
  }
  const b = read.value as FillBoard;
  const module = compiled as unknown as FillModule;
  const sp = spaceOf(module, b);
  const size = boardSizeOf(
    module,
    game.decodeParams(params) as { w: number; h: number },
  );
  // A board dealt at its first probe is named by that cell once probed, and
  // by what it is dealt from before.
  const written = encodeDesc(module, deal, sp, b.dealt, {
    squares: size,
    answer: b.held,
    first: b.first,
    ...(b.undealt === null ? {} : { undealt: b.undealt }),
  });
  if (deal.tiling === undefined) return written;
  // A tiling's own description comes before the clues and is read, not kept.
  const cut = desc.indexOf("_");
  return writeTiling(cut < 0 ? null : desc.slice(0, cut), written);
}

/** What of an ID case the game does not do: empty when it holds. What the
 * board `holds` is the codec's reading of the desc, so a case may say what a
 * board refused as unplayable reads as. */
export function checkId(
  game: AnyGame,
  c: IdCase,
  compiled: Readonly<Record<string, unknown>> = {},
): string[] {
  const out: string[] = [];
  if (c.writesBack) {
    const [params, desc] = splitId(c.id);
    const written = writtenBack(game, compiled, params, desc);
    if (written !== desc) out.push(`written back as ${written}`);
  }
  const loaded = load(game, c.id);
  if (c.refused !== null) {
    if (!("error" in loaded)) out.push("loads, where it should be refused");
    else if (!saysAs(c.refused, loaded.error))
      out.push(`refused with "${loaded.error}", not ${shown(c.refused)}`);
  } else if ("error" in loaded) return [`refused: ${loaded.error}`];
  if (c.opens !== null) {
    const opened = openedAs(game, c.id);
    if (opened !== c.opens) out.push(`opens as ${opened}, not ${c.opens}`);
  }
  if (Object.keys(c.holds).length > 0) {
    const [params, desc] = splitId(c.id);
    const read = readBoard(game, game.decodeParams(params), desc);
    if (!read.ok) out.push(`reads as no board: ${read.error}`);
    else out.push(...holdsDiffers(c.holds, read.value));
  }
  return out;
}

/** The params a midend holds once `id` is pasted, the tier a pasted board
 * needs settled by the app's own path; or its refusal. */
function openedAs(game: AnyGame, id: string): string {
  const m = new Midend(game);
  return m.newGameFromId(id) ?? m.getParams();
}

/** What of a params case the game does not do. */
export function checkParams(game: AnyGame, c: ParamsCase): string[] {
  const out: string[] = [];
  let p: ReturnType<AnyGame["decodeParams"]>;
  try {
    p = game.decodeParams(c.read);
  } catch (e) {
    // A string the codec cannot read is refused by its sentence.
    if (!(e instanceof UnreadableParams) || c.refused === null || c.refused === false)
      throw e;
    return saysAs(c.refused, e.message)
      ? []
      : [`unreadable with "${e.message}", not ${shown(c.refused)}`];
  }
  const was = (what: string, got: unknown, want: unknown) =>
    got === want ? [] : [`${what} ${JSON.stringify(got)}, not ${JSON.stringify(want)}`];
  if (c.full !== null)
    out.push(...was("written whole as", game.encodeParams(p, true), c.full));
  if (c.brief !== null)
    out.push(...was("written brief as", game.encodeParams(p, false), c.brief));
  if (c.label !== null) out.push(...was("labeled", describeParams(game, p), c.label));
  if (c.refused !== null) {
    const refusal = paramsError(game, p, true);
    if (c.refused === false) {
      if (refusal !== null) out.push(`refused to deal: ${refusal}`);
    } else if (refusal === null) out.push("dealt, where it should be refused");
    else if (!saysAs(c.refused, refusal))
      out.push(`refused with "${refusal}", not ${shown(c.refused)}`);
  }
  if (c.loads !== null) {
    const refusal = paramsError(game, p, false);
    if (c.loads && refusal !== null) out.push(`refused to load: ${refusal}`);
    if (!c.loads && refusal === null) out.push("loads, where it should be refused");
  }
  return out;
}

/** How many of `ops` are `<op> <color>`, by color, fill or outline, the
 * color a role or a slot of `palette` holding the collection's color of that
 * name. */
function drawn(ops: readonly DrawOp[], key: string, palette: readonly Color[]): number {
  const [op, name] = key.split(" ");
  const named = NAMED[name];
  const slots = new Set(
    name in COLORS
      ? [COLORS[name]]
      : palette.flatMap((c, i) =>
          named !== undefined && sameColor(c, named) ? [i] : [],
        ),
  );
  return ops.filter(
    (o) =>
      o.op === op &&
      (name === "any" ||
        ("color" in o && slots.has(o.color)) ||
        ("fill" in o && slots.has(o.fill)) ||
        ("outline" in o && slots.has(o.outline))),
  ).length;
}

const sameColor = (a: Color, b: Color): boolean => a.every((v, i) => v === b[i]);

/** The text drawn at the center of each unfilled circle, one per center,
 * sorted; "none" where no text is. */
function circledTexts(ops: readonly DrawOp[]): string[] {
  const centers = new Set<string>();
  for (const o of ops)
    if (o.op === "circle" && o.fill === -1) centers.add(`${o.cx},${o.cy}`);
  return [...centers]
    .map((c) => {
      const text = ops.find((o) => o.op === "text" && `${o.x},${o.y}` === c);
      return text?.op === "text" ? text.text : "none";
    })
    .sort();
}

/** How the hint's plan from `state` differs from the steps a case wants. */
function stepsDiffer(
  game: AnyGame,
  state: unknown,
  steps: NonNullable<PositionCase["steps"]>,
): string[] {
  const plan = game.hint.plan(state);
  if (plan === undefined) return ["has no hint"];
  if (!plan.ok) return [`the hint refuses: ${plan.error}`];
  const out: string[] = [];
  for (const want of steps) {
    const step = plan.steps[want.step - 1];
    const differs = step === undefined ? "is not in the plan" : stepDiffers(want, step);
    if (differs !== null) out.push(`step ${want.step} ${differs}`);
  }
  return out;
}

/** How the dead end the game proves at `state` differs from the one a case
 * wants: its words, the squares it outlines, and its bindings. */
function deadEndDiffers(
  game: AnyGame,
  state: unknown,
  id: string,
  undo: NonNullable<PositionCase["undo"]>,
): string[] {
  const proof = game.mistakes?.noSolution?.(state);
  if (typeof proof !== "object") return [`no dead end says why: ${String(proof)}`];
  const out: string[] = [];
  const text = proof.words.text;
  if (!saysAs(undo.says, text)) out.push(`says "${text}", not ${shown(undo.says)}`);
  const { w } = game.decodeParams(splitId(id)[0]) as { readonly w: number };
  const outlined = stepMarks(proof)
    .of("outline", CELL)
    .map(({ x, y }) => y * w + x)
    .sort((a, b) => a - b);
  if (JSON.stringify(outlined) !== JSON.stringify(undo.outlines))
    out.push(
      `outlines ${JSON.stringify(outlined)}, not ${JSON.stringify(undo.outlines)}`,
    );
  out.push(...deadEndBindingDefects(game, state, game.newUi(state), proof));
  return out;
}

/** What the status bar says at `state` of the board dealt as `dealt`, or `null`
 * in a game with nothing of its own to say. A target is the engine's where the
 * game does not count its moves, so a case leaves it out, as it does where
 * Solve finished the board. */
function saidAt<S>(
  game: AnyGame,
  state: S,
  dealt: S,
  { solve }: Pick<PositionCase, "solve">,
): string | null {
  const { moveTarget, statusParts } = game;
  if (moveTarget === undefined && statusParts === undefined) return null;
  const target =
    solve || moveTarget === undefined
      ? null
      : targetOf(game, { state: dealt, made: 0 });
  return statusWords(game, { state, ui: game.newUi(state), made: 0, target });
}

function bringsDiffer(
  game: AnyGame,
  c: PositionCase,
  before: unknown,
  state: unknown,
): string[] {
  if (c.brings === undefined) return [];
  if (game.rulesOut === undefined) return ["declares nothing a placement rules out"];
  if (c.moves.length === 0) return ["has no move to bring anything"];
  const got = JSON.stringify(game.rulesOut.bring(before, state));
  return got === JSON.stringify(c.brings)
    ? []
    : [`brings ${got}, not ${JSON.stringify(c.brings)}`];
}

/** What of a position case's frame, with `moves` played, is drawn otherwise. */
function frameDiffers(
  game: AnyGame,
  c: PositionCase,
  moves: readonly unknown[],
): string[] {
  const { circled } = c;
  if (c.mistakes === null && Object.keys(c.draws).length === 0 && circled === null)
    return [];
  const out: string[] = [];
  const frame = renderScenario({
    game,
    id: c.id,
    moves,
    preferences: c.preferences,
    showMistakes: c.mistakes !== null,
    showHint: c.showHint || circled !== null,
  });
  if (circled !== null) {
    const got = circledTexts(frame.recording.ops);
    out.push(...differs("circles", got, [...circled].sort()));
  }
  if (c.mistakes !== null)
    out.push(...differs("mistakes", frame.mistakeCount, c.mistakes));
  for (const [key, want] of Object.entries(c.draws)) {
    const n = drawn(frame.recording.ops, key, frame.palette);
    if ("exactly" in want ? n !== want.exactly : n <= want.over)
      out.push(
        `draws ${n} ${key}, not ${"exactly" in want ? want.exactly : `over ${want.over}`}`,
      );
  }
  return out;
}

/** `what`, where it is not as wanted. */
const differs = (what: string, got: unknown, want: unknown): string[] =>
  JSON.stringify(got) === JSON.stringify(want)
    ? []
    : [`${what} ${JSON.stringify(got)}, not ${JSON.stringify(want)}`];

/** What of a position case the game does not do. */
export function checkPosition(game: AnyGame, c: PositionCase): string[] {
  const loaded = load(game, c.id);
  if ("error" in loaded) return [`refused: ${loaded.error}`];
  let state = loaded.state;
  let before = state;
  const moves = [...c.moves];
  for (const m of c.moves) {
    before = state;
    state = game.executeMove(state, m);
  }
  const brought = bringsDiffer(game, c, before, state);
  if (c.solve) {
    // From the board as played, the start being the board as loaded, as the
    // midend asks.
    const solved = game.solve(loaded.state, state);
    if (!solved.ok) return [`no answer to play: ${solved.error}`];
    state = game.executeMove(state, solved.move);
    moves.push(solved.move);
  }
  const out = [...brought];
  const was = (what: string, got: unknown, want: unknown) => {
    out.push(...differs(what, got, want));
  };
  if (c.status !== null) was("status", game.status(state), c.status);
  if (c.text !== undefined) was("text", game.textFormat?.(state) ?? null, c.text);
  if (c.statusbar !== undefined)
    was("status bar", saidAt(game, state, loaded.state, c), c.statusbar);
  if (c.breaks !== null) {
    const rules = game.rules;
    if (rules === undefined) out.push("declares no rules to break");
    else {
      const broken = [
        ...new Set(rules.violations(state, rules.grid(state)).map((v) => v.rule)),
      ].sort();
      was("breaks", broken, [...c.breaks].sort());
    }
  }
  if (c.steps !== null) out.push(...stepsDiffer(game, state, c.steps));
  if (c.undo !== null) out.push(...deadEndDiffers(game, state, c.id, c.undo));
  if (c.within !== null) {
    const { solved, steps } = walkHint(game, state, {
      asks: c.within,
      first: true,
      refuse: "stop",
    });
    if (!solved)
      out.push(`its hint has not finished it after ${steps} moves of ${c.within}`);
  }
  out.push(...holdsDiffers(c.holds, state));
  out.push(...frameDiffers(game, c, moves));
  return out;
}

/** The hint kind a step shape is: a step of that shape opens the plan, or,
 * as a `leg`, is anywhere in it. */
function kindOf(shape: KindShape): HintKind<unknown, unknown, unknown, string> {
  const holds = (step: HintStep<unknown, unknown, string>) =>
    stepDiffers(shape, step) === null;
  return shape.leg === true ? { leg: holds } : holds;
}

/** The sizes a tier has no board at, and the ones it deals. */
function describeTiers(
  game: AnyGame,
  cases: GameCases,
  compiled: Readonly<Record<string, unknown>>,
): void {
  const { absent } = cases.tiers;
  if (absent.length > 0)
    describeAbsentTiers(
      game,
      absent.map((a) => a.cell),
      { everyAnswer: absent.flatMap((a) => (a.every === null ? [] : [a.cell])) },
    );
  const proven = absent.filter((a) => a.every !== null);
  if (proven.length > 0)
    describe(`${game.id}: a size with no board at a tier, over every answer`, () => {
      for (const a of proven)
        it(`${cases.path}:${a.line} ${a.cell}`, () => {
          const got = everyAnswer(game, compiled, a.cell);
          expect(got.needing, "boards that need the tier").toEqual([]);
          expect(got.answers, "answers tried").toBeGreaterThan(0);
          const unfinished = a.every?.unfinished ?? null;
          if (unfinished !== null)
            expect(got.unfinished, "answers no lower tier finishes").toBe(unfinished);
        });
    });
  if (cases.tiers.dealt.length > 0) describeDealtTiers(game, cases.tiers.dealt);
}

/**
 * Declare the tests a game's cases are: its pinned hint positions, its tier
 * cells, and one test a case, named by the line it is written on.
 */
export function describeGameCases(
  game: AnyGame,
  cases: GameCases,
  compiled: Readonly<Record<string, unknown>> = {},
): void {
  const { hint } = cases;
  if (hint !== null)
    describeHintPins({
      game,
      // Dealt as a pin's ID reads them back, so a setting the case leaves
      // out is the one its ID says, and not none.
      params: hint.params.map((p) => game.decodeParams(game.encodeParams(p, true))),
      ...(hint.seeds === null ? {} : { seeds: hint.seeds }),
      kinds: Object.fromEntries(
        Object.entries(hint.kinds).map(([name, shape]) => [name, kindOf(shape)]),
      ),
      unreached: hint.unreached,
      pins: hint.pins,
      source: cases.path,
      saidIn: `__snapshots__/born-hints/${game.id}.json`,
    });
  describeTiers(game, cases, compiled);
  // Every listed answer takes minutes, so a run walks a spread of them.
  if (cases.wins.length > 0)
    describe(`${game.id}: following the hint wins`, () => {
      for (const c of cases.wins)
        it(`${cases.path}:${c.line} ${c.cell}`, () => {
          const got = followEveryAnswer(game, compiled, c.cell, seedBudget(60, 1));
          expect(got.lost, "words the hint did not win").toEqual([]);
          expect(got.answers, "answers walked").toBeGreaterThan(0);
        });
    });
  const each = <C extends At>(
    section: string,
    list: readonly C[],
    name: (c: C) => string,
    check: (game: AnyGame, c: C) => string[],
    slow: (c: C) => boolean = () => false,
  ) => {
    if (list.length === 0) return;
    describe(`${game.id}: ${section}`, () => {
      for (const c of list)
        (slow(c) ? itSlow : it)(`${cases.path}:${c.line} ${name(c)}`, () => {
          expect(check(game, c)).toEqual([]);
        });
    });
  };
  each(
    "ids",
    cases.ids,
    (c) => c.id,
    (g, c) => checkId(g, c, compiled),
  );
  each("params", cases.params, (c) => c.read, checkParams);
  each(
    "positions",
    cases.positions,
    (c) => c.id,
    checkPosition,
    (c) => c.slow,
  );
  each("input", cases.input, (c) => c.id, checkInput);
  each(
    "wordings",
    cases.wordings,
    (c) => `${c.technique} ${c.wording}`,
    (_game, c) => checkWording(compiled, c),
  );
}
