/**
 * Rectangles' hint: the next rectangle, or line, that the board forces, as
 * the ladder `rect.description.yaml` states walks to it (`hintWalk`), each
 * step in the words its technique's `says` states.
 *
 * The walk reads only what the player can see: their lines, and the inside of
 * each rectangle they drew round a clue (`readClaims`), which says those
 * squares are the clue's. A step draws a clue's rectangle, a line round it and
 * none inside, or one line; a line is the one notation the game has for "this
 * placement is out", and every later step rereads the lines.
 */

import { assertNever } from "../../engine/contract/assert-never.ts";
import type { HintStep, HintTrackVerdict } from "../../engine/contract/game.ts";
import type { MarkKind } from "../../engine/contract/hint-words.ts";
import type { Rect } from "../../engine/contract/types.ts";
import {
  describedEdgeHint,
  type Fired,
} from "../../engine/hint/described-edge-hint.ts";
import { spokenOf } from "../../engine/hint/described-hint.ts";
import type { CellMarks } from "../../engine/solve/cell-marks.ts";
import { describedSpace } from "../../engine/solve/describe-runtime.ts";
import type { Ladder } from "../../engine/solve/ladder-runtime.ts";
import * as rect from "../../generated/games/rect/rect.compiled.ts";
import { LINE, RECTANGLE, type RectEdge } from "./hint-marks.ts";
import { executeMove, isSolved, readClaims } from "./moves.ts";
import { deduction, HINT_TIER, lineOf, rectOf, WALL } from "./solver.ts";
import { HIDDEN, type RectMove, type RectState } from "./state.ts";

/** A step's highlights: nothing but the move's own data, which keep-track and
 * refresh compare against. The marks are the words' (`stated`). */
export type RectHint = null;

/** What the player's marks say of each edge, as the description reads it: a
 * line, none inside a rectangle drawn round a clue, or 0 where neither. */
function marksOf(s: RectState): Uint8Array {
  const sp = describedSpace(rect.units, s.w, s.h);
  const claims = readClaims(s);
  const g = new Uint8Array(sp.edges.length);
  for (const e of sp.edges) {
    const { edge, x, y } = lineOf(sp, e);
    const p = sp.edgeEnds[2 * e];
    const q = sp.edgeEnds[2 * e + 1];
    if ((edge === "h" ? claims.hedge : claims.vedge)[y * s.w + x]) g[e] = WALL;
    else if (claims.owner[p] >= 0 && claims.owner[p] === claims.owner[q]) g[e] = 2;
  }
  return g;
}

/** Does a line of these run through the inside of `r`? */
function crossesLine(s: RectState, r: Rect): boolean {
  const { w } = s;
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x + 1; x < r.x + r.w; x++) if (s.vedge[y * w + x]) return true;
  for (let y = r.y + 1; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) if (s.hedge[y * w + x]) return true;
  return false;
}

/** Are all four sides of `r` drawn? */
function isDrawn(s: RectState, r: Rect): boolean {
  const { w, h } = s;
  for (let y = r.y; y < r.y + r.h; y++) {
    if (r.x > 0 && !s.vedge[y * w + r.x]) return false;
    if (r.x + r.w < w && !s.vedge[y * w + r.x + r.w]) return false;
  }
  for (let x = r.x; x < r.x + r.w; x++) {
    if (r.y > 0 && !s.hedge[r.y * w + x]) return false;
    if (r.y + r.h < h && !s.hedge[(r.y + r.h) * w + x]) return false;
  }
  return true;
}

/** What a firing draws: the rectangle round a clue, or one line. */
type Drawn = { kind: "rect"; rect: Rect } | { kind: "line"; edge: RectEdge };

/** Whether `d` changes the board: a rectangle or a line the player has not
 * already drawn. A side of a rectangle that may still grow is not a line to
 * the walk, so a firing can prove one the player drew. */
function drawsSomething(s: RectState, d: Drawn): boolean {
  if (d.kind === "line")
    return !(d.edge.edge === "h" ? s.hedge : s.vedge)[d.edge.y * s.w + d.edge.x];
  return !(isDrawn(s, d.rect) && !crossesLine(s, d.rect));
}

/** The move a firing makes. */
function moveOf(d: Drawn): RectMove {
  if (d.kind === "line") return { type: "edge", ...d.edge };
  return { type: "rect", erasing: false, ...d.rect };
}

const SHAPE_WORDS = ["", "square", "tall", "wide"];

/** The clue at square `clue` as it reads on the board, for "the …": its
 * number ("6"), after its shape where it names one ("square 4"); without a
 * number, its shape and "clue" ("tall clue"), or the question mark a plain one
 * shows ("? clue"), since a bare "?" reads in a sentence as a stray symbol. */
