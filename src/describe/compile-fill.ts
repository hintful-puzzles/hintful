/**
 * What the engine's fill board (`engine/fill/`) reads of a description that
 * the techniques and the checks do not: whether a cell's mark may stand on
 * the values (a mark's `while`), and, for a game whose deal samples an
 * answer, the clues that answer deals, from each clue kind's `means`
 * (`openspec/changes/a-game-from-its-description-alone`, design.md § 4 and
 * § 7). Each concept is a module of `fill/`; this file keeps the order the
 * module's parts are written in, and assembles the `deal` object and
 * `clueMax`.
 */

import { needAt } from "../engine/contract/need.ts";
import { givesWidth } from "../engine/game-id/settings/number.ts";
import { offByParams } from "../engine/solve/describe-runtime/outline.ts";
import { compileExpr } from "./compile-expr.ts";
import { CompileError, type Env, Out, type Val } from "./compile-sorts.ts";
import {
  type Description,
  type DescriptionJson,
  dividesOf,
  growOf,
  mergeOf,
  refuseUnjudgedMarks,
  sampleOf,
  spelledKindsOf,
  tallyKindOf,
} from "./description.ts";
import { type Expr, equalTrees, filled } from "./expr.ts";
import {
  exchangedOf,
  latinOf,
  oneKindDeal,
  pickedKindsOf,
  suitsOf,
} from "./fill/clue-steps.ts";
import { derivedClues } from "./fill/derive.ts";
import { cornerCountOf, edgeMarkValuesOf, tieHoldsOf } from "./fill/edge-marks.ts";
import { answerEnv, param, present } from "./fill/emit.ts";
import {
  type HiddenKindOut,
  hideFormulasOf,
  hideOf,
  moveOf,
  moveOntoOf,
  symmetricOf,
} from "./fill/hide.ts";
import {
  checkNamed,
  checkSegments,
  outlineOf,
  segmentNames,
} from "./fill/id-checks.ts";
import { leftOf } from "./fill/left.ts";
import {
  partsOfKinds,
  recordsOfKinds,
  UNIVERSE,
  universesOf,
} from "./fill/locations.ts";
import { markHoldsOf } from "./fill/mark-holds.ts";
import { arrowedOf, letteredOf, numbersOf, saidOf } from "./fill/numbers.ts";
import { tierAliasesOf } from "./fill/params.ts";
import {
  checkPartitions,
  dealtPartitions,
  divideOn,
  growByOf,
  partsSpaceOf,
} from "./fill/partitions.ts";
import { markWhileOf, playOf } from "./fill/play.ts";
import { probedKinds } from "./fill/probed-kinds.ts";
import { probedOf } from "./fill/probes.ts";
import { keepsOf, refuseOf, refusePlacesOf } from "./fill/refuse.ts";
import { rowScoreOf } from "./fill/row-score.ts";
import {
  buildCountOf,
  checkFirst,
  checkSample,
  dealtSample,
  fallbackMostOf,
  sampledValue,
  tourStepsOf,
  withBuildReads,
} from "./fill/sample.ts";
import {
  dealFlag,
  noBoardOf,
  ruledKinds,
  type SettingOut,
  settingsOf,
  unreachedData,
  unreachedOf,
} from "./fill/settings.ts";
import { sightlinesOf } from "./fill/sightlines.ts";
import { endKind, flagKind, markerKind } from "./fill/values.ts";
import { Letters } from "./settings/letters.ts";
import { tiledBy } from "./settings/setting.ts";
import { tierIndex } from "./settings/tiers.ts";

