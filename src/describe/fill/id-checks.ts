/**
 * The checks of a fill game's `id:`, the segments its game ID is written by
 * (`engine/fill/desc.ts`): each segment can write the kind it names, and the
 * ID names every clue kind and dealt partition once. What the compiler
 * reads of a segment kind is a line of {@link SEGMENTS}, keyed as the
 * engine's kinds are, so a kind the compiler cannot read does not compile.
 * The compiler runs under node's type stripping, which cannot load the
 * engine's segment modules, so it reads their types alone.
 */

import type { IdSegment, SegmentKey, SegmentOf } from "../../engine/fill/desc.ts";
import { codeSaid, isNumberCode } from "../../engine/fill/segments/code-said.ts";
import { c2n } from "../../engine/game-id/desc-alphabet.ts";
import type { Outline } from "../../engine/solve/describe-runtime/outline.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import { type Description, type DescriptionJson, dividesOf } from "../description.ts";
import { dealtPartitions } from "./partitions.ts";
import {
  endKind,
  flagKind,
  isElement,
  lowBound,
  markerKind,
  partBound,
  pointBound,
  sizeBound,
  valuesOf,
} from "./values.ts";

/** What a segment's check reads: the whole `id:`, and where in it the
 * segment is. */
interface IdCheck {
  readonly id: readonly IdSegment[];
  readonly i: number;
  readonly d: Description;
  readonly env: Env;
  readonly json: DescriptionJson;
}

/** What the compiler reads of a segment kind, `S` its entry. */
interface SegmentRead<S> {
  /** The clue kinds, or the dealt partition, `seg` writes. */
  names(seg: S): readonly string[];
  /** Refuses `seg` where it cannot write what it names. */
  check(seg: S, cx: IdCheck): void;
}

/** A segment of kind `key` that writes a dealt partition. */
function partition<S>(
  key: "blocks" | "walls" | "pairs",
  name: (seg: S) => string,
): SegmentRead<S> {
  return {
    names: (seg) => [name(seg)],
    check(seg, { env }) {
      const kind = name(seg);
      if (!dealtPartitions(env).includes(kind))
        throw new CompileError(`id: ${key} of ${kind}, which is no dealt partition`);
    },
  };
}

/** Whether `id` writes partition `name` before its `i`th segment. */
const writtenBefore = (id: readonly IdSegment[], i: number, name: string): boolean =>
  id
    .slice(0, i)
    .some(
      (s) =>
        ("blocks" in s && s.blocks === name) ||
        ("walls" in s && s.walls === name) ||
        ("pairs" in s && s.pairs === name),
    );

/** The clue kind `kind`, refused where there is none. */
function clueKind(kind: string, d: Description) {
  const c = d.clueKinds.get(kind);
  if (c === undefined) throw new CompileError(`id: no clue kind ${kind}`);
  return c;
}

/**
 * The clue kind a segment of numbers is of, refused where it is valued an
 * element, which only a record's sides write.
 */
function numbered(kind: string, { d, env }: IdCheck) {
  const c = clueKind(kind, d);
  if (isElement(env, kind))
    throw new CompileError(
      `id: ${kind} is valued an element, which only a record's sides write`,
    );
  return { kind, c, values: valuesOf(d, kind) };
}

/** A segment of one kind's numbers, refused as {@link numbered} refuses
 * it, and by `more` beside. */
function numbers<S>(
  name: (seg: S) => string,
  more: (seg: S, cx: IdCheck, kind: ReturnType<typeof numbered>) => void = () => {},
  /** The kinds it writes beside its own. */
  beside: (seg: S) => readonly string[] = () => [],
): SegmentRead<S> {
  return {
    names: (seg) => [name(seg), ...beside(seg)],
    check(seg, cx) {
      const kind = numbered(name(seg), cx);
      more(seg, cx, kind);
      const { marks = null } = seg as { marks?: Record<string, string> };
      checkMarks(marks, cx, kind.values);
    },
  };
}

/** Refuses a `cells` segment's marks that could not be read back: each a
 * cell's one-valued marker, written by one character that is none of the
 * numbers' own. */
