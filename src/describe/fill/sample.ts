/**
 * The answer a fill game's deal samples (`engine/fill/deal/samplers.ts`):
 * what each sample lays, and what a sample's settings need of the rest of
 * the deal.
 */

import { SET_BLACKS_SYMM } from "../../engine/board/symmetry.ts";
import { type GroupSample, groupTable } from "../../engine/fill/group-table.ts";
import type {
  PathsSample,
  WallsSample,
  WordsSample,
} from "../../engine/fill/sample.ts";
import { bindingLoops } from "../compile-expr.ts";
import { boundTo, CompileError, type Env, Out } from "../compile-sorts.ts";
import { kindsRead } from "../compile-terms.ts";
import {
  type Description,
  type DescriptionJson,
  type DivisionJson,
  type SampleJson,
  sampleOf,
} from "../description.ts";
import { equalTrees, nameOf, parseBinders } from "../expr.ts";
import { divisionDeal } from "./division.ts";
import { answerEnv, param, sizesFunction } from "./emit.ts";
import { probedKinds } from "./probed-kinds.ts";
import type { SettingOut } from "./settings.ts";
import { sizeSettings } from "./sizes.ts";
import { underOf } from "./under.ts";

/** The value a sample lays, 0 where it lays no one value: it builds the
 * answer, draws a Latin square, or searches one. */
export function sampledValue(sample: SampleJson | null): number {
  if (
    sample === null ||
    "areas" in sample ||
    "bands" in sample ||
    "build" in sample ||
    "lamps" in sample ||
    "group" in sample ||
    "latin" in sample ||
    "once" in sample ||
    "search" in sample ||
    "tour" in sample ||
    "trail" in sample ||
    "turned" in sample ||
    "uniform" in sample ||
    "walls" in sample ||
    "word" in sample
  )
    return 0;
  if ("clumps" in sample) return sample.clumps.value;
  if ("dominoes" in sample) return sample.dominoes.value;
  if ("lines" in sample) return sample.lines.value;
  if ("loop" in sample) return sample.loop.value;
  if ("paths" in sample) return sample.paths.value;
  if ("picture" in sample) return sample.picture.value;
  if ("pinned" in sample) return sample.pinned.value;
  if ("spans" in sample) return 0;
  if ("tetrominoes" in sample) return sample.tetrominoes.value;
  if ("thinned" in sample) return sample.thinned.value;
  if ("pieces" in sample) return sample.pieces.value;
  if ("walk" in sample) return sample.walk.value;
  if ("words" in sample) return sample.words.forth;
  return sample.scatter.value;
}

/** A sample of words, with the lengths a word may have: the range of its
 * lengths' field `len`. */
function wordsSampleOf(
  d: Description,
  sample: Extract<SampleJson, { words: unknown }>,
): WordsSample {
  const { lengths } = sample.words;
  const len = d.clueKinds.get(lengths)?.fields.get("len")?.value;
  const [lo, hi] = len?.k === "call" && len.fn === "range" ? len.args : [];
  if (lo?.k !== "num" || hi?.k !== "num")
    throw new CompileError(
      `deal sample words: ${lengths} has no field len of a range of numbers`,
    );
  const { cover, ...words } = sample.words;
  return {
    ...sample,
    words: {
      ...words,
      cover: [cover[0], cover[1]],
      shortest: lo.v,
      longest: hi.v,
    },
  };
}

/** Refuses a division mended by dividing parts again into parts of their sizes,
 * with no regard to what else the division says of them: that no part holds a
 * ring, or what shape each is. */
function checkMend(division: DivisionJson): void {
  for (const [key, what] of [
    ["trees", "a division of trees"],
    ["pentominoes", "a division into pentominoes"],
    ["rectangles", "a division into rectangles"],
  ])
    if (key in division) throw new CompileError(`deal sample walls: ${what}, mended`);
}

/**
 * The sample as the deal reads it (`engine/fill/sample.ts`' `Sample`): a
 * partition's walls take the value the play paints `wall`, or its blank one,
 * between two parts and its one other value inside one, so the deal and the drawing cannot
 * disagree on which is the wall. Refused where the answer is not on the
 * edges, where no value or more than one is painted a wall, or where the
 * play has no one other value; and a division `divisionDeal` refuses.
 */
