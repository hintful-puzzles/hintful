/**
 * The ladder walked from a player's lines and notes on a tiling, for the hint
 * (`hint.ts`): one firing that draws lines a call, with why it holds.
 *
 * **Two kinds of fact live beside the lines**, and the player notes both
 * (`notes.ts`): a *corner*, how many of the two edges side by side at a
 * dot are lines, and a *pair*, that two edges match or are opposites. A firing
 * that only makes such a fact is no step of its own. The walk's graph holds it
 * with what it rests on (`solve/fact-graph.ts`), and what the graph cannot say
 * is kept here beside it: why each note holds, and the chain of pairs a firing
 * reads through, which no formula names.
 */

import { needAt } from "../../contract/need.ts";
import type { Judging } from "../../hint/move-judge.ts";
import type { Replaying, WalkedFiring } from "../../hint/serving.ts";
import type { StatedKinds } from "../../hint/stated.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import type { GridSpace, Reads } from "../../solve/describe-runtime.ts";
import {
  PLACE,
  RELATE,
  relationKey,
  STRIKE_EDGE,
} from "../../solve/describe-runtime.ts";
import type { FactGraph } from "../../solve/fact-graph.ts";
import { type LadderEntry, TIERS } from "../../solve/ladder-runtime.ts";
import {
  type Along,
  cellsOfFacts,
  ladderWalk,
  type Taken,
} from "../../solve/ladder-walk.ts";
import { stepBudget } from "../../solve/step-budget.ts";
import {
  decidedValues,
  type FillBoard,
  type LadderedFillModule,
  spaceOf,
} from "../board.ts";
import { spokenOf, techniqueOf } from "../hint/described-hint.ts";
import { capsOf, isAnswerOf, marksOf } from "../solving.ts";
import { pairEnds, tilingNoteSlot } from "./notes.ts";
import { rolesOf, type TilingRole } from "./reasons.ts";

/** The count a corner note's fact strikes: 0 where the corner needs a line, 2
 * where it takes one at most. */
export const NEEDS_LINE = 0;
export const AT_MOST_A_LINE = 2;

/** Two edges one noted or found relation joins: both lines or both empty, or
 * exactly one of each. */
export interface Link {
  readonly edges: readonly [number, number];
  readonly opposite: boolean;
}

/** What a step outlines, by the kind of element. */
export interface Outline {
  readonly faces: readonly number[];
  readonly dots: readonly number[];
  readonly edges: readonly number[];
  readonly corners: readonly number[];
}

/** What a count of a clue's other edges rests on: the edges counted one each
 * (lines drawn, or edges still open), and the corners counted one for their
 * two edges. */
export interface Witness {
  readonly edges: readonly number[];
  readonly corners: readonly number[];
  readonly total: number;
}

export type CornerWhy =
  /** Its dot has a line along another edge, or has one and these two are its
   * only other open ones. */
  | { readonly kind: "atDot" }
  | {
      readonly kind: "clue";
      readonly face: number;
      readonly clue: number;
      readonly witness: Witness;
    }
  | { readonly kind: "acrossTheDot" }
  | { readonly kind: "exactlyOneAcross" }
  | { readonly kind: "opposites"; readonly path: readonly Link[] };

export type RelationWhy =
  | { readonly kind: "faceParity"; readonly face: number; readonly clue: number }
  | { readonly kind: "dotParity"; readonly dot: number }
  | { readonly kind: "exactlyOneAtCorner" }
  | {
      readonly kind: "faceLink";
      readonly face: number;
      readonly clue: number;
      readonly path: readonly Link[];
    }
  | { readonly kind: "dotLink"; readonly dot: number; readonly path: readonly Link[] };

export interface CornerNote {
  readonly kind: "corner";
  /** The fact's place in the walk's graph. */
  readonly id: number;
  readonly angle: number;
  /** Which of its two bounds the fact is. */
  readonly bound: typeof NEEDS_LINE | typeof AT_MOST_A_LINE;
  readonly why: CornerWhy;
  readonly outline: Outline;
}

