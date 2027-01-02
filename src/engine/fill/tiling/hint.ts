/**
 * The hint of a board on a tiling that takes notes (`play.reasoning`,
 * upstream Loopy's and one of this collection's): the plan, walked on the
 * player's own lines and notes (`walk.ts`).
 *
 * **Every fact a step rests on is a note on the board first.** The ladder
 * reasons about corners and pairs of edges, which the player notes in notes
 * mode. Each such fact a line depends on becomes a step placing that note, as
 * close before the line as its sentence stays true, and the line's own step
 * then cites the notes. A pair derived through a chain of pairs is placed one
 * link at a time, so no step cites more than two.
 *
 * **Sound because the mistake check vouches for every mark**, notes included,
 * and the hint refuses on any wrong one, so the plan may take the player's
 * marks as facts.
 *
 * What each step says is `planner.ts`'s.
 */

import { Dsf } from "../../board/dsf.ts";
import type {
  HintResult,
  HintStep,
  HintTrackVerdict,
  MoveVerdict,
} from "../../contract/game.ts";
import {
  CONTRADICTION_UNLOCALIZED,
  DEDUCTION_EXHAUSTED,
} from "../../contract/hint-refusal.ts";
import { need, needAt } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { type Judging, judgeWalked } from "../../hint/move-judge.ts";
import { servedPlan } from "../../hint/serving.ts";
import { type FactGraph, placeNotes } from "../../solve/fact-graph.ts";
import type { Along, Taken } from "../../solve/ladder-walk.ts";
import type { FillBoard } from "../board.ts";
import { listOf } from "../clues.ts";
import { DEFAULT_PLAN } from "../hint/described-hint.ts";
import { ASKED_EDGE } from "../marks.ts";
import { applyMove, type FillMove } from "../notes.ts";
import { marksOf } from "../solving.ts";
import { tiledPoint } from "../tessellation.ts";
import { tilingNoteSlot } from "./notes.ts";
import { KINDS, Planner, type TilingHighlights, type TilingStep } from "./planner.ts";
import { roleAsks, rolesOf } from "./reasons.ts";
import {
  AT_MOST_A_LINE,
  type CornerNote,
  NEEDS_LINE,
  type Note,
  type TilingFiring,
  type TilingWalk,
  tilingWalk,
  type WalkedModule,
} from "./walk.ts";
import type { TilingWords } from "./words.ts";

/**
 * Whether a note's own sentence can stop being true as the board fills. A fact
 * only accumulates, so deferring a note never makes it underivable, but the
 * sentence quotes the board and some premises expire. This branches on the
 * sentence that would be said, never on the fact's kind.
 */
function sentenceExpires(clueAt: (face: number) => number, f: Note): boolean {
  if (f.kind === "relation")
    // "Only these two edges are still open", and the "four open edges" of the
    // pairs across a clue, name a set that only shrinks. A pair off a corner
    // cites a note, which stays put.
    return f.why.kind !== "exactlyOneAtCorner";
  if (f.why.kind !== "clue" || f.bound !== AT_MOST_A_LINE) return false;
  // Only "already give it N" counts drawn lines, and that count grows. The "at
  // most" wordings state an upper bound, which stays true as the real one
  // falls, and a 1's cites the clue alone.
  return !(clueAt(f.why.face) === 1 && f.why.witness.corners.length === 0);
}

/** Whether the sentence placing `f` is still true of `values`, a board later
 * than the one it was found on. Every expiring premise fails once and stays
 * failed, since an edge once settled stays settled. */
function sentenceHolds(
  walk: TilingWalk,
  f: Note,
  values: ArrayLike<number>,
  primary: number | null,
): boolean {
  const sp = walk.space;
  const open = (edges: ArrayLike<number>): number =>
    Array.from(edges).filter((e) => values[e] === 0).length;
  if (f.kind === "relation") {
    switch (f.why.kind) {
      case "faceParity":
      case "dotParity":
        // "Only these two are still open": the others were settled when it
        // was said.
        return f.edges.every((e) => values[e] === 0);
      case "faceLink":
        return open(sp.faceEdges[f.why.face]) === 4;
      case "dotLink":
        return open(sp.cellEdges[f.why.dot]) === 4;
      default:
        return true;
    }
  }
  if (f.why.kind !== "clue") return true;
  // "Already give it N": no line has joined the ones the count was taken over.
  const counted = new Set<number>(sp.angleEdges[f.angle]);
  for (const a of f.why.witness.corners)
    for (const e of sp.angleEdges[a]) counted.add(e);
  const drawn = Array.from(sp.faceEdges[f.why.face]).filter(
    (e) => !counted.has(e) && values[e] === primary,
  ).length;
  return drawn === f.why.witness.edges.length;
}