export function dealtSample(
  json: DescriptionJson,
  d: Description,
  sample: SampleJson | null,
  settings: readonly SettingOut[],
):
  | Exclude<
      SampleJson,
      { walls: unknown } | { group: unknown } | { paths: unknown } | { words: unknown }
    >
  | WallsSample
  | GroupSample
  | PathsSample
  | WordsSample
  | null {
  if (sample !== null && "words" in sample) return wordsSampleOf(d, sample);
  if (sample !== null && "paths" in sample)
    return pathsSampleOf(json, sample, settings);
  if (sample !== null && "group" in sample)
    return groupSampleOf(json, sample, settings);
  if (sample === null || !("walls" in sample)) return sample;
  if (json.answer.value.sort !== "edge")
    throw new CompileError("deal sample walls: the answer is not on the edges");
  const values = Object.entries(json.play?.values ?? {});
  // Between two parts is the value painted a wall or, on a board that draws
  // the parts themselves, the one an edge of no part's inside is read as.
  const painted = values.filter(([, v]) => v.paint === "wall");
  const walls =
    painted.length > 0
      ? painted
      : values.filter(([v]) => Number(v) === json.play?.blank);
  const others = values.filter((v) => !walls.includes(v));
  if (walls.length !== 1 || others.length !== 1)
    throw new CompileError(
      "deal sample walls: the play places two values, one painted wall or blank",
    );
  if (sample.mend === true) checkMend(sample.walls);
  return {
    walls: {
      division: divisionDeal(sample.walls, settings, json, "deal sample walls"),
      value: Number(walls[0][0]),
      rest: Number(others[0][0]),
    },
    ...(sample.mend === true ? { mend: true } : {}),
  };
}

/** Paths as the deal reads them, `single.on` resolved. */
function pathsSampleOf(
  json: DescriptionJson,
  sample: Extract<SampleJson, { paths: unknown }>,
  settings: readonly SettingOut[],
): PathsSample {
  const { single, ...paths } = sample.paths;
  return {
    paths: {
      ...paths,
      ...(single === undefined
        ? {}
        : {
            single: {
              ...single,
              on: underOf(json, settings, single.on, "deal sample paths single"),
            },
          }),
    },
    rest: sample.rest,
  };
}

/** The size a square board's side is, where it is one by name. */
function groupSide({ space: { grid }, sizes }: DescriptionJson) {
  if (grid === undefined || !equalTrees(grid.w, grid.h))
    throw new CompileError("deal sample group: the board is not square");
  return sizes[nameOf(grid.w) ?? ""];
}

/**
 * A group's table as the deal reads it, its `hidden` resolved. Refused where
 * the board is not square, where a side the sizes allow has no group of its
 * order, and where a group's generators are not each a permutation of its
 * elements, or their table is not filled or is no group's: a row or column
 * holding an element twice, or a product that is not associative.
 */
function groupSampleOf(
  json: DescriptionJson,
  sample: Extract<SampleJson, { group: unknown }>,
  settings: readonly SettingOut[],
): GroupSample {
  const { tables, hidden } = sample.group;
  const side = groupSide(json);
  if (side !== undefined)
    for (let n = side.min; n <= (side.max ?? side.min); n++)
      if (tables[String(n)] === undefined)
        throw new CompileError(`deal sample group: no group of order ${n}`);
  for (const [key, groups] of Object.entries(tables)) {
    const n = Number(key);
    const letters = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
    for (const gens of groups) {
      const where = `deal sample group: order ${n}'s group ${gens.join(" ")}`;
      for (const gen of gens)
        if ([...gen].sort().join("") !== letters.join(""))
          throw new CompileError(`${where}: ${gen} is no permutation of ${n} elements`);
      const t = groupTable(n, gens);
      if (t === null) throw new CompileError(`${where}: its table is not filled`);
      const problem = notAGroup(t, n);
      if (problem !== null) throw new CompileError(`${where}: ${problem}`);
    }
  }
  return {
    group: {
      tables,
      ...(hidden === undefined
        ? {}
        : { hidden: underOf(json, settings, hidden, "deal sample group hidden") }),
    },
  };
}

