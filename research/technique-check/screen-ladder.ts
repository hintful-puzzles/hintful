/**
 * The screen's ladder: the techniques a candidate's family states that are in
 * its words (`inherit.ts`), each tried on boards whose answer is known, and
 * those that are never wrong there run together on the same boards.
 *
 * **Tried, not proved.** A technique is asked at part-filled positions of drawn
 * boards, and one that contradicts the board's answer is refused. One that
 * never does has not been shown sound, which is `inherit`'s question and takes
 * minutes a technique; this one takes a second, and is enough to say how far a
 * ladder would get.
 */

import {
  type DescriptionJson,
  type LibraryJson,
  loadDescription,
} from "../../src/describe/description.ts";
import { decidedValues, type FillBoard } from "../../src/engine/fill/board.ts";
import type { BornModule } from "../../src/engine/fill/game.ts";
import { capsOf, ladderOf, marksOf } from "../../src/engine/fill/solving.ts";
import {
  type RandomState,
  randomNew,
  randomUpto,
} from "../../src/engine/random/index.ts";
import { ladderTechniques, runLadder } from "../../src/engine/solve/ladder-runtime.ts";
import { inCandidateWords, readsOf, type Source, unreadParts } from "./inherit.ts";
import { compiledModule } from "./screen-deal.ts";

/** A technique of another game, stated in the candidate's words. */
export interface Lent {
  readonly from: string;
  readonly id: string;
  /** The candidate with it as its only technique. */
  readonly json: DescriptionJson;
}

/** Each technique of `sources` in `rules`' words, and how many are not. */
export function lentTo(
  rules: DescriptionJson,
  sources: readonly Source[],
  libraries: readonly LibraryJson[],
): { lent: Lent[]; unstated: number } {
  const lent: Lent[] = [];
  let unstated = 0;
  for (const source of sources)
    for (const [id, stated] of source.techniques) {
      const json = inCandidateWords(rules, source, id, stated, libraries);
      if (typeof json === "string") unstated++;
      else lent.push({ from: source.name, id, json });
    }
  return { lent, unstated };
}

/** A board drawn, and its answer. */
export interface Known {
  readonly board: FillBoard;
  readonly g: Int16Array;
}

/** The positions a technique is asked at on each board: the empty one, and
 * the answer with a random share of it shown. */
const POSITIONS = 8;

/** The entries of a compiled technique of `lent`, on `board`: run on marks of
 * the candidate's board, so that sources whose terms share a name run beside
 * each other with no description holding both. */
const laddersOn = (modules: readonly BornModule[], board: FillBoard) =>
  modules.map((m) => ladderOf(m, board));

/** `rules`' marks on `board`, and every one of `modules`' techniques run on
 * them until none moves; `null` where one finds the marks inconsistent. */
function run(rules: BornModule, modules: readonly BornModule[], board: FillBoard) {
  const ladders = laddersOn(modules, board);
  const { marks, ok } = marksOf(rules, board);
  if (!ok) return null;
  marks.placing = ladders.flatMap((l) => l.placing);
  marks.striking = ladders.flatMap((l) => l.striking);
  const entries = ladders.flatMap((l) => l.entries);
  const ladder = ladderTechniques(marks, entries, capsOf(rules, 0), {});
  return runLadder(marks, ladder) ? null : marks;
}

/** What `modules` do together on `known`: `wrong` where some position's marks
 * end up without the answer, and otherwise whether any position moved. */
export function tried(
  rules: BornModule,
  modules: readonly BornModule[],
  known: readonly Known[],
  rs: RandomState,
): "wrong" | "fires" | "idle" {
  let fires = false;
  for (const { board, g } of known)
    for (let k = 0; k < POSITIONS; k++) {
      const values = g.map((v) => (randomUpto(rs, POSITIONS) < k ? v : 0));
      const at = { ...board, values };
      const marks = run(rules, modules, at);
      if (marks === null || g.some((v, c) => !marks.has(c, v))) return "wrong";
      const before = marksOf(rules, at).marks;
      fires ||= g.some((_, c) => marks.candCount(c) < before.candCount(c));
    }
  return fires ? "fires" : "idle";
}

/** How many of `known` `modules` finish from the start, each to its answer. */
export const finished = (
  rules: BornModule,
  modules: readonly BornModule[],
  known: readonly Known[],
): number =>
  known.filter(({ board, g }) => {
    const marks = run(rules, modules, board);
    if (marks === null) return false;
    const values = decidedValues(rules, board, marks.grid);
    return values !== null && g.every((v, c) => values[c] === v);
  }).length;

/** What a candidate's family lends it, tried on `known`. */
export interface Ladder {
  /** Techniques by what came of each: `source.id`. */
  readonly wrong: string[];
  readonly idle: string[];
  /** Each that moved something, and the boards it finishes by itself, the
   * most first. */
  readonly fires: { readonly id: string; readonly alone: number }[];
  /** Those the engine could not run, and why. */
  readonly refused: string[];
  readonly unstated: number;
  /** The candidate's rules that none of `fires` reads. */
  readonly unread: string[];
  /** The boards that all of `fires` together finish. */
  readonly finished: number;
}

export async function familyLadder(
  json: DescriptionJson,
  rules: BornModule,
  sources: readonly Source[],
  libraries: readonly LibraryJson[],
  known: readonly Known[],
): Promise<Ladder> {
  const { lent, unstated } = lentTo(json, sources, libraries);
  const wrong: string[] = [];
  const idle: string[] = [];
  const fires: Ladder["fires"] = [];
  const refused: string[] = [];
  const kept: BornModule[] = [];
  const read = new Set<string>();
  for (const { from, id, json: one } of lent) {
    const name = `${from}.${id}`;
    try {
      const module = await compiledModule(one, libraries);
      const v = tried(rules, [module], known, randomNew(name));
      if (v === "wrong") wrong.push(name);
      else if (v === "idle") idle.push(name);
      else {
        fires.push({ id: name, alone: finished(rules, [module], known) });
        kept.push(module);
        const { techniques, defs } = loadDescription(one, libraries);
        for (const t of techniques) for (const n of readsOf(t, defs)) read.add(n);
      }
    } catch (e) {
      refused.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return {
    wrong,
    idle,
    fires: fires.sort((a, b) => b.alone - a.alone),
    refused,
    unstated,
    unread: unreadParts(json, read),
    finished: finished(rules, kept, known),
  };
}