/** The fill board's part of a game's module, in the order it is written. */
export function fillOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const letters = new Letters();
  const settings =
    json.play === undefined ? [] : settingsOf(json, d, env, json.tiers ?? [], letters);
  const lines = [
    ...(json.play === undefined
      ? []
      : [
          "",
          "/** The sort of element the answer's values sit on. */",
          `export const answerSort = ${JSON.stringify(d.answerSort)};`,
        ]),
    ...markWhileOf(json, env, measured),
    ...markHoldsOf(json, d, env, measured),
    ...tieHoldsOf(json, env, measured),
    ...edgeMarkValuesOf(json),
    ...cornerCountOf(json, env, measured),
    ...derivedClues(json, d, env, measured),
    ...playOf(json, d, env, measured),
    ...probedOf(json, d),
    ...probedRowScoreOf(json, d, env, measured),
    ...dealOf(json, d, env, measured, letters, settings),
    ...numbersOf(json, d, env, measured),
    ...leftOf(json, d, env, measured),
  ];
  // After the refusals above, each of which says more of its own case.
  refuseUnjudgedMarks(d.json);
  return lines;
}

/** `scoreRow`, where the description probes a kind by rows. */
function probedRowScoreOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const [kind] = probedKinds(json);
  const probed = kind === undefined ? undefined : json.clues?.[kind].probed;
  return probed?.row === undefined
    ? []
    : rowScoreOf(kind, probed.row, probed.places ?? null, d, env, measured);
}

/**
 * `deal`, what the engine deals a fill game's board by and writes its game
 * ID with: the sample, the codec's segments, the tiers' letters and the
 * sizes; and `clueMax`, each clue kind's largest value at an element, from
 * its `value: range(lo, hi)`, which bounds what a game ID may say. Nothing
 * where there is no `play:`.
 */
/** The clue kinds a modifier adds that the answer derives, each to its
 * modifier: not one at a partition's parts, which a board without the modifier
 * has none of, nor one the deal moves another out to. Each is written as
 * nothing where the board has none, and only a list of walls is. */
function modifierKinds(json: DescriptionJson): object | null {
  const out = Object.entries(json.variations ?? {}).flatMap(([name, v]) =>
    Object.entries(v.add?.clues ?? {}).flatMap(([kind, c]) =>
      UNIVERSE[c.at] === undefined || kind === json.deal?.move?.to
        ? []
        : [[kind, name]],
    ),
  );
  for (const [kind, name] of out)
    if (!(json.id ?? []).some((s) => "wallRuns" in s && s.wallRuns === kind))
      throw new CompileError(
        `variations ${name}: ${kind}, which the id writes as something where there is none`,
      );
  return out.length === 0 ? null : Object.fromEntries(out);
}

/** What the deal says of the kinds only some boards are dealt, by their ruleset
 * or their modifier. */
function kindsOnSome(json: DescriptionJson, id: readonly IdSegmentJson[]): object {
  const modified = modifierKinds(json);
  if (ruledKinds(json).size === 0 && modified === null) return {};
  return { idKinds: id.map(segmentNames), ...present("variationKinds", modified) };
}

/** The deal's hiding fields each need a hide: `stripFrom` and `hideFrom`
 * any, and `symmetric` one whose first kind is at cells: its clues are the
 * symmetric ones. */
function checkHiding(
  json: DescriptionJson,
  hide: readonly HiddenKindOut[] | null,
): void {
  const { stripFrom, hideFrom, symmetric } = json.deal ?? {};
  if (stripFrom !== undefined && hide === null)
    throw new CompileError("deal stripFrom: everyClue, where the deal hides");
  if (hideFrom !== undefined && hide === null)
    throw new CompileError("deal hideFrom: askedTier, where the deal hides");
  if (symmetric !== undefined && json.clues?.[hide?.[0]?.kind ?? ""]?.at !== "cell")
    throw new CompileError(
      "deal symmetric: the symmetry of the first hidden kind's clues, and it is none at a cell",
    );
}

/** The tiers' letters in an ID, one each and distinct: by default each
 * tier's initial. */
function tierLettersOf(json: DescriptionJson, tiers: readonly string[]): string {
  const tierLetters =
    json.tierLetters ?? tiers.map((t) => t[0]?.toLowerCase() ?? "").join("");
  if (tierLetters.length !== tiers.length || new Set(tierLetters).size !== tiers.length)
    throw new CompileError(`tierLetters: ${tierLetters} is not one letter a tier`);
  return tierLetters;
}