/** What makes table `t` of `n` elements no group's, or `null`. */
function notAGroup(t: Int16Array, n: number): string | null {
  const at = (a: number, b: number) => t[(a - 1) * n + (b - 1)];
  for (let i = 0; i < n; i++) {
    const row = new Set<number>();
    const col = new Set<number>();
    for (let j = 0; j < n; j++) {
      row.add(t[i * n + j]);
      col.add(t[j * n + i]);
    }
    if (row.size < n || col.size < n) return "an element twice in a line";
  }
  for (let a = 1; a <= n; a++)
    for (let b = 1; b <= n; b++)
      for (let c = 1; c <= n; c++)
        if (at(at(a, b), c) !== at(a, at(b, c)))
          return `(${a}·${b})·${c} is not ${a}·(${b}·${c})`;
  return null;
}

/** A pinned sample's `from` and `to` are sizes, on a board that probes. */
function checkPinned(
  json: DescriptionJson,
  sample: Extract<SampleJson, { pinned: unknown }>,
  settings: readonly SettingOut[],
): void {
  for (const size of [sample.pinned.from, sample.pinned.to])
    if (!sizeSettings(settings).some((s) => s.id === size))
      throw new CompileError(`deal sample: ${size} is no size the params give`);
  if (probedKinds(json).length === 0)
    throw new CompileError("deal sample pinned: no clue is probed");
}

/** What a sample's checks read: the description, its settings, and whether
 * the deal hides clues. */
interface SampleSite {
  readonly json: DescriptionJson;
  readonly d: Description;
  readonly settings: readonly SettingOut[];
  readonly hides: boolean;
}

type SampleOf<K extends string> = Extract<SampleJson, Record<K, unknown>>;

/** Refuses a sample of lines counted by no size the params give, an unpair
 * of a board not graded by a climb, and a scatter's mend, climb or first
 * cells where it does not redraw a cell at a time. */
export function checkSample(
  json: DescriptionJson,
  d: Description,
  sample: SampleJson | null,
  settings: readonly SettingOut[],
  hides: boolean,
): void {
  const site: SampleSite = { json, d, settings, hides };
  if (sample !== null) checkShape(site, sample);
  checkUnpair(site);
  if (sample !== null && "scatter" in sample) checkScatter(sample, hides);
  if (sample !== null && "clumps" in sample) checkClumps(site, sample);
  if (sample !== null && "build" in sample && sample.redrawn === true)
    checkRedrawn(site);
}

/** The checks of the sample's own shape. */
function checkShape(site: SampleSite, sample: SampleJson): void {
  const { json, settings } = site;
  if ("lines" in sample) {
    const { count } = sample.lines;
    if (
      typeof count === "string" &&
      !sizeSettings(settings).some((s) => s.id === count)
    )
      throw new CompileError(`deal sample: ${count} is no size the params give`);
  }
  if ("pinned" in sample) checkPinned(json, sample, settings);
  if ("loop" in sample) checkLoop(site, sample);
  if (
    "tour" in sample &&
    (json.answer.value.sort !== "cell" || json.space.grid === undefined)
  )
    throw new CompileError("deal sample tour: an answer on a grid's cells");
  if ("trail" in sample) checkTrail(site, sample);
  if ("bands" in sample && json.play?.bands === undefined)
    throw new CompileError("deal sample bands: a board of rubber bands");
  if ("turned" in sample) checkTurned(site, sample);
  if ("walk" in sample) checkWalk(site, sample);
  if ("words" in sample) checkWords(site, sample);
  if ("paths" in sample) checkPaths(site, sample);
  if ("spans" in sample) checkSpans(site, sample);
  if (
    "tetrominoes" in sample &&
    (json.deal?.grow?.holds !== 4 ||
      json.deal?.grow?.closed !== undefined ||
      json.space.grid === undefined)
  )
    throw new CompileError(
      "deal sample tetrominoes: a grid whose deal grows a partition that holds 4, none closed",
    );
  if ("thinned" in sample) {
    if (json.space.edges !== "king")
      throw new CompileError("deal sample thinned: an answer on a king's space");
    if (site.hides)
      throw new CompileError(
        "deal sample thinned: the deal thins the answer, and hides nothing",
      );
  }
}

