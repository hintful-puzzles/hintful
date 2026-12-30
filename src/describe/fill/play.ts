/**
 * How the player fills a fill game's board (`engine/fill/play.ts`'s
 * `FillPlay`), from the description's `play:`, with what the board reads of
 * the values beside it: the domain, the wash, the labels, and whether a
 * mark may stand.
 */

import { PENTOMINO_LETTERS } from "../../engine/board/pentominoes.ts";
import { TETROMINOES } from "../../engine/board/tetrominoes.ts";
import { waysOf } from "../../engine/fill/glyphs.ts";
import { compileExpr } from "../compile-expr.ts";
import {
  type ClueKind,
  CompileError,
  type Env,
  elem,
  expect,
  isMask,
  moduleJson,
  NUM,
  Out,
  type Val,
} from "../compile-sorts.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";
import { type Expr, equalTrees, isName, nameOf } from "../expr.ts";
import { checkBeneath, recordHoldsOf } from "./beneath.ts";
import { checkClosed, closedOf } from "./closed.ts";
import { faceMarks, notedMarks } from "./edge-marks.ts";
import { answerEnv, param } from "./emit.ts";
import { checkFeatures, featuresOfFn } from "./features.ts";
import { checkFollow, toOfFn } from "./follow.ts";
import { checkLines } from "./lines.ts";
import { linksOf } from "./links.ts";
import { checkGaps, checkSigns, marginsOf } from "./locations.ts";
import { boundsOf, menuOf, sizeOf } from "./menu.ts";
import { checkWalkSteps, notesOf } from "./notes.ts";
import {
  checkKeypad,
  checkNumbers,
  checkValues,
  glyphCluesOf,
} from "./placed-values.ts";
import { checkReasoning } from "./reasoning.ts";
import { recordSitesOf } from "./records.ts";
import { checkSequence } from "./sequence.ts";
import { checkSharedBoard } from "./shared-board.ts";
import {
  finishedCellsOf,
  highlightedOf,
  lineCountOf,
  ordersLinesOf,
  wallsOf,
  washedOf,
} from "./tests-of.ts";
import { checkTurns } from "./turns.ts";
import { isValueAt } from "./values.ts";
import { checkClick, checkWhole, wholeOthersOf } from "./whole.ts";

/**
 * `markWhile(g, sp, cl, c)`: whether the mark on cell `c` may stand on the
 * values `g`, from the one cell mark's `while`. Nothing where no mark states
 * one.
 */
export function markWhileOf(
  json: DescriptionJson,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const stated = Object.entries(json.marks ?? {}).filter(
    ([, m]) => m.while !== undefined,
  );
  if (stated.length === 0) return [];
  if (stated.length > 1 || stated[0][1].sort !== "cell" || env.cellMark === null)
    throw new CompileError(
      `${stated.map(([n]) => n).join(", ")}: \`while\` is the one cell mark's that names a clue`,
    );
  const [name, m] = stated[0];
  const readsClues = { yes: false };
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(m.while as Expr),
    new Map<string, Val>([["at", { code: "c", sort: elem("cell") }]]),
    answerEnv(env, readsClues, scratch),
    out,
  );
  expect(v, "bool", `mark ${name} while`);
  const body = [...scratch.map((s) => `  ${s}`), ...out.text(), `  return ${v.code};`];
  return [
    "",
    `/** Whether the ${name} on cell \`c\` may stand on the values \`g\`: its`,
    " * `while`. An edit drops a mark that may not. */",
    `export function markWhile(${[
      "g: ArrayLike<number>",
      param("sp", "GridSpace", body),
      param("cl", "Dealt", body),
      "c: number",
    ].join(", ")}): boolean {`,
    ...body,
    "}",
  ];
}

/** Refuses `play.picks` off an answer on the edges, where a right press on a
 * square is that square's verb, or naming no clue kind at a cell. */
function checkPicks(json: DescriptionJson, d: Description, p: PlayJson): void {
  if (p.picks === undefined) return;
  if (json.answer.value.sort !== "edge" || d.clueKinds.get(p.picks)?.at !== "cell")
    throw new CompileError(
      `play picks: ${p.picks} is not a clue kind at a cell on an answer on the edges`,
    );
}

/** Refuses `play.sets` but over the kind `deal.everySet` deals, on a board
 * whose parts are the edges holding `alone`. */