function checkMarks(
  marks: Record<string, string> | null,
  { d }: IdCheck,
  values: readonly number[] | null,
): void {
  for (const [ch, kind] of Object.entries(marks ?? {})) {
    if (!markerKind(d, kind))
      throw new CompileError(
        `id: marks of ${kind}, which is not a cell's one-valued marker`,
      );
    const read = c2n(ch);
    if (ch.length !== 1 || (read !== null && read <= (values?.[1] ?? Infinity)))
      throw new CompileError(`id: the mark ${ch} of ${kind} reads as a number`);
  }
}

/** A stream's codes, each with what it stands for. */
const codesOf = (seg: SegmentOf<"codes">) =>
  Object.entries(seg.codes ?? {}).map(([code, s]) => ({ code, ...codeSaid(s) }));

/** The kinds a stream writes: its own, its codes', and those whose number
 * may follow a code. */
const streamNames = (seg: SegmentOf<"codes">): string[] => [
  ...new Set([
    ...(seg.digits === undefined ? [] : [seg.digits]),
    ...(seg.capitals === undefined ? [] : [seg.capitals]),
    ...(seg.rim === undefined ? [] : [seg.rim]),
    ...codesOf(seg).flatMap((c) =>
      c.follows === null ? [c.kind] : [c.kind, c.follows],
    ),
  ]),
];

/** Refuses capitals' runs of a kind that is no cell's marker, or beside a
 * code that begins with a capital. */
function checkCapitals(seg: SegmentOf<"codes">, { d }: IdCheck): void {
  if (seg.capitals === undefined) return;
  if (!markerKind(d, seg.capitals))
    throw new CompileError(
      `id: capitals of ${seg.capitals}, which is not a cell's one-valued marker`,
    );
  if (codesOf(seg).some((c) => /^[A-Z]/.test(c.code)))
    throw new CompileError("id: capitals, and a code that is one");
}

/** Refuses a rim's numbers on a board with no rim to write them on, or where
 * the stream writes no walls round it or no number of its own. */
function checkRim(seg: SegmentOf<"codes">, { d, json }: IdCheck): void {
  if (seg.rim === undefined) return;
  const outline = json.space.grid?.outline;
  if (outline?.rim === undefined || seg.capitals !== outline.off)
    throw new CompileError(
      `id: rim ${seg.rim}, on a board whose outline has no rim written as capitals`,
    );
  const c = d.clueKinds.get(seg.rim);
  if (seg.digits === undefined || seg.apart === undefined || c?.at !== "cell")
    throw new CompileError(
      `id: rim ${seg.rim}, which is not a cell's number beside whole numbers`,
    );
}

/** Refuses a stream's codes where they cannot be read back: codes of kinds
 * that sit at different places, at a part or on the board, or apart from
 * the segment's own kind's cells; a clue a code could be written by two
 * ways, or a value no code writes; a number standing for a kind where it
 * may be one of the segment's own; and a number after a code that is not
 * a cell's digit. */
function checkCodes(
  seg: SegmentOf<"codes">,
  cx: IdCheck,
  own: ReturnType<typeof numbered> | null,
): void {
  const { d, env } = cx;
  const said = codesOf(seg);
  if (said.length === 0) return;
  const ats = new Set(said.map((s) => d.clueKinds.get(s.kind)?.at));
  const [at] = ats;
  if (at === undefined || ats.size > 1 || env.regions.has(at) || at === "board")
    throw new CompileError(
      "id: codes of kinds that are not all clues at one place of the space",
    );
  if (
    own !== null &&
    ((at !== "cell" && at !== "face") || d.clueKinds.get(own.kind)?.at !== at)
  )
    throw new CompileError(
      `id: codes beside digits of ${own.kind}, not at its cells or faces`,
    );
  for (const c of said) checkCode(seg, cx, own, c);
  // A kind is written by its number after its code, or wholly by the codes
  // of each of its values; the stream's own kind by its digits.
  for (const kind of new Set(said.map((s) => s.kind))) {
    if (kind === own?.kind) continue;
    const numberedCodes = said.filter(
      (s) => s.kind === kind && s.value === null,
    ).length;
    const whole = said.filter((s) => s.kind === kind && s.value !== null);
    const vs = valuesOf(d, kind);
    if (numberedCodes > 1)
      throw new CompileError(
        `id: ${kind} has ${numberedCodes} codes its number follows`,
      );
    if (new Set(whole.map((s) => s.value)).size !== whole.length)
      throw new CompileError(`id: two codes of one value of ${kind}`);
    if (numberedCodes === 0 && (vs === null || whole.length !== vs[1] - vs[0] + 1))
      throw new CompileError(`id: a value of ${kind} that no code writes`);
  }
}