/** Clumps are on a grid's cells, with one kind dealt one in each and none
 * hidden: the mend goes by every clue shown. */
function checkClumps(
  { json, hides }: SampleSite,
  { clumps }: SampleOf<"clumps">,
): void {
  if (json.answer.value.sort !== "cell" || json.space.grid === undefined)
    throw new CompileError("deal sample clumps: an answer on a grid's cells");
  if (Object.keys(json.deal?.oneIn ?? {}).length !== 1)
    throw new CompileError("deal sample clumps: one kind dealt one in each (oneIn)");
  if (hides) throw new CompileError("deal sample clumps: the deal hides nothing");
  const { most } = clumps;
  if (typeof most === "string" && !(most in json.sizes))
    throw new CompileError(`deal sample clumps: ${most} is no size the params give`);
}

/** An answer redrawn is on cells, its clues all shown and derived from it
 * alone: the mend goes by them, and deals no partition again. */
function checkRedrawn({ json, hides }: SampleSite): void {
  const { sort } = json.answer.value;
  if (sort !== "cell")
    throw new CompileError("deal sample redrawn: an answer on cells");
  if (hides) throw new CompileError("deal sample redrawn: the deal hides nothing");
  if (json.deal?.grow !== undefined || json.deal?.divide !== undefined)
    throw new CompileError("deal sample redrawn: the deal has no partition");
}

/** Whether the answer is on the edges of a grid of squares. */
const onGridEdges = (json: DescriptionJson): boolean =>
  json.answer.value.sort === "edge" && json.space.grid !== undefined;

function checkLoop({ json, d, hides }: SampleSite, sample: SampleOf<"loop">): void {
  const tiled = json.space.tiling !== undefined;
  if (json.answer.value.sort !== "edge" || (!tiled && json.space.grid === undefined))
    throw new CompileError("deal sample loop: an answer on a grid's edges");
  if (tiled && sample.loop.toward !== undefined)
    throw new CompileError("deal sample loop: toward, on a grid of squares alone");
  const { gaps, toward } = sample.loop;
  if (gaps !== undefined) {
    if (tiled || toward !== undefined || hides)
      throw new CompileError(
        "deal sample loop gaps: on a grid of squares, leaning toward no clue, and hiding none",
      );
    if (json.clues?.[gaps.clue]?.arrowed !== true)
      throw new CompileError(`deal sample loop gaps: ${gaps.clue} is no arrowed clue`);
    if (json.play?.squares === undefined)
      throw new CompileError(
        "deal sample loop gaps: on a board whose squares are marked (play.squares)",
      );
  }
  for (const [kind, v] of Object.entries(sample.loop.toward ?? {}))
    if (d.clueKinds.get(kind)?.at !== "cell" || ![v].flat().every(Number.isInteger))
      throw new CompileError(`deal sample loop: ${kind} is no clue kind at a cell`);
}

function checkTrail({ json, settings }: SampleSite, sample: SampleOf<"trail">): void {
  if (json.play?.follow === undefined)
    throw new CompileError("deal sample trail: a board of chains (play.follow)");
  const { corners } = sample.trail;
  if (
    corners !== undefined &&
    !settings.some((s) => s.id === corners && s.kind === "flag")
  )
    throw new CompileError(`deal sample trail: ${corners} is no flag`);
}

function checkTurned(
  { json, d, settings, hides }: SampleSite,
  sample: SampleOf<"turned">,
): void {
  if (json.play?.turns === undefined)
    throw new CompileError("deal sample turned: a board of turned pieces");
  const { walls, quick } = sample.turned;
  if (!settings.some((s) => s.id === walls && s.kind === "number"))
    throw new CompileError(`deal sample turned: ${walls} is no number setting`);
  const stated = new Set(d.techniques.map((t) => t.id));
  for (const id of quick)
    if (!stated.has(id))
      throw new CompileError(`deal sample turned: ${id} is no technique`);
  if (hides) throw new CompileError("deal sample turned: the deal hides nothing");
}

