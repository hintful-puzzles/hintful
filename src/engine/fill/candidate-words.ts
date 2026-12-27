/**
 * What a candidate fill's hint says of a step (`candidates.ts`): the board's words for its cells and values, why a value is placed or struck, what a note holds, and the words of a walk's last firing and a part.
 */

import { CELL, joinOr, type Narration, type Sentence } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { variationFlags } from "../game-id/settings/settings.ts";
import type { Mark } from "../hint/candidate-hint.ts";
import {
  cleanObviousText,
  cleanStruckText,
  type LatinVocab,
  latinPremise,
  narrateLatinReason,
  noteText,
  placedRulesOut,
  populateText,
} from "../hint/hint-text.ts";
import { singleReasonOf } from "../hint/latin-hint.ts";
import { type StepTable, type StepType, stepVoice } from "../hint/step-voice.ts";
import type { DupReason } from "../solve/cell-marks.ts";
import type { Partition } from "../solve/describe-runtime.ts";
import { type FillBoard, spaceOf } from "./board.ts";
import type { FillRegion } from "./candidate-regions.ts";
import type {
  CandidateCx,
  CandidateFillModule,
  PlanOf,
  Reason,
  Repeat,
  WalkVoice,
} from "./candidates.ts";
import { featuresSaid, strikePressesSaid } from "./features.ts";
import { boardGlyphs, spokenOf } from "./glyphs.ts";
import type { WalkStep } from "./walk-steps.ts";

/** The words a hint on `board` says its values and squares by: each value its
 * glyph, its picture's name or its features, and what a value is called, by
 * the board's ruleset. */
export function vocabOf(module: CandidateFillModule, board: FillBoard): LatinVocab {
  const features = module.play?.numbers?.features;
  const { featuresOf } = module;
  const glyphs = boardGlyphs(module, spaceOf(module, board), board.dealt);
  return {
    noun: module.WORDS?.value ?? glyphs.noun,
    value:
      features === undefined || featuresOf === undefined
        ? spokenOf(module, glyphs)
        : (d: number) => featuresSaid(d, features, featuresOf),
    cell: module.WORDS?.cell ?? "square",
    // A picture's name is a thing a square is ("a ghost"), unless the square
    // takes it by a verb of its own, as a way ("point up").
    ...(module.play?.numbers?.pictures?.names === undefined ||
    module.WORDS?.be !== undefined
      ? {}
      : { article: true }),
    ...(module.WORDS?.be === undefined ? {} : { be: module.WORDS.be }),
    ...(module.WORDS?.alongside === undefined
      ? {}
      : { beside: module.WORDS.alongside }),
  };
}

/** Why a single is forced: the library's reason, or a hidden single in a
 * region of no line, as the region its unit is. */
export function singleReason(
  n: number,
  why: Parameters<PlanOf["singleReason"]>[1],
  w: number,
): Reason {
  return why.kind !== "hidden" || why.region.line !== undefined
    ? singleReasonOf(n, why as Parameters<typeof singleReasonOf>[1])
    : {
        kind: "hiddenSingle",
        n,
        unit: {
          name: why.region.name,
          cells: why.region.cells.map((c) => ({
            x: c % w,
            y: Math.floor(c / w),
          })),
        },
      };
}

/** What a placing step of the walk says. */
export function placeWords(
  cx: CandidateCx,
  { partSingle, parts, words, vocab, regions }: WalkVoice,
  w: number,
  {
    m,
    reason,
    continues,
  }: { readonly m: Mark; readonly reason: Reason; readonly continues: boolean },
): ReturnType<PlanOf["placeWords"]> {
  if (!cx.isOwn(reason)) {
    if (
      partSingle !== null &&
      reason.kind === "hiddenSingle" &&
      "unit" in reason &&
      parts.has(reason.unit.name)
    )
      return { words: partSingle(m, reason.unit.cells) };
    return {
      words:
        words !== null && reason.kind === "regionsFull"
          ? words.regionsFull(m)
          : narrateLatinReason(
              reason.kind === "regionsFull"
                ? { ...reason, regions: eitherOf(regions.at(m)) }
                : reason,
              m,
              w,
              vocab,
            ),
    };
  }
  if (reason.say === undefined)
    throw new Error(`${reason.kind} strikes, and places nothing`);
  return { words: reason.say(continues) };
}