/** Whether two facts about one corner place one note together: both bounds
 * read off the dot's own line, or both off one pair. */
const together = (f: CornerNote, g: CornerNote): boolean =>
  f.angle === g.angle &&
  f.why.kind === g.why.kind &&
  (f.why.kind === "atDot" || f.why.kind === "opposites");

/**
 * The facts placed at one plan position, split into the separate deductions
 * they make: two facts share a group when one cites the other or they place
 * one note together. Each group comes out deepest first, a branch at a time,
 * so one leg follows from the leg before it wherever the derivation allows.
 */
function deductions(
  graph: FactGraph,
  noteOf: (id: number) => Note,
  ids: readonly number[],
): number[][] {
  /** What a fact cites, in the order its legs read: the two bounds of one
   * corner with "needs a line" first, so "exactly one" reads from its parts. */
  const citesOf = (id: number): readonly number[] => {
    const parents = graph.facts[id].parents ?? [];
    const firstOf = new Map<number, number>();
    for (const p of parents) {
      const n = noteOf(p);
      if (n.kind === "corner" && !firstOf.has(n.angle)) firstOf.set(n.angle, p);
    }
    const key = (p: number): [number, number] => {
      const n = noteOf(p);
      if (n.kind !== "corner") return [p, 0];
      return [needAt(firstOf, n.angle, "a corner"), n.bound === NEEDS_LINE ? 0 : 1];
    };
    return [...parents].sort((x, y) => key(x)[0] - key(y)[0] || key(x)[1] - key(y)[1]);
  };
  const here = new Set(ids);
  const dsf = new Dsf(graph.facts.length);
  const partner = new Map<number, number>();
  for (const id of ids) {
    const f = noteOf(id);
    for (const c of citesOf(id)) if (here.has(c)) dsf.merge(id, c);
    if (f.kind !== "corner" || partner.has(id)) continue;
    const g = ids.find((o) => {
      const h = noteOf(o);
      return o !== id && !partner.has(o) && h.kind === "corner" && together(f, h);
    });
    if (g !== undefined) {
      partner.set(id, g);
      partner.set(g, id);
      dsf.merge(id, g);
    }
  }

  const groups = new Map<number, number[]>();
  for (const id of ids) {
    const r = dsf.canonify(id);
    groups.set(r, [...(groups.get(r) ?? []), id]);
  }
  const cited = new Set(ids.flatMap((id) => citesOf(id)));
  return [...groups.values()].map((group) => {
    const out: number[] = [];
    const seen = new Set<number>();
    const visit = (id: number): void => {
      if (seen.has(id)) return;
      seen.add(id);
      const mate = partner.get(id);
      if (mate !== undefined) seen.add(mate);
      for (const c of citesOf(id)) if (here.has(c)) visit(c);
      if (mate !== undefined) for (const c of citesOf(mate)) if (here.has(c)) visit(c);
      // A shared note is narrated from its first fact, the one found first.
      if (mate === undefined) out.push(id);
      else out.push(Math.min(id, mate), Math.max(id, mate));
    };
    for (const id of group) if (!cited.has(id)) visit(id);
    for (const id of group) visit(id);
    return out;
  });
}

/**
 * The plan's steps: the notes each line firing rests on, then the firing
 * itself.
 *
 * A note whose sentence survives the board filling up is placed just before
 * the firing that cites it, not where the walk happened to find the fact. One
 * whose sentence can go stale is placed at the latest position it still
 * describes. No note is placed before a note it cites, and a fact no line
 * rests on is never placed.
 *
 * **A journey is one deduction.** The notes placed at one position split into
 * the separate derivations they make ({@link deductions}), each its own
 * journey. A firing resting on a single derivation arrives as that
 * derivation's last leg; one combining several is a journey of its own after
 * them.
 */