function checkWalk({ json, d, settings }: SampleSite, sample: SampleOf<"walk">): void {
  if (!onGridEdges(json))
    throw new CompileError("deal sample walk: an answer on a grid's edges");
  const { ends, spread } = sample.walk;
  if (d.clueKinds.get(ends)?.at !== "cell")
    throw new CompileError(`deal sample walk: ${ends} is no clue kind at a cell`);
  if (
    spread !== undefined &&
    !settings.some((s) => s.id === spread && s.kind === "flag")
  )
    throw new CompileError(`deal sample walk: ${spread} is no flag`);
}

function checkWords(
  { json, d, settings }: SampleSite,
  sample: SampleOf<"words">,
): void {
  if (!onGridEdges(json))
    throw new CompileError("deal sample words: an answer on a grid's edges");
  const { letters, lengths, count } = sample.words;
  if (d.clueKinds.get(letters)?.at !== "cell")
    throw new CompileError(`deal sample words: ${letters} is no clue kind at a cell`);
  const listed = d.clueKinds.get(lengths);
  if (listed?.at !== "board" || !listed.fields.has("num"))
    throw new CompileError(
      `deal sample words: ${lengths} is no clue kind at the board with a field num`,
    );
  if (!sizeSettings(settings).some((s) => s.id === count))
    throw new CompileError(`deal sample words: ${count} is no size the params give`);
}

function checkPaths({ json, d, hides }: SampleSite, sample: SampleOf<"paths">): void {
  if (!onGridEdges(json))
    throw new CompileError("deal sample paths: an answer on a grid's edges");
  if (hides)
    throw new CompileError(
      "deal sample paths: the deal strips the paths, and hides nothing",
    );
  const { number, single } = sample.paths;
  if (d.clueKinds.get(number)?.at !== "cell")
    throw new CompileError(`deal sample paths: ${number} is no clue kind at a cell`);
  const wall = single?.walls?.kind;
  if (wall !== undefined && d.clueKinds.get(wall)?.at !== "edge")
    throw new CompileError(`deal sample paths: ${wall} is no clue kind at an edge`);
}

function checkSpans({ json, d, hides }: SampleSite, sample: SampleOf<"spans">): void {
  const { number, islands, expansion, unlooped } = sample.spans;
  if (json.play?.spans === undefined)
    throw new CompileError("deal sample spans: a board of spans (play.spans)");
  if (d.clueKinds.get(number)?.at !== "cell")
    throw new CompileError(`deal sample spans: ${number} is no clue kind at a cell`);
  for (const id of [islands, expansion])
    if (json.settings?.[id]?.kind !== "number")
      throw new CompileError(`deal sample spans: ${id} is no number setting`);
  if (unlooped !== undefined && json.variations?.[unlooped] === undefined)
    throw new CompileError(`deal sample spans: ${unlooped} is no variation`);
  if (hides) throw new CompileError("deal sample spans: the deal hides nothing");
}

/** An unpair is of a board graded by a climb, at a cell, with no hide. */
function checkUnpair({ json, d, hides }: SampleSite): void {
  const unpair = json.deal?.unpair;
  if (unpair === undefined) return;
  if (d.clueKinds.get(unpair)?.at !== "cell")
    throw new CompileError(`deal unpair: ${unpair} is no clue kind at a cell`);
  if (hides)
    throw new CompileError("deal unpair: a board's answer is the ladder's, and a hide");
  const s = sampleOf(json);
  if (s === null || !("scatter" in s) || s.climb !== true)
    throw new CompileError("deal unpair: a board unpaired is graded by a climb");
}