function checkSets(json: DescriptionJson, p: PlayJson): void {
  if (p.sets === undefined) return;
  if (json.deal?.everySet !== p.sets.of || p.alone === undefined)
    throw new CompileError(
      `play sets: ${p.sets.of} is not the kind \`deal.everySet\` deals on a board with \`alone\``,
    );
}

/** Refuses `play.shapes` but over a clue at a cell of the twelve pentominoes'
 * letters, on a board whose closed groups are regions no clue colors or
 * claims. */
function checkShapes(json: DescriptionJson, d: Description, p: PlayJson): void {
  if (p.shapes === undefined) return;
  if (
    d.clueKinds.get(p.shapes)?.at !== "cell" ||
    json.clues?.[p.shapes]?.letters !== PENTOMINO_LETTERS
  )
    throw new CompileError(
      `play shapes: ${p.shapes} is not a clue at a cell of the letters ${PENTOMINO_LETTERS}`,
    );
  if (p.closed === undefined || p.colored !== undefined || p.claims !== undefined)
    throw new CompileError(
      "play shapes: a finished region wears its shape's color, on a board that states `closed` and no `colored` or `claims`",
    );
  checkShapeKeys(p, "shapes", PENTOMINO_LETTERS);
}

/** Refuses a value placed by a key of the shapes `letters`: one is picked by its
 * letter, and put back by B (`shaping/input.ts`). */
function checkShapeKeys(p: PlayJson, of: string, letters: string): void {
  const taken = Object.values(p.values ?? {})
    .flatMap(({ key }) => key)
    .filter((k) => `${letters}B`.includes(k));
  if (taken.length > 0)
    throw new CompileError(
      `play ${of}: the key ${taken.join(", ")} picks a shape, and cannot place a value too`,
    );
}

/** Refuses `play.pieces` but over a dealt partition, of tetrominoes each named
 * once, on a board whose primary value has a painter that joins. */
function checkPieces(json: DescriptionJson, p: PlayJson): void {
  if (p.pieces === undefined) return;
  const { in: part, letters } = p.pieces;
  if (!isName(json.space.regions?.[part] ?? null, "dealt"))
    throw new CompileError(`play pieces: ${part} is no dealt partition`);
  if (p.values?.[p.primary ?? 0]?.paint !== "domino")
    throw new CompileError("play pieces: the primary value is no piece that joins");
  if (
    new Set(letters).size !== letters.length ||
    [...letters].some((l) => !TETROMINOES.letters.includes(l))
  )
    throw new CompileError(
      `play pieces: ${letters} is not letters of ${TETROMINOES.letters}, each once`,
    );
  checkShapeKeys(p, "pieces", letters);
}

/** Refuses a reference aid the board cannot have. */
function checkPanels(json: DescriptionJson, d: Description, p: PlayJson): void {
  checkSets(json, p);
  checkShapes(json, d, p);
  checkPieces(json, p);
}

/** Whether `e` is `value(at) = v`, alone or as the first of a conjunction. */
const fixesItsValue = (e: Expr): boolean =>
  isValueAt(e) || (e.k === "bin" && e.op === "and" && fixesItsValue(e.a));

/** Refuses `play.alone` off an answer on the edges, one that is no value
 * the player places, or one with no other `blank` value for the edges beside
 * it to read as. */
function checkAlone(json: DescriptionJson, p: PlayJson): void {
  if (p.alone === undefined) return;
  if (
    json.answer.value.sort !== "edge" ||
    p.values?.[p.alone] === undefined ||
    p.blank === undefined ||
    p.blank === p.alone
  )
    throw new CompileError(
      "play alone: a value the player places on an answer on the edges, with another the edges beside it read as (`blank`)",
    );
}

/** Refuses a carry (`carry`) off a board of numbers, or where a press and
 * a drag are another input's: on features' slots, a pointing piece's way, a
 * selection's shape, a record held along the list. */
function checkCarry(p: PlayJson): void {
  if (p.carry !== true) return;
  if (p.numbers === undefined)
    throw new CompileError(
      "play carry: a carry holds a value, and play has no `numbers`",
    );
  const drags = [
    ...(p.numbers.features === undefined ? [] : ["numbers.features"]),
    ...(waysOf({
      play: {
        ...(p.numbers.pictures === undefined
          ? {}
          : { numbers: { pictures: p.numbers.pictures } }),
        ...(p.given === undefined ? {} : { given: p.given }),
      },
    }) === null
      ? []
      : ["pictures that point"]),
    ...(p.select === undefined ? [] : ["select"]),
    ...(p.along === undefined ? [] : ["along"]),
  ];
  if (drags.length > 0)
    throw new CompileError(
      `play carry: a press and a drag are ${drags.join(", ")}'s, and a carry's`,
    );
}