/** A retired letter is one an old ID may still hold, so no field takes it. */
function checkRetiredLetters(
  letters: Letters,
  sizeLetters: readonly string[] | string | null,
  unusedLetters: Readonly<Record<string, unknown>> | null,
): void {
  for (const letter of sizeLetters ?? []) letters.claim(letter, "sizeLetters");
  for (const letter of Object.keys(unusedLetters ?? {}))
    if (letters.has(letter))
      throw new CompileError(`unusedLetters: the letter ${letter} is taken`);
}

/** A segment of the ID as the description states it. */
type IdSegmentJson = NonNullable<DescriptionJson["id"]>[number];

/** A kind written as letters is in a segment that writes them: `cells`, or a
 * stream's own number, whose blanks are lowercase and its codes no letter. */
function checkLettered(
  id: readonly IdSegmentJson[],
  lettered: Readonly<Record<string, string>> | null,
): void {
  for (const seg of id) {
    if ("cells" in seg) continue;
    for (const kind of segmentNames(seg)) {
      const letters = lettered?.[kind];
      if (letters === undefined) continue;
      const stream =
        "digits" in seg &&
        seg.digits === kind &&
        seg.codes === undefined &&
        seg.apart === undefined &&
        seg.capitals === undefined &&
        seg.glyphs === undefined &&
        seg.alphabet === undefined &&
        seg.from === undefined;
      if (!stream || !/^[A-Z]+$/.test(letters))
        throw new CompileError(
          `id: ${kind} is letters, which only cells and a stream of its capitals alone write`,
        );
    }
  }
}

/** A segment of the ID as the deal writes it, with what it reads from
 * `play` and the sides it writes. A record's sides of a kind valued 0 or 1
 * are written from both ends, and of one valued 0 to 2 from the end it
 * names. */
function idSegment(
  seg: IdSegmentJson,
  json: DescriptionJson,
  d: Description,
  probed: readonly string[],
) {
  return (
    // A held answer's two values are `play`'s.
    "held" in seg && seg.held !== "bytes"
      ? // A board opened a square at a time lists the squares it cannot
        // open, the other value.
        probed.length > 0 && json.clues?.[probed[0]].probed?.opens !== undefined
        ? { ...seg, of: json.play?.blank, rest: json.play?.primary }
        : { ...seg, of: json.play?.primary, rest: json.play?.blank }
      : // The size the sides wrap by is `play`'s, and the segment reads it.
        "turned" in seg
        ? { ...seg, wraps: json.play?.turns?.wraps }
        : !("records" in seg)
          ? seg
          : flagKind(d, seg.sides)
            ? { ...seg, both: true }
            : endKind(d, seg.sides)
              ? { ...seg, ends: true }
              : seg
  );
}

/** The deal flag that makes the deal hide thoroughly, refused where the
 * deal hides nothing; `null` where the description names none. */
function thoroughOf(
  json: DescriptionJson,
  settings: readonly SettingOut[],
  hides: boolean,
): string | null {
  const thoroughJson = json.deal?.thorough;
  if (thoroughJson === undefined) return null;
  const thorough = dealFlag(settings, thoroughJson, "deal thorough");
  if (!hides)
    throw new CompileError(
      "deal thorough: a setting of how the deal hides, and no hide",
    );
  return thorough;
}

/** What a deal is compiled from: the description as written and as read,
 * the environment, a term's measure, and the settings. */
interface Dealing {
  readonly json: DescriptionJson;
  readonly d: Description;
  readonly env: Env;
  readonly measured: (e: Expr) => Expr;
  readonly settings: readonly SettingOut[];
}

/** The parts of a deal its partitions make: the kinds' parts and records,
 * the sample, the grown, divided and merged partitions, and the kinds dealt
 * one a part. */