/** A scatter's mend, climb and first cells redraw a cell at a time. */
function checkScatter(sample: SampleOf<"scatter">, hides: boolean): void {
  if ((sample.mend === true || sample.climb === true) && sample.scatter.each !== true)
    throw new CompileError(
      "deal sample: a mend and a climb redraw a cell at a time, so take `each`",
    );
  if (sample.climb === true && hides)
    throw new CompileError(
      "deal sample: a climb keeps what the ladder decided, and a hide",
    );
  if (
    sample.first !== undefined &&
    (sample.scatter.each !== true || sample.climb === true)
  )
    throw new CompileError(
      "deal sample: first cells are kept by a scatter of `each` that does not climb",
    );
}

/** A build or a uniform sample on first cells, given the clue kinds the
 * answer's domain reads: the clues those cells derive that the build and
 * the first cells' keep read (Undead's mirrors, Light Up's walls). Every other kind derived from first cells alone is no
 * answer's: a sightline's count of a board of mirrors and nothing else. The
 * first cells' `keep` is the module's `firstKeeps`, the sightlines' `open`
 * its `sightlinesOpen` and the fallback's `most` its `fallbackMost`, so the
 * deal holds none of them. */
export function withBuildReads<S extends object>(
  sample: S | null,
  d: Description,
): S | null {
  if (sample === null) return sample;
  const without = (o: unknown, key: string): object => {
    const { [key]: _, ...rest } = o as Record<string, unknown>;
    return rest;
  };
  return {
    ...sample,
    ...("sightlines" in sample
      ? { sightlines: without(sample.sightlines, "open") }
      : {}),
    ...("fallback" in sample ? { fallback: without(sample.fallback, "most") } : {}),
    ...("build" in sample &&
    typeof sample.build === "object" &&
    sample.build !== null &&
    "count" in sample.build
      ? { build: { ...sample.build, count: true } }
      : {}),
    ...("first" in sample ? { first: without(sample.first, "keep") } : {}),
    // The engine reads that a tour has a step; its binder is compiled.
    ...("tour" in sample ? { tour: { step: true } } : {}),
    ...("first" in sample && ("build" in sample || "uniform" in sample)
      ? { reads: [...kindsRead(d.domain, d.defs)].sort() }
      : {}),
  };
}

/** `fallbackMost(sp, cl)`, the most cells a build may give its fallback
 * value on a board of these sizes; nothing where it has no fallback. */
export function fallbackMostOf(json: DescriptionJson, env: Env): string[] {
  const sample = sampleOf(json);
  if (sample === null || !("fallback" in sample) || sample.fallback === undefined)
    return [];
  const { most } = sample.fallback;
  return sizesFunction(
    env,
    {
      where: "deal sample fallback",
      doc: "/** The most cells the build gives its fallback value on a board of these sizes. */",
      name: "fallbackMost",
      type: "number",
    },
    (term) => term(most),
  );
}

/** `tourSteps(sp, cl)`, the squares a sampled tour may go to from each
 * square of a board of these sizes; nothing for any other sample. */
export function tourStepsOf(json: DescriptionJson, env: Env): string[] {
  const sample = sampleOf(json);
  if (sample === null || !("tour" in sample)) return [];
  const read = new Set<string>();
  const scratch: string[] = [];
  const out = new Out(1);
  const genv = {
    ...answerEnv(env, { yes: false }, scratch),
    sizes: { names: env.sizes.names, read },
  };
  const binders = [...parseBinders("c in cells"), ...sample.tour.step];
  if (binders.length !== 2)
    throw new CompileError("deal sample tour: step is one binder of squares");
  out.emit("const steps: number[][] = Array.from(sp.cells, () => []);");
  bindingLoops(binders, new Map(), genv, out, (scope) => {
    const [from, to] = binders.map((b) => boundTo(scope, b.name).code);
    out.emit(`steps[${from}].push(${to});`);
  });
  out.emit("return steps;");
  const body = [...scratch.map((s) => `  ${s}`), ...out.text()];
  for (const n of read) env.sizes.read.add(n);
  return [
    "",
    "/** The squares a tour may go to from each square. */",
    `export function tourSteps(${[
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
    ].join(", ")}): number[][] {`,
    ...body,
    "}",
  ];
}