/** A code a stream says, with what it writes. */
type Said = ReturnType<typeof codesOf>[number];

/** Refuses one code: of a kind valued an element, of a value its kind cannot
 * be, beginning with the stream's apart, a number standing for a kind where it
 * may be one of the segment's own, or one a number follows that cannot. */
function checkCode(
  seg: SegmentOf<"codes">,
  { d, env }: IdCheck,
  own: ReturnType<typeof numbered> | null,
  c: Said,
): void {
  const { code, kind, value, follows } = c;
  if (isElement(env, kind))
    throw new CompileError(
      `id: the code ${code} of ${kind}, which is valued an element`,
    );
  const vs = valuesOf(d, kind);
  if (value !== null && vs !== null && (value < vs[0] || value > vs[1]))
    throw new CompileError(
      `id: the code ${code}, ${kind} ${value}, which it cannot be`,
    );
  if (seg.apart !== undefined && code.startsWith(seg.apart))
    throw new CompileError(`id: the code ${code} begins with the stream's apart`);
  if (isNumberCode(code)) {
    if (own === null || value === null || follows !== null)
      throw new CompileError(
        `id: the number ${code}, which stands whole for a kind, in place of one of digits' own`,
      );
    if (own.values === null || Number(code) <= own.values[1])
      throw new CompileError(
        `id: ${code} written for another kind, which a clue of ${own.kind} may be`,
      );
  }
  if (follows !== null) checkFollows(seg, d, c, follows);
}

/** Refuses the number after a code where it is no cell's clue of the values
 * 0 to 9, follows a code holding a number already, or leaves a value
 * unwritten that it cannot be. */
function checkFollows(
  seg: SegmentOf<"codes">,
  d: Description,
  { code, value, unwritten }: Said,
  follows: string,
): void {
  // The number after a code is written straight after it: one digit,
  // or with an apart a whole number, as the stream's own are.
  const tv = valuesOf(d, follows);
  const least = tv?.[0] ?? lowBound(d.clueKinds.get(follows)?.value ?? null);
  if (value === null)
    throw new CompileError(`id: the code ${code} has a number after it twice`);
  if (
    d.clueKinds.get(follows)?.at !== "cell" ||
    least < 0 ||
    (seg.apart === undefined && (tv === null || tv[1] > 9))
  )
    throw new CompileError(
      `id: digits of ${follows} after ${code}, which is not a cell's clue of the values 0 to 9`,
    );
  if (unwritten !== null && (unwritten < least || (tv !== null && unwritten > tv[1])))
    throw new CompileError(
      `id: the code ${code} leaves ${follows} ${unwritten} unwritten, which it cannot be`,
    );
}

/** Refuses `sides` that name a side twice, one way and the other. */
function checkSides(sides: readonly string[]): void {
  const named = sides.map((s) => s.split(" ")[0]);
  if (new Set(named).size !== named.length)
    throw new CompileError(`id: sides ${sides.join(", ")}, a side named twice`);
}

/** Whether a stream writes its own number as one character: the glyph the
 * board draws, a character of the desc alphabet or a letter; or as an arrow's
 * letter and its number. Refuses one that has no character a value. */