function dealPartitions(
  { json, d, env, measured, settings }: Dealing,
  universes: ReturnType<typeof universesOf>,
  partitions: readonly string[],
  tiers: readonly string[],
) {
  const partsOf = partsOfKinds(d, universes);
  const records = recordsOfKinds(
    d,
    universes,
    measured,
    new Set(Object.keys(json.deal?.records ?? {})),
    new Set(probedKinds(json).filter((k) => json.clues?.[k]?.probed?.row)),
  );
  const sample = sampleOf(json);
  const grow = growOf(json);
  const divides = dividesOf(json);
  const dividedNames = divides.map((x) => x.partition);
  const merge = mergeOf(json);
  checkPartitions({ grow, divides, merge, sample }, partitions, tiers, env);
  const divided =
    divides.length === 0 ? null : divides.map((x) => divideOn(x, settings, json));
  // The kinds dealt one a part sit at the parts of one partition divided.
  const oneKind = oneKindDeal(
    json,
    d,
    dividedNames.find((r) => [...d.clueKinds.values()].some((c) => c.at === r)) ??
      dividedNames[0] ??
      null,
    settings,
  );
  return { partsOf, records, sample, grow, merge, divided, oneKind };
}

/** `sizes` as the deal's data states them, `of` a measured one saying only
 * that it is. */
const asStated = (sizes: NonNullable<DescriptionJson["sizes"]>) =>
  Object.fromEntries(
    Object.entries(sizes).map(([name, s]) => [
      name,
      "of" in s ? { ...s, of: true } : s,
    ]),
  );

/** The deal's module lines: the deal, each clue kind's largest value, and
 * the formulas and lists the deal reads. */
function dealLines(
  { json, d, env, measured }: Dealing,
  deal: object,
  {
    grow,
    oneKind,
    tiers,
    sample,
  }: Pick<ReturnType<typeof dealPartitions>, "grow" | "oneKind" | "sample"> & {
    readonly tiers: readonly string[];
  },
): string[] {
  const { max, least } = clueMaxOf(json, d, env, measured);
  return [
    "",
    "/** How the engine deals the board and writes its game ID. */",
    `export const deal = ${JSON.stringify({ ...deal, least })} as const;`,
    "",
    "/** Each clue kind's largest value at an element. */",
    "export const clueMax = {",
    ...max,
    "};",
    ...(grow === null ? [] : growByOf(grow, env)),
    ...refusePlacesOf(json, env),
    ...keepsOf(json, d, env, measured),
    ...sightlinesOf(json, d, env, measured),
    ...fallbackMostOf(json, env),
    ...noBoardOf(json, env),
    ...unreachedOf(json, env),
    ...buildCountOf(json, env),
    ...tourStepsOf(json, env),
    ...(oneKind === null ? [] : suitsOf(oneKind.json, env, measured, tiers)),
    ...hideFormulasOf(json, env, measured),
    ...moveOntoOf(json, env, measured),
    ...spelledOf(json, d),
    ...dictionaryOf(json, env, measured),
    ...(sample !== null && "words" in sample
      ? [
          "",
          "/** The words the sample lays, from the word list. */",
          "export { layWords };",
        ]
      : []),
    ...(sample !== null && "word" in sample
      ? ["", "/** The lists the sample deals a word from. */", "export { wordList };"]
      : []),
  ];
}

/** The kinds valued per element, and what each is per, as the deal's fields. */
function perKindFields(kinds: readonly string[], d: Description, env: Env) {
  const perValue = kinds.filter((k) => env.clues.get(k)?.per === true);
  const perOf = Object.fromEntries(
    perValue.flatMap((k) => {
      const of = d.clueKinds.get(k)?.perOf ?? null;
      return of === null ? [] : [[k, of]];
    }),
  );
  return {
    perValue: present("perValue", perValue.length === 0 ? null : perValue),
    perOf: present("perOf", Object.keys(perOf).length === 0 ? null : perOf),
  };
}

/** The kinds whose values are not written as plain numbers: letters, and
 * numbers with an arrow. */