/** `buildCount(sp, cl)`, how many cells, the first in a build's order, take
 * its value on a board of these sizes; nothing where the build has no
 * count. A build's `prefer` goes with a count alone. */
export function buildCountOf(json: DescriptionJson, env: Env): string[] {
  const sample = sampleOf(json);
  if (sample === null || !("build" in sample) || typeof sample.build !== "object")
    return [];
  const { count, prefer } = sample.build;
  if (prefer !== undefined && count === undefined)
    throw new CompileError("deal sample build: a preference with no count");
  if (count === undefined) return [];
  return sizesFunction(
    env,
    {
      where: "deal sample build count",
      doc: "/** How many cells, the first in the build's order, take its value on a board of these sizes. */",
      name: "buildCount",
      type: "number",
    },
    (term) => term(count),
  );
}

/** Refuses first cells whose share is no number the options give, or whose
 * symmetry is no option of the symmetries first cells keep; first cells at a
 * chance, or those an opening leaves or that wall crossing runs, with a share or a symmetry besides, a
 * bound on the share laid and no chance, an opening's symmetry turned on by
 * no flag or a flag that turns on none; and a first value no clue kind the
 * domain reads fixes, for a build, which reads those alone. */
export function checkFirst(
  sample: SampleJson | null,
  settings: readonly SettingOut[],
  d: Description,
): void {
  if (sample === null || !("first" in sample) || sample.first === undefined) return;
  const { share, symmetry, chance, within, opened, crossed, ramp } = sample.first;
  if (crossed !== undefined) {
    if ([share, symmetry, chance, within, ramp, opened].some((x) => x !== undefined))
      throw new CompileError(
        "deal sample first: the walls of crossing runs, and a share, a symmetry, a chance or an opening",
      );
  } else if (opened !== undefined) {
    if ([share, symmetry, chance, within, ramp].some((x) => x !== undefined))
      throw new CompileError(
        "deal sample first: cells an opening leaves, and a share, a symmetry or a chance",
      );
    if (
      opened.when !== undefined &&
      !settings.some((s) => s.id === opened.when && s.kind === "flag")
    )
      throw new CompileError(
        `deal sample first opened: when ${opened.when}, which is no flag the settings give`,
      );
    if (opened.when !== undefined && opened.symmetry === undefined)
      throw new CompileError(
        "deal sample first opened: a flag that turns on no symmetry",
      );
  } else if (chance !== undefined) {
    if (share !== undefined || symmetry !== undefined)
      throw new CompileError(
        "deal sample first: cells laid each at a chance, and a share or a symmetry",
      );
    if (within !== undefined && !(within.min <= within.max))
      throw new CompileError(
        `deal sample first: within ${within.min} to ${within.max}, which holds no share`,
      );
  } else checkShared(sample.first, settings);
  if ("build" in sample && [...kindsRead(d.domain, d.defs)].length === 0)
    throw new CompileError(
      "deal sample first: the build reads the clue kinds the domain reads, and it reads none",
    );
}

/** Refuses first cells laid by a share that is no number the options give,
 * or a symmetry that is no option of the symmetries first cells keep. */
function checkShared(
  { share, symmetry, within }: { share?: string; symmetry?: string; within?: unknown },
  settings: readonly SettingOut[],
): void {
  if (within !== undefined)
    throw new CompileError(
      "deal sample first: a bound on the share laid, and no chance",
    );
  if (!settings.some((s) => s.id === share && s.kind === "number"))
    throw new CompileError(
      `deal sample first: ${share} is no number the settings give`,
    );
  const chosen = settings.find((s) => s.id === symmetry);
  const kept =
    chosen?.kind === "choice" && chosen.gives === undefined
      ? chosen.choices.map((c) => c.symmetry)
      : undefined;
  if (
    kept === undefined ||
    kept.some((s) => s === undefined || SET_BLACKS_SYMM[s] === undefined)
  )
    throw new CompileError(
      `deal sample first: ${symmetry} is no option of the symmetries first cells keep (${Object.keys(SET_BLACKS_SYMM).join(", ")})`,
    );
}