function checkOneCharacter(
  seg: SegmentOf<"codes">,
  { kind, values }: ReturnType<typeof numbered>,
  json: DescriptionJson,
): boolean {
  // An arrow's letter begins each clue, so its number is read to its end.
  if (json.clues?.[kind]?.arrowed === true) {
    if (seg.apart !== undefined || seg.from !== undefined || seg.codes !== undefined)
      throw new CompileError(
        `id: digits of ${kind}, arrowed, take no mark, code or count from 0`,
      );
    return true;
  }
  // A glyph is one character, as the board draws the value: an answer's
  // value given or a clue that says one, on a board of numbers.
  if (seg.glyphs === true) {
    if (json.play?.numbers === undefined)
      throw new CompileError(`id: glyphs of ${kind}, on a board that draws none`);
    if (kind !== "given" && json.clues?.[kind]?.glyph !== true)
      throw new CompileError(
        `id: glyphs of ${kind}, which is no given and no clue with \`glyph\``,
      );
    if (seg.apart !== undefined)
      throw new CompileError(`id: glyphs of ${kind}, one character, and an apart`);
    if (codesOf(seg).some((s) => isNumberCode(s.code)))
      throw new CompileError(`id: glyphs of ${kind}, and a number standing for a kind`);
    return true;
  }
  // A character of the desc alphabet is a value, so each value has one.
  if (seg.alphabet === true) {
    const top = values?.[1] ?? Number.POSITIVE_INFINITY;
    if ((values?.[0] ?? -1) < 0 || top > 35)
      throw new CompileError(
        `id: ${kind} in the alphabet, whose values do not run within 0 to 35`,
      );
    if (seg.apart !== undefined || codesOf(seg).some((s) => isNumberCode(s.code)))
      throw new CompileError(
        `id: ${kind} in the alphabet, one character, and an apart or a number code`,
      );
    return true;
  }
  // A letter a value, which `checkLettered` reads.
  return json.clues?.[kind]?.letters !== undefined;
}

/** What the compiler reads of a stream, by either of its keys. */
const STREAM: SegmentRead<SegmentOf<"codes">> = {
  names: streamNames,
  check(seg, cx) {
    const { id, i, d, env, json } = cx;
    if (seg.lastRun === false && i !== id.length - 1)
      throw new CompileError("id: a stream whose last run is left off comes last");
    if (seg.digits === undefined) {
      checkCodes(seg, cx, null);
      checkCapitals(seg, cx);
      checkRim(seg, cx);
      return;
    }
    const own = numbered(seg.digits, cx);
    const { kind, c, values } = own;
    checkCodes(seg, cx, own);
    checkCapitals(seg, cx);
    checkRim(seg, cx);
    if (seg.sides !== undefined && c.at !== "slot")
      throw new CompileError(`id: sides, on digits of ${kind}, which is not at a slot`);
    if (seg.sides !== undefined) checkSides(seg.sides);
    if (checkOneCharacter(seg, own, json)) return;
    // A digit is a clue's value, so every value is one, the most a size
    // bounds it by too (Mathrax's givens, to `w`); with a mark between two
    // side by side, a clue is a whole number of any size.
    const top =
      values?.[1] ??
      partBound(c.value, json) ??
      pointBound(c.value, c.at) ??
      sizeBound(c.value, json.sizes, d.defs);
    // Past 9 a code each writes the value whole (Bridges' `A`, a 10).
    const coded = new Set(
      codesOf(seg).flatMap((s) => (s.kind === kind ? [s.value] : [])),
    );
    const written = (v: number): boolean => v <= 9 || coded.has(v);
    if (
      seg.apart === undefined &&
      ((c.at !== "cell" && c.at !== "point" && c.at !== "face") ||
        (values?.[0] ?? lowBound(c.value)) < 0 ||
        !Number.isFinite(top) ||
        !Array.from({ length: top + 1 }, (_, v) => v).every(written))
    )
      throw new CompileError(
        `id: digits of ${kind}, which is not a cell's, a point's or a face's clue of the values 0 to 9, or past them a code each`,
      );
    // A part's clue is written at the part's first cell (Solo's Killer
    // totals), so its partition is read before it, and nothing else is.
    const partClue = env.regions.has(c.at);
    if (partClue && (!writtenBefore(id, i, c.at) || seg.codes !== undefined))
      throw new CompileError(
        `id: digits of ${kind}, a clue at a part, alone in its segment and after its partition`,
      );
    if (seg.apart !== undefined && c.at !== "cell" && c.at !== "point" && !partClue)
      throw new CompileError(`id: digits of ${kind}, which is not a cell's clue`);
  },
};