export interface RelationNote {
  readonly kind: "relation";
  readonly id: number;
  readonly edges: readonly [number, number];
  readonly opposite: boolean;
  readonly why: RelationWhy;
  readonly outline: Outline;
}

export type Note = CornerNote | RelationNote;

/** What a firing said: its terms, its marks by role and sort, and the wording
 * that held. */
export interface FiringSaid {
  readonly arm?: string;
  readonly wording?: number;
  readonly terms: Readonly<Record<string, unknown>>;
  readonly marks: Readonly<Record<string, unknown>>;
}

/** One firing that draws lines. */
export interface TilingFiring {
  readonly technique: string;
  readonly role: TilingRole | null;
  readonly said: FiringSaid;
  readonly outline: Outline;
  /** Edge, value, ... */
  readonly set: readonly number[];
  /** Its place in the walk's graph. */
  readonly firing: number;
  /** The board's values just before it. */
  readonly before: Int16Array;
  /** The chain of pairs it reads through, from the first of its two edges. */
  readonly chain: readonly Link[];
  readonly witness: Witness | null;
}

/** The fewest lines (`min`) or the most (`max`) the edges of face `f` from
 * place `from` round to place `to`, both included, can hold, read as a player
 * counts them: each edge alone, or two side by side as one where the corner
 * between them takes at most one line (for the most) or needs one (for the
 * fewest). Taken greedily along the run, which pairs as many corners as can
 * be. */
function boundOf(
  m: CellMarks,
  f: number,
  from: number,
  to: number,
  kind: "min" | "max",
  isLine: (v: number) => boolean,
): Witness {
  const sp = m.sp;
  const es = sp.faceEdges[f];
  const N = es.length;
  const open = (e: number): boolean => m.grid[e] === 0;
  const counts = (e: number): boolean =>
    isLine(m.grid[e]) || (kind === "max" && open(e));
  const pairs = (e: number): boolean =>
    kind === "max" ? counts(e) : !isLine(m.grid[e]);
  const struck = 1 << (kind === "max" ? AT_MOST_A_LINE : NEEDS_LINE);
  const edges: number[] = [];
  const corners: number[] = [];
  const length = ((to - from + N) % N) + 1;
  for (let i = 0; i < length; ) {
    const x = es[(from + i) % N];
    if (i + 1 < length) {
      const y = es[(from + i + 1) % N];
      const a = sp.faceAngles[f][(from + i + 1) % N];
      if (pairs(x) && pairs(y) && (m.edgeCands[a] & struck) === 0) {
        corners.push(a);
        i += 2;
        continue;
      }
    }
    if (counts(x)) edges.push(x);
    i++;
  }
  return { edges, corners, total: edges.length + corners.length };
}

/** Every relation noted or found so far, both ways round. The ladder's
 * relation answers whether two edges are related, and only this answers
 * through what. */
class Relations {
  private readonly at = new Map<number, { to: number; link: Link }[]>();

  add(link: Link): void {
    const [a, b] = link.edges;
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const list = this.at.get(from);
      if (list === undefined) this.at.set(from, [{ to, link }]);
      else list.push({ to, link });
    }
  }

  /** The links joining edge `a` to edge `b`, in order from `a`, by the
   * shortest chain. */
  path(a: number, b: number): Link[] {
    if (a === b) return [];
    const via = new Map<number, { from: number; link: Link } | null>([[a, null]]);
    const queue = [a];
    for (let i = 0; i < queue.length; i++) {
      for (const r of this.at.get(queue[i]) ?? []) {
        if (via.has(r.to)) continue;
        via.set(r.to, { from: queue[i], link: r.link });
        if (r.to === b) {
          const links: Link[] = [];
          for (let e = b; e !== a; ) {
            const step = needAt(via, e, "the link to an edge");
            links.push(step.link);
            e = step.from;
          }
          return links.reverse();
        }
        queue.push(r.to);
      }
    }
    throw new Error(`tiling hint: no recorded relation joins edges ${a} and ${b}`);
  }
}