/** Refuses squares drawn lifted (`lifted`) off an answer on the edges, or by
 * no clue kind at a cell. */
function checkLifted(json: DescriptionJson, d: Description, p: PlayJson): void {
  if (p.lifted === undefined) return;
  if (json.answer.value.sort !== "edge" || d.clueKinds.get(p.lifted)?.at !== "cell")
    throw new CompileError(
      `play lifted: ${p.lifted} is no clue kind at a cell of an answer on the edges`,
    );
}

/** Refuses what a board whose rows and columns stand for the same things
 * offers off such a board: dividers, the leading diagonal, and an order. */
function checkSquareLines(p: PlayJson, json: DescriptionJson, d: Description): void {
  const grid = json.space.grid;
  const square = grid !== undefined && equalTrees(grid.w, grid.h);
  const size = `${nameOf(grid?.w ?? null) ?? "a sum"} by ${nameOf(grid?.h ?? null) ?? "a sum"}`;
  // A divider is toggled by a press between two labels, and keyed by a line
  // both of rows and of columns, the same two of each.
  if (p.dividers === true) {
    if (p.numbers === undefined)
      throw new CompileError(
        "play dividers: dividers are a board of numbers', and play has no `numbers`",
      );
    if (p.labels?.start === undefined)
      throw new CompileError(
        "play dividers: a divider is ruled between two labels, and play has no `labels.start`",
      );
    if (!square)
      throw new CompileError(
        `play dividers: a divider rules two rows and two columns alike, and the grid is not square (${size})`,
      );
  }
  // The leading diagonal is where a row meets the same column, which only a
  // square board has.
  if (p.leadingDiagonal === true && !square)
    throw new CompileError(
      `play leadingDiagonal: a row meets the same column on a square board, and the grid is not square (${size})`,
    );
  // An order moves a row and the same column together, its labels with
  // them, so it is offered only where nothing else is fixed to a line's
  // place: no unit but the lines, and no clue but at a cell.
  if (p.order !== true) return;
  if (p.numbers === undefined)
    throw new CompileError(
      "play order: an order is a board of numbers', and play has no `numbers`",
    );
  if (p.labels?.start === undefined)
    throw new CompileError(
      "play order: a line is dragged by its label, and play has no `labels.start`",
    );
  if (!square)
    throw new CompileError(
      `play order: an order moves a row and the same column together, and the grid is not square (${size})`,
    );
  const units = json.space.units.filter((u) => u !== "rows" && u !== "cols");
  if (units.length > 0)
    throw new CompileError(
      `play order: an order keeps the rows and the columns alone, and the space has ${units.join(", ")}`,
    );
  const offCells = [...d.clueKinds].filter(([, k]) => k.at !== "cell").map(([n]) => n);
  if (offCells.length > 0)
    throw new CompileError(
      `play order: a clue off the cells keeps its place in an order, and ${offCells.join(", ")} is one`,
    );
}

/** Whether the dealt kind `dealt` is drawn with a dot on its piece. */
function dealtDotted(json: DescriptionJson, dealt: string): boolean {
  // A dealt kind whose meaning says more than its cell's value is drawn
  // with a dot on the piece (Clusters' dot, which also counts its like
  // neighbors).
  const kind = json.clues?.[dealt];
  const means = kind?.means === undefined ? null : kind.means;
  if (kind?.at !== "cell" || means === null || !fixesItsValue(means))
    throw new CompileError(
      `play dealt: ${dealt} is not a clue at a cell meaning \`value(at) = v\`, alone or before an \`and\``,
    );
  return !isValueAt(means);
}