const wordedKinds = (
  json: DescriptionJson,
  d: Description,
  lettered: Readonly<Record<string, string>> | null,
) => ({
  ...present("lettered", lettered),
  ...present("arrowed", arrowedOf(json, d)),
});

/** What the deal states of its tiers and its params' letters, checked. */
function dealtTierFields(
  json: DescriptionJson,
  d: Description,
  settings: readonly SettingOut[],
  letters: Letters,
  tiers: readonly string[],
  tierLetters: Parameters<typeof tierAliasesOf>[2],
) {
  const tierFlag =
    json.tierFlag === undefined
      ? null
      : {
          letter: json.tierFlag.letter,
          tier: tierIndex(tiers, json.tierFlag.tier, "tierFlag"),
        };
  if (tierFlag !== null) letters.claim(tierFlag.letter, "tierFlag");
  if (json.anyOrder === true && !settings.some(givesWidth))
    throw new CompileError("anyOrder: of params whose width a setting `w` writes");
  const unnamedTier =
    json.unnamedTier === undefined
      ? null
      : tierIndex(tiers, json.unnamedTier, "unnamedTier");
  return {
    tierFlag,
    unnamedTier,
    unusedLetters: json.unusedLetters ?? null,
    sizeLetters: json.sizeLetters ?? null,
    picked: pickedKindsOf(json, d),
    tierAliases: tierAliasesOf(json, tiers, tierLetters),
  };
}

/** How the ID writes the board, checked to name every kind it must. */
function dealtId(
  json: DescriptionJson,
  d: Description,
  env: Env,
  kinds: readonly string[],
  partitions: ReturnType<typeof dealtPartitions>,
) {
  const id =
    json.id ?? kinds.map((k, i) => ({ numbers: k, ...(i > 0 ? { before: "," } : {}) }));
  const outline = outlineOf(json, (kind: string): boolean => markerKind(d, kind));
  // The tally is the params', which the ID does not write.
  // Nor a spelled kind, which is read off the letters.
  const spelled = spelledKindsOf(json);
  const probed = probedKinds(json);
  const written = kinds.filter(
    (k) => k !== tallyKindOf(json) && !(k in spelled) && !probed.includes(k),
  );
  checkNamed(
    id,
    [...written, ...partitions],
    outline === null ? null : offByParams(outline),
  );
  checkSegments(id, d, env, json);
  return { id, outline, probed };
}

type DealtPartitions = ReturnType<typeof dealPartitions>;

function growField(grow: DealtPartitions["grow"], sample: DealtPartitions["sample"]) {
  if (grow === null) return {};
  return {
    grow: {
      partition: grow.partition,
      value: sampledValue(sample),
      ...(grow.closed === undefined ? {} : { closed: grow.closed }),
    },
  };
}

/** The deal's fields of the board it is made on. */
function boardFields(
  json: DescriptionJson,
  outline: ReturnType<typeof dealtId>["outline"],
) {
  const { grid } = json.space;
  const by = tiledBy(json);
  return {
    ...(grid !== undefined && equalTrees(grid.w, grid.h) ? { square: true } : {}),
    ...present("parts", partsSpaceOf(json)),
    ...present("outline", outline),
    ...present("tiling", by === null ? null : { by }),
  };
}

/** The deal's fields of how it takes clues away, and turns a deal down. */
function takenAwayFields(
  json: DescriptionJson,
  d: Description,
  settings: readonly SettingOut[],
  hide: ReturnType<typeof hideOf>,
) {
  const { stripFrom, hideFrom, unreached } = json.deal ?? {};
  return {
    ...present("move", moveOf(json, d, settings, hide)),
    ...present("refuse", refuseOf(json, d)),
    ...(stripFrom === undefined ? {} : { stripFrom }),
    ...(hideFrom === undefined ? {} : { hideFrom }),
    ...present("unreached", unreached && unreachedData(json, json.tiers ?? [])),
  };
}