/** A role's elements of one sort. */
function marked(marks: FiringSaid["marks"], sort: string): readonly number[] {
  const outline = marks["outline"] as
    | Readonly<Record<string, readonly number[]>>
    | undefined;
  return outline?.[sort] ?? [];
}

const outlineOf = (said: FiringSaid): Outline => ({
  faces: marked(said.marks, "face"),
  dots: marked(said.marks, "cell"),
  edges: marked(said.marks, "edge"),
  corners: marked(said.marks, "angle"),
});

/** A term naming an element or a number, which the role's technique says
 * (`TILING_ROLES`). */
export const termOf = (said: FiringSaid, name: string): number => {
  const v = said.terms[name];
  if (typeof v !== "number")
    throw new Error(`tiling hint: the technique says no ${name}`);
  return v;
};

export interface TilingWalk {
  /** The walk's facts and what each rests on. */
  readonly graph: FactGraph;
  /** The notes the walk's firings made, by their facts' places. */
  readonly notes: ReadonlyMap<number, Note>;
  readonly space: GridSpace;
  /** The next firing that draws lines, `null` once none is left, the board
   * is solved, or the marks are found inconsistent. */
  next(): TilingFiring | null;
  contradiction(): boolean;
  /** Whether the lines drawn answer the board. */
  answered(): boolean;
  /** Every firing taken, for `servedPlan`: a line is some of the answer,
   * and a cross, a corner or a pair a note beside it. */
  readonly taken: readonly WalkedFiring<Taken>[];
  /** What its firings are made again on. */
  readonly replaying: Replaying<Taken>;
}

/** What the walk and the words read of the module: its ladder, and its
 * techniques' clauses. */
export interface WalkedModule extends LadderedFillModule {
  readonly STATED?: StatedKinds;
}

/** The ladder's techniques, those whose ids `ahead` lists before the rest. */
const aheadFirst = (
  entries: readonly LadderEntry[],
  ahead: readonly string[],
): LadderEntry[] => [
  ...entries.filter((e) => ahead.includes(e.id)),
  ...entries.filter((e) => !ahead.includes(e.id)),
];

/** The edges the marks have set since they held `before`, each with its value,
 * and whether any is a line. */
function setSince(
  { sp, m, isLine }: TilingCx,
  before: ArrayLike<number>,
): { set: number[]; lines: boolean } {
  const set: number[] = [];
  let lines = false;
  for (const e of sp.edges) {
    if (m.grid[e] === before[e]) continue;
    set.push(e, m.grid[e]);
    lines ||= isLine(m.grid[e]);
  }
  return { set, lines };
}

function contextOf(
  board: FillBoard,
  given: Pick<TilingCx, "sp" | "m" | "isLine" | "roles">,
): TilingCx {
  return {
    ...{ ...given, relations: notedRelations(board) },
    ...{ notes: new Map(), chains: new Map(), witnesses: new Map() },
  };
}

/** The ladder walked from `board`, aimed at a judged move's facts with
 * `judging`, or `among` the firings a plan shows. The player's own
 * notes are roots: no fact, and nothing to place. */