/** Refuses a clue kind marked done that no press can reach. */
function checkDone(d: Description, env: Env, p: PlayJson): void {
  // A clue is marked done by a press where it is drawn, and the engine finds
  // a press on a clue in a gap, at a slot, on one at a part, or on a line's
  // one a value in the margin before its start, alone; the press goes to the
  // board of numbers' input, which takes no press off its squares of its
  // own.
  for (const k of Object.keys(p.done ?? {})) {
    const at = d.clueKinds.get(k)?.at ?? "";
    const margined = at === "line" && (env.clues.get(k) as ClueKind | undefined)?.per;
    if (
      p.spans?.clue !== k &&
      p.gaps?.[k] === undefined &&
      !env.regions.has(at) &&
      at !== "slot" &&
      margined !== true
    )
      throw new CompileError(
        `play done: ${k} is no clue kind drawn in a gap, at a slot, at a part or one a value at a line, the places a press marks a clue done`,
      );
    if (p.spans?.clue === k) continue;
    if (p.numbers === undefined)
      throw new CompileError(
        `play done: ${k} is marked done on a board of numbers alone, and play has no \`numbers\``,
      );
  }
}

/** Refuses ends that do not lay every value of the clues at lines. */
function checkEnds(d: Description, env: Env, p: PlayJson): void {
  // The ends lay the margin of clues one a value at lines: each value of
  // theirs drawn at one end, so every clue is drawn and no square is empty.
  if (p.ends !== undefined) {
    const margined = [...d.clueKinds].filter(
      ([k, c]) => c.at === "line" && (env.clues.get(k) as ClueKind | undefined)?.per,
    );
    const laid = [...p.ends.start, ...p.ends.end];
    if (margined.length === 0)
      throw new CompileError("play ends: no clue one a value at the lines to lay");
    for (const [k, c] of margined) {
      const of = c.perOf;
      if (of === null || laid.length !== of.length || of.some((v) => !laid.includes(v)))
        throw new CompileError(
          `play ends: ${k}'s values are not laid each at one end, its \`per\` listing them`,
        );
    }
  }
}

/** `p` less the keys {@link tilingPlayOf} gives the engine under `tiling`. */
function withoutTiling(p: PlayJson) {
  const {
    noted: _noted,
    faces: _faces,
    reasoning: _reasoning,
    ruledOut: _ruledOut,
    autoFollow: _autoFollow,
    autoRuleOut: _autoRuleOut,
    ...rest
  } = p;
  return rest;
}

/** The notes and the marks on faces a board on a tiling takes. */
interface TilingMarks {
  readonly noted: ReturnType<typeof notedMarks>;
  readonly faces: ReturnType<typeof faceMarks>;
}

const tilingMarksOf = (json: DescriptionJson): TilingMarks => ({
  noted: notedMarks(json),
  faces: faceMarks(json),
});

/** The play's `tiling`, what that mode reads of its own, where the
 * description says any of it. */
function tilingPlayOf(p: PlayJson, { noted, faces }: TilingMarks) {
  const { reasoning, ruledOut, autoFollow, autoRuleOut } = p;
  const tiling = {
    ...(noted === null ? {} : { noted }),
    ...(faces === null ? {} : { faces }),
    ...(reasoning === undefined ? {} : { reasoning }),
    ...(ruledOut === undefined ? {} : { ruledOut }),
    ...(autoFollow === undefined ? {} : { autoFollow }),
    ...(autoRuleOut === undefined ? {} : { autoRuleOut }),
  };
  return Object.keys(tiling).length === 0 ? {} : { tiling };
}

/** The play's `trace`, with what the drawn lines alone read. */
function tracePlayOf({ trace, carries, lattice }: PlayJson) {
  if (trace === undefined) return {};
  const { numbered } = trace;
  return {
    trace: {
      ...trace,
      ...(carries === undefined ? {} : { carries }),
      ...(lattice === undefined ? {} : { lattice }),
      ...(numbered === undefined ? {} : { numbered: { clue: numbered.clue } }),
    },
  };
}

/** `numbers` as the engine reads it where its values have features: the
 * features' words alone, their formula being compiled to `featuresOf`. */
function featuresPlayOf(numbers: PlayJson["numbers"]) {
  const features = numbers?.features;
  if (features === undefined) return {};
  const { names, none } = features;
  return {
    numbers: {
      ...numbers,
      features: { names, ...(none === undefined ? {} : { none }) },
    },
  };
}

/** The play the engine reads: the description's `play:`, less what the
 * compiler checks or compiles to functions of its own, and with the notes,
 * dots and noted marks it found. */