/** What a striking step of the walk says, and on a board of features the
 * presses it makes. */
export function strikeWords(
  { module, isOwn }: CandidateCx,
  { vocab, last, words, regions }: WalkVoice,
  board: {
    readonly w: number;
    readonly pencil: Int32Array;
    readonly repeat: Repeat;
  },
  { marks, reason }: { readonly marks: readonly Mark[]; readonly reason: Reason },
): ReturnType<PlanOf["strikeWords"]> {
  const features = module.play?.numbers?.features;
  const { featuresOf } = module;
  const pressed =
    features === undefined || featuresOf === undefined
      ? null
      : strikePressesSaid(marks, board.w, board.pencil, features, featuresOf);
  const said = (() => {
    if (!isOwn(reason)) {
      const where = `from the other ${vocab.cell}s`;
      if (reason.kind === "dup" && last !== null && reason.n === board.repeat?.value)
        return { premise: last(reason, marks), where };
      if (reason.kind !== "dup") return latinPremise(reason, marks, vocab);
      const reach =
        words?.cull(reason.n) ?? eitherOf(regions.at({ x: reason.px, y: reason.py }));
      return { premise: placedRulesOut(reason, vocab.value, reach), where };
    }
    if (reason.premise === undefined)
      throw new Error(`${reason.kind} places, and strikes nothing`);
    return {
      premise: reason.premise,
      ...(reason.reads === undefined ? {} : { reads: reason.reads }),
    };
  })();
  return pressed === null ? said : { ...said, pressed };
}

/** What the walk's steps about the notes themselves say. */
export function noteWords({ vocab, words, regions }: WalkVoice): PlanOf["notes"] {
  return {
    populate: populateText(vocab.noun, vocab.cell),
    cleanObvious:
      words?.clean ??
      ((marks) =>
        cleanObviousText(vocab.noun, eitherOf(regions.board), vocab.cell)(marks)),
    note: (at, values, every) =>
      words !== null
        ? words.note(at, values, every)
        : noteText(at, values.map(vocab.value), every, {
            noun: vocab.noun,
            regions: regions.board.length === 0 ? null : eitherOf(regions.at(at)),
            cell: vocab.cell,
          }),
  };
}

/** The kinds of region a placed value may not repeat in, by the names the
 * board's units and parts have. */
export interface WalkRegions {
  /** Those of the cell at `at`: no diagonal where it is on none. */
  at(at: Point): readonly string[];
  /** Those of any cell. */
  readonly board: readonly string[];
}

const LINES = { row: "row", col: "column" } as const;

/** `names` as a sentence says them: "row, column or block". */
function eitherOf(names: readonly string[]): string {
  if (names.length === 0)
    throw new Error("a placed value rules out no other cell, and a step says it does");
  return joinOr(names);
}

/** The {@link WalkRegions} of `board`: its rows and columns, then its other
 * units and the parts its rules hold distinct (`regions`, a cell's each),
 * then the parts its placing techniques strike a placed value from
 * (`sharedParts`), a part of one cell forbidding nothing. */
export function regionsSaid(
  module: CandidateFillModule,
  board: FillBoard,
  regions: readonly (readonly FillRegion[])[],
): WalkRegions {
  const shared = (module.sharedParts ?? [])
    .filter(({ variation: v }) => v === undefined || board.variations.includes(v))
    .map(({ name }) => ({ name, part: board.dealt[name] as Partition }));
  const cells = regions.map((of, c) => {
    const lines = (["row", "col"] as const)
      .filter((line) => of.some((r) => r.line === line))
      .map((line) => LINES[line]);
    const others = of.flatMap((r) => (r.line === undefined ? [r.name] : []));
    const parts = shared
      .filter(({ part }) => part.cells[part.of[c]].length > 1)
      .map(({ name }) => name);
    // A cell on both diagonals says "diagonal" once.
    return [...new Set([...lines, ...others, ...parts])];
  });
  // A cell with the most regions gives their order.
  const longestFirst = [...cells].sort((a, b) => b.length - a.length);
  return {
    at: ({ x, y }) => cells[y * board.w + x],
    board: [...new Set(longestFirst.flat())],
  };
}