export function tilingWalk(
  module: WalkedModule,
  board: FillBoard,
  { judging, along }: { judging?: Judging; along?: Along<Taken> } = {},
): TilingWalk {
  const reasoning = module.play?.tiling?.reasoning ?? {};
  const roles = rolesOf(reasoning);
  const primary = module.play?.primary;
  const isLine = (v: number): boolean => v === primary;
  const top = module.tiers.length - 1;
  const budget = stepBudget("tiling hint");
  const fresh = (): CellMarks => {
    const made = marksOf(module, board).marks;
    made.budget = budget;
    return made;
  };
  const { entries, ok } = marksOf(module, board);
  const m = fresh();
  const sp = spaceOf(module, board);
  const cx = contextOf(board, { sp, m, isLine, roles });

  const walk = ladderWalk(
    m,
    aheadFirst(entries, reasoning.ahead ?? []),
    { ...capsOf(module, top), [TIERS]: top },
    (got) => reads(cx, got),
    {
      citing: (got) => citing(cx, got),
      ...(judging ? { aim: judging.aim } : {}),
      ...(along ? { along } : {}),
    },
  );
  const taken: WalkedFiring<Taken>[] = [];

  const solved = (): boolean => answers(module, board, m);
  let fired = 0;
  if (judging) {
    judging.traced = walk.trace(fresh);
    judging.holds = closedHolds(module, () => fired, solved);
  }

  let contradiction = !ok;
  const next = (): TilingFiring | null => {
    for (;;) {
      if (contradiction || judging?.done(m) === true) return null;
      // A plan ends at the answer, though the ladder may have facts left.
      if (solved()) return null;
      const before = Int16Array.from(m.grid);
      const first = walk.graph.facts.length;
      const got = walk.next();
      if (got === null) return null;
      if (got === "contradiction") {
        contradiction = true;
        return null;
      }
      const technique = techniqueOf(got);
      const { set, lines } = setSince(cx, before);
      taken.push({ firing: got, is: lines ? "builds" : "note" });
      keepNotes(cx, got, first, set.length > 0);
      const firing = fired++;
      judging?.took(walk.graph, first, got.entry.name, set.length > 0);
      if (set.length === 0) continue;
      return lineFiring(cx, got, { technique, set, firing, before });
    }
  };

  return {
    graph: walk.graph,
    notes: cx.notes,
    space: sp,
    next,
    contradiction: () => contradiction,
    answered: solved,
    taken,
    replaying: {
      fresh,
      rank: ({ entry }) => entry.tier,
      reads: (firing) => {
        const at = new Set(reads(cx, firing));
        return (...fact) => cellsOfFacts(m, fact).some((c) => at.has(c));
      },
    },
  };
}

/** Whether the values marks `m` hold answer `board`. */
function answers(module: WalkedModule, board: FillBoard, m: CellMarks): boolean {
  const values = decidedValues(module, board, m.grid);
  return values !== null && isAnswerOf(module, board, values);
}

/** Whether the board decides a judged fact no firing does: the walk stops once
 * the loop closes, so none rules out the edges left over, and a player's cross
 * there is decided by the closed loop. `fired` counts the walk's firings, by
 * which `solved` is asked once for each. */
function closedHolds(
  module: WalkedModule,
  fired: () => number,
  solved: () => boolean,
): NonNullable<Judging["holds"]> {
  let asked = -1;
  let closed = false;
  return (_m, fact) => {
    if (fact.kind !== PLACE || fact.value !== module.play?.secondary) return false;
    if (asked !== fired()) [asked, closed] = [fired(), solved()];
    return closed;
  };
}

/** The pairs the player has noted on `board`. */
function notedRelations(board: FillBoard): Relations {
  const n = board.values.length;
  const relations = new Relations();
  tilingNoteSlot.of(board).pairs?.forEach((relation, key) => {
    relations.add({ edges: pairEnds(n, key), opposite: relation === 2 });
  });
  return relations;
}

/** Firing `got`, which drew lines, with what it said and cited. */
function lineFiring(
  cx: TilingCx,
  got: Taken,
  drew: Pick<TilingFiring, "technique" | "set" | "firing" | "before">,
): TilingFiring {
  const { technique, set, firing, before } = drew;
  const said = saidOf(got);
  return {
    technique,
    role: roleOf(cx, got),
    said,
    outline: outlineOf(said),
    set,
    firing,
    before,
    chain: cx.chains.get(got) ?? [],
    witness: cx.witnesses.get(got)?.[0] ?? null,
  };
}

/** What a tiling's walk reads and keeps as it goes. */
interface TilingCx {
  readonly sp: GridSpace;
  readonly m: CellMarks;
  readonly isLine: (v: number) => boolean;
  readonly roles: ReturnType<typeof rolesOf>;
  readonly relations: Relations;
  /** The notes the walk's firings made, by their facts' places. */
  readonly notes: Map<number, Note>;
  /** What each firing was found to cite, as it was asked what it cites. */
  readonly chains: Map<Taken, readonly Link[]>;
  readonly witnesses: Map<Taken, readonly Witness[]>;
}