function plainPlayOf(
  p: PlayJson,
  marks: TilingMarks,
  { notes, fullNotes, dotted }: { notes: boolean; fullNotes: boolean; dotted: boolean },
) {
  const {
    links: _links,
    mirrored: _mirrored,
    rings: _rings,
    glance: _glance,
    askBefore: _askBefore,
    labels,
    boards,
    hintMarks,
    default: byDefault,
    defaultTier,
    boardTiers,
    boardSkips,
    variants,
    more,
    boardNames,
    bounds,
    plain: _plain,
    toPlace,
    uncounted: _uncounted,
    wash,
    walls,
    finished,
    closed,
    highlights,
    whole,
    trace: _trace,
    lines,
    carries: _carries,
    lattice: _lattice,
    ...rest
  } = withoutTiling(p);
  return {
    ...rest,
    ...tilingPlayOf(p, marks),
    ...featuresPlayOf(rest.numbers),
    ...(whole === undefined ? {} : { whole: { part: whole.part } }),
    ...(notes ? { notes } : {}),
    ...(fullNotes ? { fullNotes } : {}),
    ...(dotted ? { dotted } : {}),
    ...(wash === undefined
      ? {}
      : { wash: wash.pref === undefined ? {} : { pref: wash.pref } }),
    ...(walls === undefined ? {} : { walls: true }),
    // Its count is compiled to `piecesLeft`.
    ...(toPlace === undefined ? {} : { toPlace: toPlace.called }),
    // A formula is compiled: `takes` to `takesOf`, `exits` to `exitsOf`,
    // `ordered` to `ordersLines`.
    ...(lines === undefined
      ? {}
      : {
          lines: {
            ...(typeof lines.takes === "number" ? { takes: lines.takes } : {}),
            ...(lines.one === undefined ? {} : { one: true }),
          },
        }),
    ...tracePlayOf(p),
    ...(finished === undefined ? {} : { finished: true }),
    ...(closed === undefined ? {} : { closed: true }),
    ...(highlights === undefined
      ? {}
      : {
          highlights: highlights.map(({ paint, pref, on }) => ({
            paint,
            pref,
            on: on ?? true,
          })),
        }),
  };
}

/** The rules over a dealt partition's parts, by name. */
function partRulesOf(json: DescriptionJson, env: Env): string[] {
  // A rule over a dealt partition's parts breaks at the cells it counts, which
  // may happen to lie in a row and still are no run.
  const overParts = (e: Expr): boolean => {
    const of = e.k === "quant" ? e.binders[0]?.of : undefined;
    return of?.k === "name" && env.regions.has(of.name);
  };
  return [
    ...(json.shape ?? []).flatMap((s, i) => (overParts(s) ? [`shape.${i}`] : [])),
    ...Object.entries(json.rules ?? {}).flatMap(([n, s]) => (overParts(s) ? [n] : [])),
  ];
}

/** The play as the module's data states it. */
function playData(
  p: PlayJson,
  plainPlay: ReturnType<typeof plainPlayOf>,
  linked: ReturnType<typeof linksOf>,
) {
  return {
    ...plainPlay,
    ...(linked === null ? {} : { links: linked }),
    // The engine reads that the dictionary has a formula; it is compiled.
    ...(p.dictionary?.fits === undefined
      ? {}
      : { dictionary: { ...p.dictionary, fits: true } }),
  };
}

/**
 * `play`, the engine's `FillPlay`, from the description's `play:`: its link
 * named by the clue kind the cell mark names. Nothing where there is no
 * `play:`. A button whose value the player cannot place, or a link that is
 * not the cell mark naming a clue, is refused.
 */