function planSteps(
  module: TilingHintModule,
  board: FillBoard,
  walk: TilingWalk,
  plan: readonly TilingFiring[],
): TilingStep[] {
  // The compiler holds a board that reasons to name its counts.
  const { counts } = need(module.play?.tiling?.autoRuleOut, "play autoRuleOut");
  const list = listOf(board.dealt, counts);
  const clueAt = (face: number): number => list.valueAt[face] ?? -1;
  const voice = module.voice<Point>({
    kind: ASKED_EDGE,
    kinds: KINDS,
    nouns: { edge: "edge", angle: "corner", pair: "pair" },
    value: String,
  });
  const speak = voice.sentence.bind(voice);
  const pl = new Planner(module, walk, speak, board, clueAt);
  const noteOf = (id: number): Note => {
    const note = walk.notes.get(id);
    if (note === undefined) throw new Error(`tiling hint: fact ${id} is no note`);
    return note;
  };
  const { graph } = walk;
  const stepOf = new Map(plan.map((p) => [p.firing, p]));
  const factsOf = new Map<number, number[]>();
  for (const f of graph.facts) {
    const list = factsOf.get(f.firing);
    if (list === undefined) factsOf.set(f.firing, [f.id]);
    else list.push(f.id);
  }
  /** What each step rests on. */
  const closure = plan.map(
    (p) =>
      new Set(
        (factsOf.get(p.firing) ?? []).flatMap((id) =>
          graph.restsOn(id).facts.map((f) => f.id),
        ),
      ),
  );
  const primary = module.play?.primary ?? null;
  const { steps: stepFirings, before } = placeNotes(graph, {
    isNote: (f) => f.about.space !== "cells",
    expired: (id, step) => {
      const note = noteOf(id);
      return (
        sentenceExpires(clueAt, note) &&
        !sentenceHolds(walk, note, needAt(stepOf, step, "a step").before, primary)
      );
    },
  });
  if (stepFirings.some((f, i) => f !== plan[i].firing))
    throw new Error("tiling hint: the graph's steps are not the line firings");
  plan.forEach((p, i) => {
    const groups = deductions(graph, noteOf, before[i]);
    firingSteps(pl, noteOf, p, groups, closure[i]);
  });
  return pl.steps;
}

/** Flag every leg after `start` as continuing the journey `start` leads. */
function journey(pl: Planner, start: number): void {
  for (let k = start + 1; k < pl.steps.length; k++)
    pl.steps[k].continuesPrevious = true;
}

/** The steps placing the notes of one deduction, firing `p`'s board the one
 * a pair is placed on. */
function placeGroup(
  pl: Planner,
  noteOf: (id: number) => Note,
  p: TilingFiring,
  group: readonly number[],
): void {
  for (let k = 0; k < group.length; k++) {
    const f = noteOf(group[k]);
    if (f.kind === "relation") {
      pl.pair(f, p.before);
      continue;
    }
    const g = k + 1 < group.length ? noteOf(group[k + 1]) : null;
    if (g?.kind === "corner" && together(f, g)) {
      pl.corner([f, g]);
      k++;
    } else {
      pl.corner([f]);
    }
  }
}

/** The steps of one line firing: the deductions placed before it, then its
 * line, which joins the journey of the one deduction it rests on. */
function firingSteps(
  pl: Planner,
  noteOf: (id: number) => Note,
  p: TilingFiring,
  groups: readonly (readonly number[])[],
  closure: ReadonlySet<number>,
): void {
  const uses = (group: readonly number[]): boolean =>
    group.some((id) => closure.has(id));
  // The groups this firing does not rest on first, so its own come straight
  // before it.
  const ordered = [...groups.filter((g) => !uses(g)), ...groups.filter(uses)];
  let lastStart = -1;
  let usedGroups = 0;
  for (const group of ordered) {
    const start = pl.steps.length;
    placeGroup(pl, noteOf, p, group);
    // Counted from what landed: a note already there adds no step, and a
    // chain adds one a link.
    if (pl.steps.length === start) continue;
    journey(pl, start);
    if (uses(group)) {
      usedGroups++;
      lastStart = start;
    }
  }
  const lineStart = usedGroups === 1 ? lastStart : pl.steps.length;
  pl.line(p);
  journey(pl, lineStart);
}

export type TilingHintModule = WalkedModule & TilingWords;

/** Every line firing from the walk's board, until it is solved, what it may
 * take runs dry, or it has made `most` and drawn a line by then. */
function firings(
  walk: TilingWalk,
  most: number = Number.POSITIVE_INFINITY,
): TilingFiring[] {
  const plan: TilingFiring[] = [];
  while (plan.length < most || !walk.taken.some((t) => t.is === "builds")) {
    const p = walk.next();
    if (p === null) break;
    plan.push(p);
  }
  return plan;
}

/** The walk from `board` whose firings a plan shows, and those. */
const servedWalk = (module: TilingHintModule, board: FillBoard) =>
  servedPlan((along?: Along<Taken>) => {
    const walk = tilingWalk(module, board, along === undefined ? {} : { along });
    const found = firings(walk, along === undefined ? DEFAULT_PLAN : undefined);
    return { walk, found, taken: walk.taken, answered: walk.answered() };
  }, tilingWalk(module, board).replaying);