/** What the compiler reads of a kind's numbers. */
const NUMBERS = numbers<SegmentOf<"numbers">>(
  (seg) => seg.numbers,
  (seg, { json, id, i, env }, { kind, c }) => {
    // Records read a binding are as many as the board deals, so they are
    // read to the desc's end.
    if (json.deal?.records?.[kind] !== undefined && i !== id.length - 1)
      throw new CompileError(
        `id: numbers of ${kind}, whose records the deal reads a binding, end the desc, and come last`,
      );
    if (seg.byValue === true && env.clues.get(kind)?.per !== true)
      throw new CompileError(
        `id: numbers of ${kind} by value, which is not one a value`,
      );
    // A character a value, so a value is one, and an absent one too.
    if (seg.alphabet === true) {
      if (seg.hidden?.length !== 1 || /[0-9a-zA-Z]/.test(seg.hidden))
        throw new CompileError(
          `id: numbers of ${kind} in the alphabet, with no hidden mark of one character outside it`,
        );
      if (c.at === "board" || c.list)
        throw new CompileError(
          `id: numbers of ${kind} in the alphabet, which is no clue of one number at an element`,
        );
    }
    if (seg.sides === undefined) return;
    if (c.at !== "slot")
      throw new CompileError(
        `id: sides, on numbers of ${kind}, which is not at a slot`,
      );
    checkSides(seg.sides);
  },
);

/** Refuses a line's signed number (`ends`) off a kind at lines, or one whose
 * clue is not a cell's direction. */
function checkEnds(seg: SegmentOf<"numbers">, d: Description): void {
  if (seg.ends === undefined) return;
  const { sign, kind, columns, rows } = seg.ends;
  const c = clueKind(kind, d);
  const values = valuesOf(d, kind);
  if (clueKind(seg.numbers, d).at !== "line" || c.at !== "cell")
    throw new CompileError(
      `id: ends of ${kind}, which is not a cell's clue at a line's number`,
    );
  if (
    values === null ||
    Math.min(columns, rows) < values[0] ||
    Math.max(columns, rows) > values[1]
  )
    throw new CompileError(`id: ends of ${kind}, a direction it cannot be`);
  if (/^[0-9]/.test(sign))
    throw new CompileError(`id: ends' sign ${sign}, which reads as a number`);
}

/** An answer dealt at the first probe (`held: bitmap`) is drawn round that
 * probe by its count alone (`engine/fill/first-deal.ts`). */
function checkDealtAtProbe(seg: SegmentOf<"held">, json: DescriptionJson): void {
  const count = seg.held === "bitmap" ? seg.count : undefined;
  if (seg.held !== "bitmap") {
    if ("count" in seg)
      throw new CompileError(`id: held ${seg.held}, which lists the cells it holds`);
    return;
  }
  const refuse = (why: string): never => {
    throw new CompileError(`id: held bitmap, ${why}`);
  };
  if (count === undefined) refuse("with no count");
  // The answer is mended until the whole ladder finishes it.
  if ((json.tiers?.length ?? 0) > 1) refuse("on a board of more than one tier");
  const floods = Object.values(json.clues ?? {}).some(
    (c) => c.probed?.floods !== undefined,
  );
  if (!floods) refuse("on a board whose first probe floods from no clue");
  const sample = json.deal?.sample;
  if (
    sample === undefined ||
    !("pinned" in sample) ||
    sample.pinned.from !== count ||
    sample.pinned.to !== count
  )
    refuse(`and the deal's sample draws no ${count} of them`);
}