function clueName(s: RectState, clue: number): string {
  const n = s.grid[clue];
  const shape = SHAPE_WORDS[s.shapes[clue]];
  if (n === HIDDEN) return `${shape || "?"} clue`;
  return shape ? `${shape} ${n}` : String(n);
}

/** What each technique says, as the hint's sentences read it. */
type RectSays = rect.SaysById;

/** What the walk reads a firing by: the board as the plan's steps have drawn
 * it, and the marks. */
interface RectWalkContext {
  board: RectState;
  marks: CellMarks;
}

/** A firing's step: the rectangle or line it draws on the walk's board. A
 * rectangle the player drew already, proved whole, or a side of one proved a
 * line, is no step: nothing is left to draw. */
function stepOf(
  fired: Fired<RectSays[keyof RectSays], RectWalkContext>,
): { move: RectMove; highlights: RectHint; marked: Drawn }[] {
  const { taken, ctx } = fired;
  const { sp } = ctx.marks;
  const { says } = spokenOf<RectSays[keyof RectSays]>(taken);
  const terms = says.terms as { r?: number; e?: number };
  let drawn: Drawn;
  if (terms.e !== undefined) drawn = { kind: "line", edge: lineOf(sp, terms.e) };
  else if (terms.r !== undefined) drawn = { kind: "rect", rect: rectOf(sp, terms.r) };
  else
    throw new Error(
      `rect hint: ${taken.entry.id} draws neither a rectangle nor a line`,
    );
  if (!drawsSomething(ctx.board, drawn)) return [];
  const move = moveOf(drawn);
  ctx.board = executeMove(ctx.board, move);
  return [{ move, highlights: null, marked: drawn }];
}

/** The ladder over the player's lines, and the inside of each rectangle they
 * drew round a clue. */
function rectWalk(state: RectState): {
  marks: CellMarks;
  entries: Ladder["entries"];
  ctx: RectWalkContext;
} {
  const { m, ladder } = deduction(state.w, state.h, state, marksOf(state));
  return { marks: m, entries: ladder.entries, ctx: { board: state, marks: m } };
}

/**
 * The plan from the player's lines to the end, a step per rectangle or line.
 * Stops where the ladder runs out.
 */
export const { plan: rectHint, judgeMove: rectJudgeMove } = describedEdgeHint<
  RectState,
  RectMove,
  RectHint,
  Drawn,
  RectWalkContext,
  RectSays,
  rect.LadderId,
  Rect | RectEdge
>({
  name: "rect hint",
  walk: rectWalk,
  tiers: { lowest: () => HINT_TIER, count: HINT_TIER + 1 },
  done: (_marks, ctx) => isSolved(ctx.board),
  step: stepOf,
  stated: rect.STATED,
  ring: (d) => [d.kind === "line" ? d.edge : d.rect],
  ringKind: (d) => (d.kind === "line" ? LINE : RECTANGLE) as MarkKind<Rect | RectEdge>,
  width: (s) => s.w,
  shows: (s, { x, y }) => clueName(s, y * s.w + x),
});

/**
 * The step is done when the player's move leaves exactly the lines the step's
 * own move would, however they were drawn (a drag, or the sides one at a
 * time). A move that changes only lines the step would change, and changes
 * them the same way, is on track. `state` is the board before the move.
 */
export function rectKeepTrack(
  m: RectMove,
  step: HintStep<RectMove, RectHint>,
  state: RectState,
): HintTrackVerdict {
  const planned = executeMove(state, step.move);
  const after = executeMove(state, m);
  let done = true;
  let moved = false;
  let astray = false;
  const pairs: [Uint8Array, Uint8Array, Uint8Array][] = [
    [state.hedge, after.hedge, planned.hedge],
    [state.vedge, after.vedge, planned.vedge],
  ];
  for (const [before, now, want] of pairs)
    for (let i = 0; i < before.length; i++) {
      if (now[i] !== want[i]) done = false;
      if (now[i] === before[i]) continue;
      if (now[i] === want[i]) moved = true;
      else astray = true;
    }
  if (done) return "completed";
  return moved && !astray ? "onTrack" : "off";
}

/** A stored step whose lines are already on the board is resolved. */
export function rectRefreshStep(
  step: HintStep<RectMove, RectHint, rect.LadderId>,
  state: RectState,
): HintStep<RectMove, RectHint, rect.LadderId> | null {
  const m = step.move;
  switch (m.type) {
    case "rect":
      return isDrawn(state, m) && !crossesLine(state, m) ? null : step;
    case "edge":
      return (m.edge === "h" ? state.hedge : state.vedge)[m.y * state.w + m.x]
        ? null
        : step;
    // A step draws a rectangle or a line; it never solves or resizes.
    case "solve":
    case "resize":
      return step;
    default:
      return assertNever(m, "rect hint refresh");
  }
}