function saidOf(got: Taken, fact = 0): FiringSaid {
  const reason = got.reasons[fact] as { says: FiringSaid };
  return reason.says;
}

function roleOf({ roles }: TilingCx, got: Taken): TilingRole | null {
  return roles.get(techniqueOf(got)) ?? null;
}

/**
 * The dots a firing reads, which a plan continues from: those of the face,
 * dot or corner it is about, its terms `f`, `c` and `a`, and of what it
 * decides. Not all it outlines: a loop's whole length, and the clues it
 * would leave unmet, are evidence that a line would close it early, and no
 * place the plan is working.
 */
function reads({ sp }: TilingCx, got: Taken): number[] {
  const { facts } = got;
  const out: number[] = [];
  const terms = spokenOf<FiringSaid>(got)?.says?.terms ?? {};
  const { f, c, a } = terms;
  if (typeof f === "number") out.push(...sp.faceCells[f]);
  if (typeof c === "number") out.push(c);
  if (typeof a === "number") out.push(sp.angleCell[a]);
  for (let i = 0; i < facts.length; i += 3) {
    if (facts[i] === STRIKE_EDGE) out.push(sp.angleCell[facts[i + 1]]);
    else if (facts[i] === PLACE)
      out.push(sp.edgeEnds[2 * facts[i + 1]], sp.edgeEnds[2 * facts[i + 1] + 1]);
  }
  return out;
}

/** What fact `i` of a clue's count rests on: the clue's other edges round
 * from the one decided, or from the corner narrowed. */
function countOf(
  cx: TilingCx,
  got: Taken,
  role: "bound" | "cornerCount",
  i: number,
): Witness {
  const { sp, m, isLine } = cx;
  const said = saidOf(got, i);
  const f = termOf(said, "f");
  const size = sp.faceEdges[f].length;
  const value = got.facts[3 * i + 2];
  if (role === "bound") {
    // Empty where the others already need every line, which counts the
    // fewest; a line where they can hold one fewer, which counts the most.
    const at = sp.faceEdges[f].indexOf(got.facts[3 * i + 1]);
    return boundOf(
      m,
      f,
      (at + 1) % size,
      (at + size - 1) % size,
      isLine(value) ? "max" : "min",
      isLine,
    );
  }
  // A corner's edges are the one into its place round the face and the one
  // out of it.
  const at = sp.faceAngles[f].indexOf(termOf(said, "a"));
  return boundOf(
    m,
    f,
    (at + 1) % size,
    (at + size - 2) % size,
    value === AT_MOST_A_LINE ? "min" : "max",
    isLine,
  );
}

// What a firing rests on: the corners its count or its dot reads, and the
// chain of relations it reads through, asked before its facts are made. A
// line is no premise: the player sees it.
function citing(cx: TilingCx, got: Taken): Reads | readonly Reads[] | null {
  const { isLine, witnesses, chains, relations } = cx;
  const role = roleOf(cx, got);
  if (role === null) return null;
  const said = saidOf(got);
  const bits: [number, number][] = [];
  let chain: readonly Link[] = [];
  switch (role) {
    case "bound": {
      const witness = countOf(cx, got, role, 0);
      witnesses.set(got, [witness]);
      const bound = isLine(got.facts[2]) ? AT_MOST_A_LINE : NEEDS_LINE;
      for (const a of witness.corners) bits.push([a, bound]);
      break;
    }
    case "cornerCount": {
      // A strike each, each resting on its own count.
      const each = got.reasons.map((_, i) => countOf(cx, got, role, i));
      witnesses.set(got, each);
      return each.map((witness, i) => ({
        cells: [],
        edges: [],
        edgeValues: witness.corners.map((a): [number, number] => [
          a,
          got.facts[3 * i + 2] === AT_MOST_A_LINE ? NEEDS_LINE : AT_MOST_A_LINE,
        ]),
      }));
    }
    case "settles":
      // A line beside the one the corner takes, or the one it needs.
      bits.push([
        termOf(said, "a"),
        isLine(got.facts[2]) ? NEEDS_LINE : AT_MOST_A_LINE,
      ]);
      break;
    case "cornerAcross":
      bits.push([termOf(said, "a"), NEEDS_LINE]);
      break;
    case "exit":
    case "cornerOpposite":
    case "pairFromCorner": {
      const a = termOf(said, "a");
      bits.push([a, NEEDS_LINE], [a, AT_MOST_A_LINE]);
      break;
    }
    case "matching":
    case "faceParity":
    case "dotParity":
    case "linkFace":
    case "linkDot":
    case "cornerFromPair":
      chain = relations.path(termOf(said, "e"), termOf(said, "g"));
      break;
    case "related":
      chain = relations.path(termOf(said, "from"), termOf(said, "e"));
      break;
    case "cornerAtDot":
    case "pairAtFace":
    case "pairAtDot":
      return null;
  }
  chains.set(got, chain);
  return {
    cells: [],
    edges: [],
    edgeValues: bits,
    relations: chain.map((l) => relationKey(l.edges[0], l.edges[1])),
  };
}