const SEGMENTS: { readonly [K in SegmentKey]: SegmentRead<SegmentOf<K>> } = {
  blocks: partition("blocks", (seg) => seg.blocks),
  walls: partition("walls", (seg) => seg.walls),
  // A square's letter is its value's place among them, and a number's at most
  // one a square.
  each: {
    names: (seg) => [seg.given, seg.each],
    check(seg, { d }) {
      const values = valuesOf(d, seg.each);
      const letters = values === null ? 0 : values[1] - values[0] + 1;
      if (
        clueKind(seg.each, d).at !== "cell" ||
        clueKind(seg.given, d).at !== "cell" ||
        new Set(seg.letters).size !== letters ||
        seg.letters.length !== letters ||
        /[0-9]/.test(seg.letters)
      )
        throw new CompileError(
          `id: each of ${seg.each}, which is no clue at a cell with a letter a value beside ${seg.given}'s numbers`,
        );
    },
  },
  held: {
    names: () => [],
    check: (seg, { id, i, json }) => {
      if (i !== id.length - 1) throw new CompileError("id: held ends the desc");
      checkDealtAtProbe(seg, json);
      if (seg.held === "bytes") {
        if (json.answer.value.sort !== "cell")
          throw new CompileError("id: held bytes is an answer of a board's cells");
        return;
      }
      const { primary, blank } = json.play ?? {};
      if (
        json.answer.value.sort !== "cell" ||
        primary === undefined ||
        blank === undefined ||
        primary === blank
      )
        throw new CompileError(
          "id: held is an answer of a board's cells, of `play.primary` or `play.blank`",
        );
      for (const side of seg.held === "places" ? ["w", "h"] : []) {
        const most = json.sizes[side]?.max;
        if (most === undefined || most > 255)
          throw new CompileError(`id: held writes ${side} in a byte, so bound it`);
      }
    },
  },
  bands: {
    names: () => [],
    check(_, { json }) {
      if (json.play?.bands === undefined)
        throw new CompileError("id: bands, which are a board of `play.bands`");
    },
  },
  shown: {
    names: (seg) => [seg.shown],
    check(seg, { json }) {
      const cards = json.play?.cards;
      if (cards?.kind !== seg.shown || cards.stones !== seg.stones)
        throw new CompileError(
          `id: shown ${seg.shown} by ${seg.stones}, which are not \`play.cards\``,
        );
    },
  },
  turned: {
    names: (seg) => [seg.turned, seg.wall],
    check(seg, { json }) {
      const turns = json.play?.turns;
      if (turns?.piece !== seg.turned || turns.wall !== seg.wall)
        throw new CompileError(
          `id: turned ${seg.turned} and ${seg.wall}, which are not \`play.turns\``,
        );
    },
  },
  wallRuns: {
    names: (seg) => [seg.wallRuns],
    check(seg, { d }) {
      const kind = seg.wallRuns;
      const values = valuesOf(d, kind);
      if (clueKind(kind, d).at !== "edge" || values?.[0] !== 1 || values[1] !== 1)
        throw new CompileError(
          `id: wallRuns of ${kind}, which is no clue kind at an edge of the value 1`,
        );
    },
  },
  // The edge list writes the squares a board of parts is divided on, and
  // no partition of its cells.
  borders: {
    names: (seg) => [seg.borders],
    check(seg, { json }) {
      if (json.space.parts?.of !== seg.borders)
        throw new CompileError(
          `id: borders of ${seg.borders}, which is no board of parts' squares`,
        );
    },
  },
  // A letter a cell says where its partner lies, so only a partition the
  // deal lays as dominoes is written so.
  pairs: {
    names: (seg) => [seg.pairs],
    check(seg, cx) {
      partition("pairs", (s: typeof seg) => s.pairs).check(seg, cx);
      if (!dividesOf(cx.json).some((x) => x.partition === seg.pairs && "dominoes" in x))
        throw new CompileError(
          `id: pairs of ${seg.pairs}, which the deal does not lay as dominoes`,
        );
    },
  },
  parts: {
    // A part's one clue is named by its code; the partition is the
    // `blocks` or `walls` segment's.
    names: (seg) => [...new Set(Object.values(seg.codes).map((s) => codeSaid(s).kind))],
    check(seg, { id, i, d, env }) {
      if (!env.regions.has(seg.parts))
        throw new CompileError(
          `id: parts of ${seg.parts}, which is no dealt partition`,
        );
      // A part holds one clue, so its code says its kind, and its number
      // follows.
      for (const [code, s] of Object.entries(seg.codes)) {
        const { kind: k, value, follows } = codeSaid(s);
        const at = d.clueKinds.get(k)?.at;
        if (at !== seg.parts || isElement(env, k) || value !== null || follows !== null)
          throw new CompileError(
            `id: parts' code ${code} for ${s}, which is no number at a part of ${seg.parts}`,
          );
      }
      // Each part is written after the partition, which says where it is.
      if (!writtenBefore(id, i, seg.parts))
        throw new CompileError(`id: parts of ${seg.parts} before the partition itself`);
    },
  },
  records: {
    names: (seg) => [seg.records, seg.sides],
    check(seg, { d, env }) {
      const kind = seg.records;
      const c = clueKind(kind, d);
      // 0 is a record's cell with no clue, so no clue is 0.
      const lo = c.value?.k === "call" ? c.value.args[0] : undefined;
      if (c.at !== "cell" || isElement(env, kind) || lo?.k !== "num" || lo.v < 1)
        throw new CompileError(
          `id: records of ${kind}, which is not a cell's number from 1 up`,
        );
      const sides = d.clueKinds.get(seg.sides);
      if (
        sides?.at !== "edge" ||
        !(isElement(env, seg.sides) || flagKind(d, seg.sides) || endKind(d, seg.sides))
      )
        throw new CompileError(
          `id: sides of ${seg.sides}, which is not an edge's clue valued one of its ends, nor 0 or 1 at every edge, nor 0 to 2`,
        );
      // A number counted from 0 writes value 1 as 0, the mark of a cell with
      // no clue unless another is named.
      if (seg.from === 0 && seg.hidden === undefined)
        throw new CompileError(`id: records of ${kind} from 0, with no hidden`);
      // What a cell with no clue is written as must not read as a number or
      // a side.
      if (seg.hidden !== undefined && /[0-9URDL,]/.test(seg.hidden))
        throw new CompileError(
          `id: records' hidden ${seg.hidden}, which reads as a number, a side or a comma`,
        );
    },
  },
  runs: numbers(
    (seg) => seg.runs,
    (_seg, { d }, { kind }) => {
      if (!markerKind(d, kind))
        throw new CompileError(
          `id: runs of ${kind}, which is not a cell's one-valued marker`,
        );
    },
  ),
  spans: numbers(
    (seg) => seg.spans,
    (_seg, { d }, { kind }) => {
      if (!markerKind(d, kind))
        throw new CompileError(
          `id: spans of ${kind}, which is not a cell's one-valued marker`,
        );
    },
  ),
  dots: numbers(
    (seg) => seg.dots,
    (seg, { id, i }, { kind, c, values }) => {
      // A dot run's case is its value, one of two.
      if (
        (c.at !== "cell" && c.at !== "center") ||
        values === null ||
        values[1] - values[0] !== 1 ||
        [...seg.cases].sort((a, b) => a - b).join() !== values.join()
      )
        throw new CompileError(
          `id: dots of ${kind}, which is not a cell's or a center's clue of the values ${seg.cases.join(" and ")}`,
        );
      if (i !== id.length - 1)
        throw new CompileError(`id: dots of ${kind} end the desc, and come last`);
    },
  ),
  cells: numbers(
    (seg) => seg.cells,
    (seg, { json }, { kind, c }) => {
      if (c.at !== "cell")
        throw new CompileError(`id: cells of ${kind}, which is not a cell's clue`);
      if (seg.bracketed === true && json.clues?.[kind]?.letters !== undefined)
        throw new CompileError(
          `id: cells of ${kind} bracketed, and written as letters`,
        );
    },
    (seg) => Object.values(seg.marks ?? {}),
  ),
  letterRuns: numbers(
    (seg) => seg.letterRuns,
    (_seg, _cx, { kind, c, values }) => {
      if (c.at !== "cell" || values === null || values[0] < 1 || values[1] > 26)
        throw new CompileError(
          `id: letterRuns of ${kind}, which is not a cell's letter of 1 to 26`,
        );
    },
  ),
  lists: numbers((seg) => seg.lists),
  repeated: numbers(
    (seg) => seg.repeated,
    (_seg, { d }, { kind, c }) => {
      const len = [...c.fields][0]?.[1].value;
      if (c.at !== "board" || d.clueKinds.get(kind)?.fields.size !== 2 || !len)
        throw new CompileError(
          `id: repeated of ${kind}, which is not a clue at the board of two fields`,
        );
    },
  ),
  numbers: {
    names: (seg) =>
      seg.ends === undefined ? [seg.numbers] : [seg.numbers, seg.ends.kind],
    check(seg, cx) {
      NUMBERS.check(seg, cx);
      checkEnds(seg, cx.d);
    },
  },
  // Last, as `engine/fill/desc.ts` holds them: a `parts` entry holds
  // `codes` too.
  codes: STREAM,
  digits: STREAM,
  capitals: STREAM,
};

