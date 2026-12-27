/**
 * What `play:` says of a board of lines, an answer on the edges: lines drawn
 * square to square, and marks on the squares beside them.
 */

import { slotsOf } from "../../engine/hint/stated-clauses.ts";
import {
  EDGE_VALUE_PAINTERS,
  type EdgeValuePainter,
} from "../../engine/render/pieces/edge-value.ts";
import { CompileError } from "../compile-sorts.ts";
import {
  type Description,
  type DescriptionJson,
  edgeMarkOf,
  type PlayJson,
} from "../description.ts";

/** Refuses `lines`, `trace` or `squares` on a board they do not fit. */
export function checkLines(json: DescriptionJson, d: Description, p: PlayJson): void {
  checkTakes(json, p);
  checkTrace(d, p);
  checkCarries(d, p);
  checkSquares(json, p);
  checkHubs(json, d, p);
  checkSpans(json, d, p);
}

/** Refuses a board of spans off an answer on a square grid's edges whose
 * open edges read as `1`, none. */
function checkSpans(json: DescriptionJson, d: Description, p: PlayJson): void {
  if (p.spans === undefined) return;
  if (json.answer.value.sort !== "edge" || json.space.edges !== true || p.blank !== 1)
    throw new CompileError(
      "play spans: an answer on a square grid's edges, `1` none, with `blank: 1`",
    );
  if (d.clueKinds.get(p.spans.clue)?.at !== "cell")
    throw new CompileError(`play spans: ${p.spans.clue} is no clue kind at a cell`);
}

/** Refuses a board of hubs off a king's space with lines a square takes. */
function checkHubs(json: DescriptionJson, d: Description, p: PlayJson): void {
  if (p.hubs === undefined) return;
  if (json.space.edges !== "king" || p.lines?.takes === undefined)
    throw new CompileError(
      "play hubs: an answer on a king's space with `lines` a square takes",
    );
  if (d.clueKinds.get(p.hubs.clue)?.at !== "cell")
    throw new CompileError(`play hubs: ${p.hubs.clue} is no clue kind at a cell`);
}

/** Refuses what a square's lines are (`lines`) off an answer on the edges
 * whose buttons are a line and the cross open edges read as. */
function checkTakes(json: DescriptionJson, p: PlayJson): void {
  if (p.lines === undefined) return;
  const paint = (v?: number) => (v === undefined ? undefined : p.values?.[v]?.paint);
  if (
    json.answer.value.sort !== "edge" ||
    !(EDGE_VALUE_PAINTERS as Record<string, EdgeValuePainter>)[paint(p.primary) ?? ""]
      ?.joins ||
    paint(p.secondary) !== "cross" ||
    p.blank !== p.secondary
  )
    throw new CompileError(
      "play lines: an answer on the edges with `primary` a line, `secondary` a cross, and `blank` the cross",
    );
}

/** Refuses lines drawn square to square (`trace`) without `lines`, or beside
 * an input of the edges' own. */
function checkTrace(d: Description, p: PlayJson): void {
  if (p.carries !== undefined && p.trace === undefined)
    throw new CompileError(
      "play carries: it carries lines drawn, and there is no `trace`",
    );
  if (p.lattice !== undefined && p.trace === undefined)
    throw new CompileError(
      "play lattice: it draws the lines a loop may take, and there is no `trace`",
    );
  if (p.trace === undefined) return;
  if (p.lines === undefined)
    throw new CompileError("play trace: it draws lines, and there is no `lines`");
  const numbered = p.trace.numbered?.clue;
  if (numbered !== undefined && d.clueKinds.get(numbered)?.at !== "cell")
    throw new CompileError(
      `play trace numbered: ${numbered} is no clue kind at a cell`,
    );
  if (numbered !== undefined && p.trace.loops === true)
    throw new CompileError(
      "play trace: `loops` and `numbered`, and a loop has no ends",
    );
  checkBack(p);
  const beside = (["alone", "claims", "sweepWith", "picks", "links"] as const).filter(
    (k) => p[k] !== undefined,
  );
  if (beside.length > 0)
    throw new CompileError(`play trace: it takes the edges' input, and ${beside[0]}`);
}

/** Refuses lines that run one way (`trace.back`) without both ways painted a
 * line, or beside what reads a line as running neither way: a loop, lines
 * through numbers and lines carried. */
function checkBack(p: PlayJson): void {
  const back = p.trace?.back;
  if (back === undefined) return;
  if (back === p.primary || back === p.secondary)
    throw new CompileError("play trace back: a value of its own, no button's");
  for (const v of [p.primary as number, back])
    if (p.values?.[v]?.paint !== "line")
      throw new CompileError(`play trace back: value ${v} is painted \`line\``);
  if (p.trace?.loops === true || p.trace?.numbered !== undefined || p.carries)
    throw new CompileError(
      "play trace back: a run of lines that runs one way closes no loop, runs through no numbers and is not carried",
    );
}

/** Refuses marks on squares (`squares`) off an answer on the edges whose
 * buttons are a line and a cross, beside a claim or a link, or naming no mark on
 * the cells that narrows what the two say. */
function checkSquares(json: DescriptionJson, p: PlayJson): void {
  if (p.squares === undefined) return;
  if (
    json.answer.value.sort !== "edge" ||
    p.primary !== 1 ||
    p.secondary !== 2 ||
    p.trace?.back !== undefined ||
    p.trace?.numbered !== undefined ||
    p.claims !== undefined ||
    p.links !== undefined
  )
    throw new CompileError(
      "play squares: an answer on the edges with `primary` 1 and `secondary` 2, and no lines one way or through numbers, claims or links",
    );
  const { mark } = p.squares;
  const read = edgeMarkOf(json);
  if (read?.name !== mark || read.sort !== "cell")
    throw new CompileError(
      `play squares: ${mark} is no mark on the cells with an \`of\``,
    );
  if (json.marks?.[mark]?.notation !== "set of range(1, 2)")
    throw new CompileError(`play squares: ${mark} is a set of range(1, 2)`);
}

/** Refuses a carried technique the ladder lacks, and a clause naming more
 * than the lines it carries. */
function checkCarries(d: Description, p: PlayJson): void {
  for (const [id, clause] of Object.entries(p.carries ?? {})) {
    if (!d.techniques.some((t) => t.on === null && t.id === id))
      throw new CompileError(`play carries: ${id} is no technique of the ladder`);
    if (
      slotsOf(clause).some(
        (s) => s.role !== "fit" && (s.role !== "ring" || s.name !== null),
      )
    )
      throw new CompileError(
        `play carries ${id}: a clause names its lines as {ring: words}, and nothing else`,
      );
  }
}