/** The deal's fields of an answer that is a latin square. */
function latinFields(
  json: DescriptionJson,
  d: Description,
  latin: ReturnType<typeof latinOf>,
) {
  return {
    ...present("latin", latin),
    ...present("onceEach", exchangedOf(json, d, "onceEach")),
    ...present("everySet", exchangedOf(json, d, "everySet")),
  };
}

function dealOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
  letters: Letters,
  settings: readonly SettingOut[],
): string[] {
  if (json.play === undefined) return [];
  const kinds = [...d.clueKinds.keys()];
  const partitions = dealtPartitions(env);
  const { id, outline, probed } = dealtId(json, d, env, kinds, partitions);
  const hide = hideOf(json, d, settings);
  const hides = hide !== null;
  const thorough = thoroughOf(json, settings, hides);
  checkHiding(json, hide);
  const { symmetric } = json.deal ?? {};
  const tiers = json.tiers ?? [];
  const tierLetters = tierLettersOf(json, tiers);
  const universes = universesOf(json, d, env);
  const perKinds = perKindFields(kinds, d, env);
  const { partsOf, records, sample, grow, merge, divided, oneKind } = dealPartitions(
    { json, d, env, measured, settings },
    universes,
    partitions,
    tiers,
  );
  checkSample(json, d, sample, settings, hides);
  const unpair = json.deal?.unpair;
  const latin = latinOf(json, d);
  checkFirst(sample, settings, d);
  const symmetricDeal = symmetricOf(symmetric, settings);
  const tiered = dealtTierFields(json, d, settings, letters, tiers, tierLetters);
  checkRetiredLetters(letters, tiered.sizeLetters, tiered.unusedLetters);
  const lettered = letteredOf(json, d);
  checkLettered(id, lettered);
  const deal = {
    ...boardFields(json, outline),
    settings,
    sample: withBuildReads(dealtSample(json, d, sample, settings), d),
    ...present("hide", hide),
    ...takenAwayFields(json, d, settings, hide),
    ...present("tierFlag", tiered.tierFlag),
    ...present("unusedLetters", tiered.unusedLetters),
    ...present("unnamedTier", tiered.unnamedTier),
    ...present("sizeLetters", tiered.sizeLetters),
    ...present("anyOrder", json.anyOrder ?? null),
    ...present("tierAliases", tiered.tierAliases),
    ...(typeof unpair === "string" ? { unpair } : {}),
    ...latinFields(json, d, latin),
    ...present("symmetric", symmetricDeal),
    ...present("thorough", thorough),
    ...present("divide", divided),
    ...present("merge", merge),
    ...(oneKind === null ? {} : { oneKind: oneKind.deal }),
    ...tiered.picked,
    ...growField(grow, sample),
    // A record's sides of a kind valued 0 or 1 are written from both ends,
    // and of one valued 0 to 2 from the end it names.
    id: id.map((seg) => idSegment(seg, json, d, probed)),
    ...kindsOnSome(json, id),
    universes,
    ...perKinds.perValue,
    ...wordedKinds(json, d, lettered),
    ...present("spelled", json.deal?.spelled ?? null),
    ...present("said", saidOf(json, d)),
    ...perKinds.perOf,
    ...partsOf,
    ...records,
    ...(partitions.length === 0 ? {} : { partitions }),
    tierLetters,
    sizes: json.sizes && asStated(json.sizes),
  };
  return dealLines({ json, d, env, measured, settings }, deal, {
    grow,
    oneKind,
    tiers,
    sample,
  });
}