const KEYS = Object.keys(SEGMENTS) as SegmentKey[];

/** What the compiler reads of the kind `seg` is. */
function readOf(seg: IdSegment): SegmentRead<IdSegment> {
  const key = KEYS.find((k) => k in seg);
  if (key === undefined)
    throw new CompileError(`id: no segment kind for ${JSON.stringify(seg)}`);
  // `key` is in `seg`, so `seg` is the kind's own entry.
  return SEGMENTS[key] as SegmentRead<IdSegment>;
}

/** The clue kinds, or the dealt partition, `seg` writes. */
export const segmentNames = (seg: IdSegment): readonly string[] =>
  readOf(seg).names(seg);

/** Refuses an `id:` segment that cannot write the kind it names. */
export function checkSegments(
  id: readonly IdSegment[],
  d: Description,
  env: Env,
  json: DescriptionJson,
): void {
  for (const [i, seg] of id.entries()) {
    readOf(seg).check(seg, { id, i, d, env, json });
    // Only `numbers` writes a clue one a value, each element's values in
    // turn.
    if (!("numbers" in seg))
      for (const kind of readOf(seg).names(seg))
        if (env.clues.get(kind)?.per === true)
          throw new CompileError(`id: ${kind} is one a value, which numbers writes`);
  }
}