function noteOf(cx: TilingCx, got: Taken, i: number, id: number): Note {
  const { witnesses, chains } = cx;
  const at = got.facts[3 * i + 1];
  const v = got.facts[3 * i + 2];
  const said = saidOf(got, i);
  const role = roleOf(cx, got);
  const chain = chains.get(got) ?? [];
  const outline = outlineOf(said);
  if (got.facts[3 * i] === RELATE) {
    const why = ((): RelationWhy => {
      switch (role) {
        case "pairFromCorner":
          return { kind: "exactlyOneAtCorner" };
        case "pairAtFace":
          return {
            kind: "faceParity",
            face: termOf(said, "f"),
            clue: termOf(said, "n"),
          };
        case "pairAtDot":
          return { kind: "dotParity", dot: termOf(said, "c") };
        case "linkFace":
          return {
            kind: "faceLink",
            face: termOf(said, "f"),
            clue: termOf(said, "n"),
            path: chain,
          };
        case "linkDot":
          return { kind: "dotLink", dot: termOf(said, "c"), path: chain };
        default:
          throw new Error(`tiling hint: ${techniqueOf(got)} notes no pair`);
      }
    })();
    return {
      kind: "relation",
      id,
      edges: [at, v >> 2],
      opposite: (v & 3) === 2,
      why,
      outline,
    };
  }
  const why = ((): CornerWhy => {
    switch (role) {
      case "cornerAtDot":
        return { kind: "atDot" };
      case "cornerCount":
        return {
          kind: "clue",
          face: termOf(said, "f"),
          clue: termOf(said, "n"),
          witness: needAt(witnesses, got, "the witnesses of a firing")[i],
        };
      case "cornerAcross":
        return { kind: "acrossTheDot" };
      case "cornerOpposite":
        return { kind: "exactlyOneAcross" };
      case "cornerFromPair":
        return { kind: "opposites", path: chain };
      default:
        throw new Error(`tiling hint: ${techniqueOf(got)} notes no corner`);
    }
  })();
  const bound = v === AT_MOST_A_LINE ? AT_MOST_A_LINE : NEEDS_LINE;
  return { kind: "corner", id, angle: at, bound, why, outline };
}

/** Keep the notes a firing takes, its facts from `first` in the graph on: a
 * firing either draws lines or notes, never both. */
function keepNotes(cx: TilingCx, got: Taken, first: number, draws: boolean): void {
  const { notes, relations } = cx;
  for (let i = 0; i < got.facts.length / 3; i++) {
    const kind = got.facts[3 * i];
    const noting = kind === STRIKE_EDGE || kind === RELATE;
    if (noting === draws)
      throw new Error(`tiling hint: ${techniqueOf(got)} both draws lines and notes`);
    if (!noting) continue;
    const note = noteOf(cx, got, i, first + i);
    notes.set(note.id, note);
    if (note.kind === "relation")
      relations.add({ edges: note.edges, opposite: note.opposite });
  }
}