export function playOf(
  json: DescriptionJson,
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  const p = json.play;
  const glyphClues = glyphCluesOf(json);
  if (p === undefined) return [];
  // The schema gives a board of buttons all three, and one of numbers none.
  const values = p.values ?? {};
  checkValues(json, p, values);
  checkKeypad(json, d, env, p);
  checkSharedBoard(json, p);
  checkNumbers(json, d, p);
  const dotted = p.dealt === undefined ? false : dealtDotted(json, p.dealt);
  if (p.sequence !== undefined) checkSequence(json, d, p.sequence);
  if (p.reasoning !== undefined) checkReasoning(json, d, p.reasoning);
  const { whole, wash, walls, lines, trace, finished, closed, highlights } = p;
  checkLifted(json, d, p);
  checkClick(p);
  checkClosed(json, d, p);
  checkAlone(json, p);
  checkPicks(json, d, p);
  checkPanels(json, d, p);
  checkLines(json, d, p);
  checkFollow(d, p);
  checkWhole(json, whole);
  checkTurns(json, d, p);
  if (p.covers !== undefined && values[p.covers.value] === undefined)
    throw new CompileError(
      `play covers: ${p.covers.value} is not a value the player places`,
    );
  const linked = linksOf(json, d, env);
  const { notes, fullNotes, distinctParts } = notesOf(json, d, env);
  // Features want notes kept full before the walk's steps are asked for.
  checkFeatures(p.numbers, fullNotes);
  const sharedParts = notes
    ? checkWalkSteps(json, d, env, { distinctParts, fullNotes })
    : [];
  checkSigns(p, d, env);
  checkGaps(p, d, env);
  checkDone(d, env, p);
  checkEnds(d, env, p);
  checkSelect(p);
  checkCarry(p);
  checkBeneath(json, d, measured);
  checkSquareLines(p, json, d);
  if (p.cornerCrosses !== undefined && json.variations?.[p.cornerCrosses] === undefined)
    throw new CompileError(`play cornerCrosses: no variation ${p.cornerCrosses}`);
  const features = p.numbers?.features;
  const plainPlay = plainPlayOf(p, tilingMarksOf(json), {
    notes,
    fullNotes,
    dotted,
  });
  const play = playData(p, plainPlay, linked);
  const margins = marginsOf(d, env, p.labels?.start !== undefined);
  const partRules = partRulesOf(json, env);
  return [
    ...boardDomainOf(d, env, measured),
    ...repeatOf(d, env, measured),
    ...washedOf(wash?.when ?? null, env, measured),
    ...wallsOf(walls ?? null, env, measured),
    ...lineCountOf("takesOf", "lines takes", lines?.takes ?? null, env, measured),
    ...lineCountOf("exitsOf", "lines exits", lines?.exits ?? null, env, measured),
    ...ordersLinesOf(trace?.numbered?.ordered ?? null, env, measured),
    ...finishedCellsOf(finished ?? null, env, measured),
    ...closedOf(closed ?? null, env, measured),
    ...highlightedOf(highlights, env, measured),
    ...wholeOthersOf(whole?.others ?? null, env, measured),
    ...toOfFn(d, p, env, measured),
    ...featuresOfFn(features?.of ?? null, env, measured),
    ...recordHoldsOf(json, d, env, measured),
    ...(p.along === undefined || p.list === undefined
      ? []
      : recordSitesOf(json, d, p.list, env, measured)),
    "",
    "/** How the player fills the board: the engine's `FillPlay`. */",
    `export const play = ${moduleJson(play)} as const;`,
    ...margins,
    ...namedListLines({ glyphClues, partRules, distinctParts, sharedParts }),
    ...menuLinesOf(json, p, env),
  ];
}

/** Refuses a selection on a board of buttons, which drags a sweep. */
function checkSelect(p: PlayJson): void {
  if (p.select !== undefined && p.numbers === undefined)
    throw new CompileError(
      "play select: a selection is typed into, and play has no `numbers`",
    );
}

/** The exports that list names, each left out where its list is empty. */
function namedListLines({
  glyphClues,
  partRules,
  distinctParts,
  sharedParts,
}: Readonly<
  Record<
    "glyphClues" | "partRules" | "distinctParts" | "sharedParts",
    readonly unknown[]
  >
>) {
  const listed = (name: string, list: readonly unknown[], doc: readonly string[]) =>
    list.length === 0
      ? []
      : ["", ...doc, `export const ${name} = ${JSON.stringify(list)} as const;`];
  return [
    ...listed("glyphClues", glyphClues, [
      "/** The clue kinds whose number is a value, drawn as its glyph. */",
    ]),
    ...listed("partRules", partRules, [
      "/** The rules over a dealt partition's parts, by name. */",
    ]),
    ...listed("distinctParts", distinctParts, [
      "/** The dealt partitions whose parts hold no value twice, which the walk",
      " * of the notes reads a value's places in. */",
    ]),
    ...listed("sharedParts", sharedParts, [
      "/** The dealt partitions whose parts a placed value is struck from, which",
      " * the walk of the notes names beside the units. */",
    ]),
  ];
}

/** The labels, the preset menu, the bounds and the hint's marks, as the
 * module writes them. */