/** The walk's words the description states for `board`, each told the
 * board's sizes beside its own terms; `null` where it states none, and the
 * walk names the regions a placed value may not repeat in. */
export function walkWords(
  { module, walkSteps, dealtFull }: CandidateCx,
  board: FillBoard,
) {
  // Full notes leave the walk none of these steps (`walkStepsOf`).
  if (walkSteps === null || dealtFull) return null;
  const { voice, said } = stepsOn(module, board, walkSteps);
  const sentence = (id: WalkStep, ring: readonly Point[], terms: object): Sentence =>
    voice.sentence(id, said(ring, terms));
  const move = (id: WalkStep, terms: object): string =>
    voice.part(id, "move", said([], terms)).text;
  return {
    clean: cleanStruckText(move("clean", {})),
    note: (at: Point, values: number[], every: boolean): Sentence =>
      sentence("note", [at], { vs: values, unruled: every }),
    cull: (n: number): string => move("cull", { n }),
    regionsFull: (m: Mark): Sentence => sentence("regionsFull", [m], { n: m.n }),
  };
}

/** What the cull of a value a unit holds more than once says on `board`
 * (`REPEAT_STEPS`): the value just placed, at the cell `placed`, is the last
 * its row or column holds, and so leaves the `struck` notes; `null` where the
 * description words none. */
export function lastWords(module: CandidateFillModule, board: FillBoard) {
  const steps = module.STEPS;
  if (steps === undefined || !Object.hasOwn(steps, "last")) return null;
  const { voice, said } = stepsOn(module, board, steps);
  return (reason: DupReason, struck: readonly Mark[]): Narration => {
    const row = struck.some((m) => m.y === reason.py);
    const col = struck.some((m) => m.x === reason.px);
    if (struck.some((m) => m.y !== reason.py && m.x !== reason.px))
      throw new Error("a repeated value's cull reaches past its row and column");
    const at = { x: reason.px, y: reason.py };
    return voice.premise("last", {
      ...said([], { n: reason.n, axis: row ? "row" : "column", both: row && col }),
      marks: { outline: { cell: [at] } },
    });
  };
}

/** What a hidden single in a part of a partition the rules hold distinct says
 * on `board` (`PART_STEPS`), its mark the part `area` striped; `null` where
 * the description words none, and the walk says a unit's. */
export function partWords(module: CandidateFillModule, board: FillBoard) {
  const steps = module.STEPS;
  if (steps === undefined || !Object.hasOwn(steps, "hiddenSingle")) return null;
  const { voice, said } = stepsOn(module, board, steps);
  return (m: Mark, area: readonly Point[]): Sentence =>
    voice.sentence("hiddenSingle", {
      ...said([m], { n: m.n, size: area.length }),
      marks: { stripes: { cell: area } },
    });
}

/** The description's `steps` spoken on `board`, each told the board's sizes
 * and its variations beside its own terms. Their terms are what the walk gives
 * each (`walk-steps.ts`), which the compiler held the description to. */
function stepsOn(
  module: CandidateFillModule,
  board: FillBoard,
  steps: NonNullable<CandidateFillModule["STEPS"]>,
) {
  const vocab = vocabOf(module, board);
  const voice = stepVoice<Readonly<Record<string, StepType>>, Point>(
    steps as unknown as StepTable<Readonly<Record<string, StepType>>>,
    {
      kind: CELL,
      value: vocab.value,
      noun: vocab.cell,
      valueNoun: vocab.noun,
      ...(vocab.be === undefined ? {} : { be: vocab.be }),
    },
  );
  const dealt = board.dealt as Readonly<Record<string, unknown>>;
  const sizes = Object.fromEntries(
    Object.keys(module.deal?.sizes ?? {}).flatMap((k) =>
      typeof dealt[k] === "number" ? [[k, dealt[k]]] : [],
    ),
  );
  // Each variation the player switches on, a flag by its name.
  const flags = Object.fromEntries(
    (module.deal === undefined ? [] : variationFlags(module.deal)).map((s) => [
      s.id,
      board.variations.includes(s.id),
    ]),
  );
  const said = (ring: readonly Point[], terms: object) => ({
    ring,
    terms: { ...sizes, ...flags, ...terms },
  });
  return { voice, said };
}