/** A board's `Game.hint`, but for its marks and gesture. */
export function tilingHint(module: TilingHintModule) {
  const plan = (board: FillBoard): HintResult<FillMove, TilingHighlights, string> => {
    const { walk, found } = servedWalk(module, board);
    if (found.length === 0)
      return {
        ok: false,
        error: walk.contradiction() ? CONTRADICTION_UNLOCALIZED : DEDUCTION_EXHAUSTED,
      };
    return { ok: true, steps: planSteps(module, board, walk, found) };
  };

  /** What Check & save says of the last move: a line drawn or a corner noted.
   * A pair of edges marked alike or opposite is a relation, no fact a firing
   * makes, and is not judged. */
  const judgeMove = (before: FillBoard, after: FillBoard): MoveVerdict | null =>
    judgeWalked(
      before,
      after,
      (b) => marksOf(module, b).marks,
      (judging: Judging) => {
        firings(tilingWalk(module, before, { judging }));
      },
    );

  /**
   * Whether a move follows the step, handed the board before it. A line step
   * completes once every edge it sets is set its way, and tracks a move
   * setting some of them; what the player's aids set beside a press is no
   * part of it (`aid.ts`). A note step completes once the note says
   * what the step places, and tracks a press turning that note, since a tap
   * steps a note through its states one at a time.
   */
  const keepTrack = (
    m: FillMove,
    step: HintStep<FillMove>,
    board: FillBoard,
  ): HintTrackVerdict => {
    if ("type" in m || "type" in step.move) return "off";
    const want = step.move;
    if (want.corner !== undefined) {
      const [angle, mask] = want.corner;
      const got = m.corner;
      if (got === undefined || got.length !== 2 || got[0] !== angle) return "off";
      // As much as the step says, or more.
      return got[1] !== 0 && (got[1] & ~mask) === 0 ? "completed" : "onTrack";
    }
    if (want.pair !== undefined) {
      const [key, relation] = want.pair;
      const got = m.pair;
      if (got === undefined || got.length !== 2 || got[0] !== key) return "off";
      return got[1] === relation ? "completed" : "onTrack";
    }
    const wanted = want.set ?? [];
    const asked = new Map<number, number>();
    for (let i = 0; i < wanted.length; i += 2) asked.set(wanted[i], wanted[i + 1]);
    const made = m.set;
    if (made === undefined) return "off";
    for (let i = 0; i < made.length; i += 2)
      if (asked.get(made[i]) !== made[i + 1]) return "off";
    const after = applyMove(module, board, m);
    return [...asked].every(([e, v]) => after.values[e] === v)
      ? "completed"
      : "onTrack";
  };

  return { plan, judgeMove, keepTrack, refreshStep, rungs: tilingRungs(module) };
}

/** A step shown for what is left of it, or `null` where nothing is: undo and
 * redo move the board under a shown step. */
function refreshStep<H, R extends string>(
  step: HintStep<FillMove, H, R>,
  board: FillBoard,
): HintStep<FillMove, H, R> | null {
  const want = step.move;
  if ("type" in want) return step;
  if (want.corner !== undefined) {
    const [angle, mask] = want.corner;
    const has = tilingNoteSlot.of(board).corners?.[angle] ?? 0;
    return has !== 0 && (has & ~mask) === 0 ? null : step;
  }
  if (want.pair !== undefined) {
    const [key, relation] = want.pair;
    return tilingNoteSlot.of(board).pairs?.get(key) === relation ? null : step;
  }
  return refreshLines(step, want, board);
}

/** {@link refreshStep} of a step that sets edges. */
function refreshLines<H, R extends string>(
  step: HintStep<FillMove, H, R>,
  want: Exclude<FillMove, { type: unknown }>,
  board: FillBoard,
): HintStep<FillMove, H, R> | null {
  const set = want.set ?? [];
  const left: number[] = [];
  for (let i = 0; i < set.length; i += 2)
    if (board.values[set[i]] !== set[i + 1]) left.push(set[i], set[i + 1]);
  if (left.length === set.length) return step;
  if (left.length === 0) return null;
  const kept = new Set<string>();
  for (let i = 0; i < left.length; i += 2)
    kept.add(ASKED_EDGE.key({ ...tiledPoint(left[i]), value: left[i + 1] }));
  const words = step.words?.narrow(
    (role, kind, key) => role !== "ring" || kind !== ASKED_EDGE.name || kept.has(key),
  );
  return {
    ...step,
    ...(words && { words, explanation: words.text }),
    move: { ...want, set: left },
  };
}

/** Every rung a plan can speak: each technique that draws lines and says so,
 * and each step the planner words for the roles the description names. */
function tilingRungs(module: TilingHintModule): readonly string[] {
  const reasoning = module.play?.tiling?.reasoning ?? {};
  const roles = rolesOf(reasoning);
  const stated = Object.keys(module.STATED ?? {}).filter(
    (kind) => !roles.has(kind.split(".")[0]),
  );
  const worded = new Set<string>(stated);
  for (const [id, role] of roles) {
    const { steps, note, chain } = roleAsks(role);
    if (note) for (const s of steps) worded.add(s);
    else worded.add(id);
    if (chain) worded.add("pairChain");
  }
  return [...worded];
}