function menuLinesOf(json: DescriptionJson, p: PlayJson, env: Env): string[] {
  const {
    labels,
    boards,
    hintMarks,
    default: byDefault,
    defaultTier,
    boardTiers,
    boardSkips,
    variants,
    more,
    boardNames,
    bounds,
  } = p;
  return [
    ...labelsOf(labels, env),
    ...(boards === undefined
      ? []
      : [
          "",
          "/** The preset menu's sizes, smallest first; the first is the default. */",
          `export const boards = ${JSON.stringify(boards.map(sizeOf(json)))} as const;`,
        ]),
    ...menuOf(json, {
      boards,
      byDefault,
      defaultTier,
      boardTiers,
      boardSkips,
      variants,
      more,
      boardNames,
    }),
    ...boundsOf(json, bounds),
    ...(hintMarks === undefined
      ? []
      : [
          "",
          "/** What each mark of the hint means here (`Game.hint.marks`). */",
          `export const hintMarks = ${JSON.stringify(hintMarks)} as const;`,
        ]),
  ];
}

/**
 * `domainOf` where the description states the domain for the whole board
 * (Kakurasu's `range(1, 2)`), as every cell's: the fill board seeds each cell
 * from it. Nothing where the domain is a cell's, which compiles its own.
 */
function boardDomainOf(
  d: Description,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (env.cellDomain) return [];
  const out = new Out(1);
  const v = compileExpr(
    measured(d.domain),
    new Map(),
    { ...env, answer: { repeats: false } },
    out,
  );
  if (!isMask(v.sort)) throw new CompileError("the domain is not a set of values");
  // A domain a size states reads the space (`range(1, w)`).
  const body = [...out.text(), `  return ${v.code};`];
  return [
    "",
    "/** The values each cell may hold: the board's domain, the same at every cell. */",
    `export function domainOf(${param("sp", "GridSpace", body)}, ${param("cl", "Dealt", body)}, _c: number): number {`,
    ...body,
    "}",
  ];
}

/**
 * `repeatOf`, where the answer declares a value that repeats in a unit
 * (Salad's empty square): the value and how many times each unit holds it,
 * which the ladder's marks count it by. Nothing where it declares none.
 */
function repeatOf(d: Description, env: Env, measured: (e: Expr) => Expr): string[] {
  if (d.repeat === null) return [];
  const out = new Out(1);
  const cenv = { ...env, answer: { repeats: false } };
  const value = compileExpr(measured(d.repeat.value), new Map(), cenv, out);
  const times = compileExpr(measured(d.repeat.times), new Map(), cenv, out);
  expect(value, "num", "answer repeat value");
  expect(times, "num", "answer repeat times");
  const body = [
    ...out.text(),
    `  return { value: ${value.code}, times: ${times.code} };`,
  ];
  return [
    "",
    "/** The value a unit may hold more than once, and how many times it does. */",
    `export function repeatOf(${param("sp", "GridSpace", body)}, ${param("cl", "Dealt", body)}): { value: number; times: number } {`,
    ...body,
    "}",
  ];
}

/**
 * `labels`, the fixed text before each line's start, from `play`'s
 * `labels:`: a formula of `i`, the line's index along its axis. It reads
 * nothing of the board, so it is drawn once.
 */
function labelsOf(labels: PlayJson["labels"], env: Env): string[] {
  const start = labels?.start;
  if (start === undefined) return [];
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    start,
    new Map<string, Val>([["i", { code: "i", sort: NUM }]]),
    answerEnv(env, { yes: false }, scratch),
    out,
  );
  if (v.sort.k !== "int" && v.sort.k !== "num")
    throw new CompileError("play labels start: not a number");
  // A glyph is a value's, drawn as the board draws its values.
  const glyph = labels?.glyph === true;
  const body = [
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    glyph ? `  return ${v.code};` : `  return String(${v.code});`,
  ];
  if (body.some((l) => /\b(g|sp|cl)\b/.test(l)))
    throw new CompileError("play labels start: reads more than `i`");
  return [
    "",
    glyph
      ? "/** The value before each line's start, drawn as its glyph, by the line's index along its axis. */"
      : "/** The fixed text before each line's start, by its index along its axis. */",
    "export const labels = {",
    glyph ? "  value(i: number): number {" : "  start(i: number): string {",
    ...body.map((l) => `  ${l}`),
    "  },",
    "};",
  ];
}