/** The grid's outline as the deal holds it, its off kind held to be a cell's
 * marker, its shapes read off the settings `choices` and its rim a
 * variation; `null` on a grid with none. */
export function outlineOf(
  json: DescriptionJson,
  isMarker: (kind: string) => boolean,
): Outline | null {
  const outline = json.space.grid?.outline;
  const shaping = typeof outline?.shape === "object" ? outline.shape.by : undefined;
  for (const [id, s] of Object.entries(json.settings ?? {}))
    if (id !== shaping && s.choices?.some((c) => c.outline !== undefined))
      throw new CompileError(
        `settings ${id}: an outline, which no \`space.grid.outline\` reads`,
      );
  if (outline === undefined) return null;
  const { off, shape, rim } = outline;
  if (!isMarker(off))
    throw new CompileError(
      `space outline: off ${off}, which is not a cell's one-valued marker`,
    );
  if (rim !== undefined && json.variations?.[rim] === undefined)
    throw new CompileError(`space outline: rim ${rim}, which is no variation`);
  if (shape === "dealt" && json.answer.value.sort !== "edge")
    throw new CompileError(
      "space outline: dealt, on an answer in the squares, which no wall leaves out",
    );
  return {
    off,
    shape: typeof shape === "string" ? shape : shapesBy(json, shape.by),
    ...(rim === undefined ? {} : { rim }),
  };
}

/** The shape the setting `by`'s choices give a board, by its size. */
function shapesBy(json: DescriptionJson, by: string): Outline["shape"] {
  const s = json.settings?.[by];
  const range = json.sizes[by];
  const shapes = (s?.choices ?? []).flatMap((c) => c.outline ?? []);
  if (s?.gives !== "size" || range === undefined || shapes.length !== s.choices?.length)
    throw new CompileError(
      `space outline: shape by ${by}, no setting of a size whose every choice gives an outline`,
    );
  return { by, from: range.min, usual: s.default ?? 0, shapes };
}

/** Refuses an ID that names a clue kind or partition other than once. The
 * squares off an outline may hold its `off` kind unwritten, so the ID may name
 * it nowhere. */
export function checkNamed(
  id: readonly IdSegment[],
  kinds: readonly string[],
  outside: string | null,
): void {
  const named = id.flatMap((seg) => readOf(seg).names(seg));
  for (const kind of kinds) {
    const n = named.filter((k) => k === kind).length;
    if (n !== 1 && !(n === 0 && kind === outside))
      throw new CompileError(`id: clue kind or partition ${kind} is not named once`);
  }
}