/** `spelled`, the clues `deal.spelled` reads off a board's letters. */
function spelledOf(json: DescriptionJson, d: Description): string[] {
  const entries = Object.entries(spelledKindsOf(json));
  if (entries.length === 0) return [];
  const read = entries.map(([kind, { letters, lengths }]) => {
    const c = d.clueKinds.get(kind);
    const fields = [...(c?.fields ?? [])];
    if (c?.at !== "board" || fields.length !== 1 || fields[0][1].at !== "cell")
      throw new CompileError(
        `deal spelled ${kind}: a clue at the board with one field at cells`,
      );
    if (d.clueKinds.get(letters)?.at !== "cell")
      throw new CompileError(`deal spelled ${kind}: ${letters} is no clue at cells`);
    const listed = d.clueKinds.get(lengths);
    if (listed?.at !== "board" || !listed.fields.has("len"))
      throw new CompileError(
        `deal spelled ${kind}: ${lengths} is no clue at the board with a field len`,
      );
    return `  ${kind}: spelledTrails(sp, cl.${letters}, cl.${lengths}.len),`;
  });
  return [
    "",
    "/** The clues read off a board's letters as it loads. */",
    "export const spelled = (sp: GridSpace, cl: Dealt) => ({",
    ...read,
    "});",
  ];
}

/** What `play.dictionary` reads of the module: the word list, and the
 * records of its spelled clue the marks still allow. */
function dictionaryOf(
  json: DescriptionJson,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const stated = json.play?.dictionary;
  if (stated === undefined) return [];
  // A board of rows has its own dictionary (`fill/beneath.ts` refused others).
  if (stated.fits === undefined) return [];
  const readsClues = { yes: false };
  const out = new Out(1);
  const v = compileExpr(
    measured(filled(`{k in clues(${stated.of}) where FITS}`, { FITS: stated.fits })),
    new Map<string, Val>(),
    {
      ...env,
      readsClues,
      scratch: null,
      hoist: null,
      boardRoot: null,
      concluding: false,
      memo: false,
      epoch: null,
    },
    out,
  );
  const body = [...out.text(), `  return ${v.code};`];
  return [
    "",
    "/** The words the dictionary lists, from the word list. */",
    "export { commonWords };",
    "",
    `/** The \`${stated.of}\` records the marks still allow. */`,
    `export function dictionaryFits(${[
      "b: Marks",
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
    ].join(", ")}): readonly number[] {`,
    ...body,
    "}",
  ];
}

/** `clueMax`'s methods, each kind's largest value at an element, and each
 * kind's smallest value, which the ID refuses below. */
function clueMaxOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): { max: string[]; least: Record<string, number> } {
  const max: string[] = [];
  const least: Record<string, number> = {};
  for (const [kind, c] of d.clueKinds) {
    if (kind === tallyKindOf(json) || kind in spelledKindsOf(json)) continue;
    const sorts = needAt(env.clues, kind, "the clue kind");
    // A value that is one of the board's elements (a sign's greater end) is
    // written by where it lies, never as a number.
    if (sorts.v.k === "elem") continue;
    // A clue at the board's records are written as their last field.
    const value =
      c.at === "board" ? ([...c.fields].at(-1)?.[1].value ?? null) : c.value;
    const range = value === null ? null : measured(value);
    if (
      range === null ||
      range.k !== "call" ||
      range.fn !== "range" ||
      range.args.length !== 2
    )
      throw new CompileError(
        `clue ${kind}: a fill game's clue values are a range(lo, hi)`,
      );
    const [lo] = range.args;
    if (lo.k !== "num")
      throw new CompileError(
        `clue ${kind}: a fill game's clue values start at a number`,
      );
    least[kind] = lo.v;
    const scratch: string[] = [];
    const out = new Out(2);
    const hi = compileExpr(
      range.args[1],
      new Map<string, Val>([["at", { code: "at", sort: sorts.at }]]),
      answerEnv(env, { yes: false }, scratch),
      out,
    );
    const body = [
      ...scratch.map((s) => `    ${s}`),
      ...out.text(),
      `    return Number(${hi.code});`,
    ];
    // A part's cells are the partition's, which the clues read so far hold.
    max.push(
      `  ${kind}(${param("sp", "GridSpace", body)}, ${param("at", "number", body)}, ${param("cl", "Dealt", body)}): number {`,
      ...body,
      "  },",
    );
  }
  return { max, least };
}
