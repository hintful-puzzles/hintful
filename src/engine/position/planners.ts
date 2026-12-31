/**
 * What each planner a planning game's description names (`hint.planner`)
 * says of a move it plans: its facts, by name and kind, which the
 * description's `hint.say` reads to choose the move's step. The compiler
 * takes a fact's name and sort from here, and writes `say`'s type from them.
 */

import type { Relation } from "../contract/hint-words.ts";
import { SAID_VERDICTS } from "../hint/rival-judging.ts";
import type { Crossing, Rational } from "../points/points.ts";
import { INNERS, PART_KINDS } from "./search/permutation-parts.ts";

/** A fact's value by its kind, a cell as its index and a set of them as
 * theirs in order. A fact of one of several words is declared as its words,
 * and is no formula's: a step's `part` and a term of the same words read it. */
interface FactKinds {
  readonly number: number;
  readonly flag: boolean;
  readonly cell: number;
  readonly cells: readonly number[];
  /** One more move that loses, as its two cells, or none: no line that loses is
   * drawn past it (docs/hints-search.md § "Judge the rivals of a searched
   * move"), so a planner has no fact to give a longer one by. */
  readonly loses: readonly [from: number, to: number] | readonly [];
  readonly relation: Relation | null;
  /** A place a point may be put, alone in its list, and crossings: marks on
   * a board of points, which are no formula's. */
  readonly spot: readonly Rational[];
  readonly crossings: readonly Crossing[];
}

/** The compass points of the eight ways a token is sent, clockwise from
 * north: the words of the `tours` planner's `way`. */
export const COMPASS = [
  "north",
  "north-east",
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
] as const;

export const PLANNER_FACTS = {
  /** A move that flips a layer of two values on a relation's cells: how many
   * presses the position still takes, and whether no other set of them
   * finishes it. */
  toggles: { left: "number", only: "flag" },
  /** A move that changes the places of an arranged layer's hole and a piece
   * beside it: the piece being brought home, held until it is home while
   * others move aside for it; its place; and whether no later move of the
   * plan moves the piece this one does. */
  homing: { goal: "number", home: "cell", stays: "flag" },
  /** A held piece's journey, on a shortest line to where the main piece
   * finishes the board: how many journeys are left after it; the cells the
   * piece then covers; whether the same piece goes on again before any other
   * needs the room; and the first cell, before the journey, of the piece that
   * needs it, the moved piece's own where none does. */
  journeys: { left: "number", lands: "cells", onward: "flag", waits: "cell" },
  /** A mark that one path waits on another, or the move of a path that can
   * leave: the head of the path that waits or leaves, the nearest cell on its
   * way out that a path is on, its head's own where there is none, and
   * whether the move takes out other paths joined to it by marks. */
  follows: { head: "cell", on: "cell", joined: "flag" },
  /** A slide of a line, told by one piece on it: where that piece is, where
   * the slide takes it, and where its journey ends; whether the slide before
   * took the same piece here, its journey then one the engine counts the
   * steps of; and whether the finished board has such a piece where it ends.
   * Where `finish` states that board, a journey ends where the next slide
   * takes the piece, if that crosses this one, and otherwise where this one
   * does. Where it does not, it ends where the whole plan leaves the piece. */
  slides: {
    moved: "cell",
    lands: "cell",
    ends: "cell",
    continues: "flag",
    belongs: "flag",
  },
  /** A move of a block in the staged plan (`planners/stages.ts`), told by the piece
   * its stage puts in place: where that piece stands; whether the move leaves
   * every finished piece alone and is no run's; whether it puts the piece in
   * place for good, or moves it only; the finished pieces a run first takes
   * out, where they stand, and those it puts back for good, where they stand
   * before it; whether it is the move back; whether it goes on with the run
   * before it; its part in the run's technique; and beside the part, what a
   * lining up is for, whether it is undone, whether a tuck's middle brings
   * the piece in, whether a small cycle is the second, whether a small cycle
   * or a twist goes back, and whether a run was searched, each false (and
   * `inner` a tuck) of any other part. */
  stages: {
    at: "cell",
    free: "flag",
    lands: "flag",
    carries: "flag",
    lifts: "cells",
    returns: "cells",
    inverse: "flag",
    continues: "flag",
    part: PART_KINDS,
    inner: INNERS,
    undone: "flag",
    bringsIn: "flag",
    second: "flag",
    back: "flag",
    searched: "flag",
  },
  /** A move of a group that falls, on a line the search found that clears the
   * board (`clears.ts`), told by what it settled of the first move beside its
   * rivals: the removals after it on the line; the claim a rival springs, by
   * its id (the description's, which the compiler adds to `none`), the
   * rival's cells and the first cell the claim names on the board it leaves,
   * where that cell stands now; what is said of the rivals (`saidOf`), with the
   * cells of the other moves it marks and how many they are, those that keep
   * the board clearable (`goods`, `kept`) or those that lose (`lost`,
   * `losing`); a cell
   * the definition it prefers the fewest of held of that the move brings out
   * of it, else the move's own; and the relation the judging put between the
   * look and the move. */
  clears: {
    left: "number",
    springs: ["none"] as readonly string[],
    rival: "cells",
    victim: "cell",
    verdict: SAID_VERDICTS,
    goods: "cells",
    kept: "number",
    lost: "cells",
    losing: "number",
    joins: "cell",
    relation: "relation",
  },
  /** A move of a piece that jumps and takes another, on a line the search
   * found that leaves one piece (`planners/finishes.ts`), told by what it settled beside
   * its rivals, the other jumps from the same position: the jumps after it on
   * the line; whether a rival cuts a piece off, at once or after any reply, by
   * the claim `frozen`, with `samePiece` (the rival is that piece's own),
   * `victim` and the `rival`'s two cells; what is said of the rivals
   * (`saidOf`), with the jumps it marks in pairs of cells, the `goods` that can
   * still finish (the move's own first, `kept` of them) or those `lost`; a piece `stranded` that the move goes back for
   * or a rival would leave alone; the `shape` a run of jumps clears, its
   * `pieces` and whether the move `continues` the run; and the `relation`. */
  finishes: {
    left: "number",
    cut: ["none", "now", "soon"],
    samePiece: "flag",
    victim: "cell",
    rival: "cells",
    verdict: SAID_VERDICTS.filter((v) => v !== "none"),
    goods: "cells",
    kept: "number",
    lost: "cells",
    stranded: ["none", "joins", "leaves"],
    shape: ["none", "row", "column", "block"],
    pieces: "cells",
    continues: "flag",
    relation: "relation",
  },
  /** A move of a game whose columns are tubes, on a line the sweep of every
   * reachable position found (`reaches.ts`), told by: the moves the line has;
   * whether the move fills the column it lands in; whether it frees what it
   * leaves in its source before the line adds to it; whether it starts an
   * empty column the line then fills; whether no other move leaves as many
   * moves; what is said of the rivals, `oneOther` where the one other move there is
   * leads to a position that cannot finish, else `unsettled`; the cells that
   * move changes; and the relation the judging put between the look and the
   * move. */
  reaches: {
    left: "number",
    fills: "flag",
    frees: "flag",
    starts: "flag",
    roomiest: "flag",
    verdict: ["unsettled", "oneOther"],
    rival: "cells",
    relation: "relation",
  },
  /** A move of a game of columns, on a shortest line the search by what is
   * astray found (`mends.ts`), told by: the moves the line has; the cell
   * the next move takes from (its own where it is the last), whether that is of
   * what this one leaves in its source, and whether the next lands there;
   * what is said of the position's other moves (`saidOf`); and the relation
   * the judging put between the look and the move. */
  mends: {
    left: "number",
    next: "cell",
    frees: "flag",
    opens: "flag",
    verdict: SAID_VERDICTS,
    relation: "relation",
  },
  /** A slide of one of several movers, on a shortest line that brings the marked
   * one to its goal (`brings.ts`), told by the walk it is of, the slides that
   * mover makes to one purpose: the slides the line has; those the walk has
   * left, this one included; the way it goes; the cell it lands on; what the
   * walk is for (`role`): it ends on the `goal`, where another mover comes to a
   * `stop` against it, or out of another's way (`clear`); the cell the walk
   * ends on; the cell where the mover it is for stands now (its own, bound for
   * the goal); the cell that one's slide then lands on; whether another slide
   * comes first (`later`), before the walk ends, or where this one ends it,
   * before the slide it is for; and whether it goes on with the
   * slide before it. */
  brings: {
    left: "number",
    slides: "number",
    way: ["up", "right", "down", "left"],
    lands: "cell",
    role: ["goal", "stop", "clear"],
    rests: "cell",
    helps: "cell",
    there: "cell",
    later: "flag",
    continues: "flag",
  },
  /** A slide of a token that goes on until the rules stop it, on the leg the
   * tour (`tours.ts`) goes to the nearest cell it can collect by, told by: the
   * way it is sent, and the way another slide from the same square would
   * collect the leg's goal at once, with whether one would and how many cells
   * that leaves out of reach (the claim it names, `strands`); how many cells
   * the slide collects; the slides of the leg left, this one included; the
   * cell the leg is for; the rival judging's claim, `none` where the token
   * has no other slide, `only` where every other one loses it, else
   * `unsettled`; and the relation the judging put between the look and the
   * move. */
  tours: {
    way: COMPASS,
    grab: COMPASS,
    grabs: "flag",
    stranded: "number",
    sweeps: "number",
    left: "number",
    goal: "cell",
    verdict: ["unsettled", "none", "only"],
    relation: "relation",
  },
  /** A push of a piece by a token that walks, on a line the search over
   * pushes (`pushes.ts`) found, told by: the way it goes; whether another
   * push of the same piece would leave a piece stuck for good (`trap`), and
   * `why` (in a corner, where no push brings it to a goal, or jammed), whether
   * it is that piece itself (`own`), the piece otherwise (`victim`) and that
   * push's two cells (`rival`); what is said of the piece's other pushes
   * (`saidOf`), judged only where none springs a trap, with the cells of those
   * that lose in pairs (`lost`), never more than the pushes as good by two, a
   * piece having four; an empty
   * goal a piece on which would wall off the one this push fills (`shuts`); a
   * piece that cannot reach a goal while this one stands where it is, and can
   * once it is pushed, where the push does not free the token (`blocked`);
   * whether the push puts its piece on a goal (`lands`); whether it opens four
   * times the squares the token could walk to (`frees`); where it stands in a
   * run of pushes of one piece onto a goal (`run`), told where nothing else
   * is said of the run's first push, and whether it `continues` one; and the
   * relation, the judging's, or a run's place in it. */
  pushes: {
    way: ["left", "up", "right", "down"],
    trap: "flag",
    why: ["corner", "dead", "frozen"],
    own: "flag",
    victim: "cells",
    rival: "cells",
    verdict: SAID_VERDICTS,
    lost: "cells",
    shuts: "cells",
    blocked: "cells",
    lands: "flag",
    frees: "flag",
    run: ["none", "first", "next", "last"],
    continues: "flag",
    relation: "relation",
  },
  /** A move that folds two places' values into one, the first of a shortest
   * line the search by subset (`folds.ts`) found to the value `finish` asks
   * for, told by: the moves the line has, this one included; how many moves
   * start a line as short, one for each board they leave, the move's own
   * included; the rival judging's claim of the others; the sign of the
   * move's button (the description's, which the compiler gives); the value
   * the move makes; and the relation the judging put between the look and
   * the move. */
  folds: {
    left: "number",
    ways: "number",
    verdict: ["unsettled", "none", "every", "only", "onlyThese", "alsoThese"],
    sign: [] as readonly string[],
    makes: "number",
    relation: "relation",
  },
  /** A roll of a solid over its tiling, on a plan the search (`gathers.ts`)
   * found that gathers the tiles' paint onto its faces, told in legs that
   * each end by picking a tile up: the painted tiles left after it; whether
   * the tile it lands on gives up its paint (`up`), takes some (`down`) or
   * neither; the leg's painted tile where it is not the one landed on; of a
   * roll that changes no paint, whether every roll from here onto that tile
   * would land a painted face on it; of one that puts paint down, whether no
   * tile can be picked up from here without doing so, and whether the plan
   * picks that tile up again with another face, the same one, or not at all;
   * and whether it goes on with the leg before it. */
  gathers: {
    left: "number",
    lands: ["none", "up", "down"],
    goal: "cells",
    comesRound: "flag",
    forced: "flag",
    again: ["none", "another", "later"],
    continues: "flag",
  },
  /** A move that puts a point of a board of points somewhere, on the plan the
   * search (`points/untangle.ts`) made, told by: the point, the place it
   * goes and the crossings of its lines the move clears, how many (`removed`)
   * and whether any (`some`); what it does to the point's crossings (`how`),
   * their number `before` and `after` it, and whether fewer (`better`); of a
   * move that clears none overall, how many the next removes, where that
   * repays it (`opens`); of a leg of a journey of several points (`told`,
   * with `legs`, `left` after it, `finishes` and whether it `continues` one),
   * the points still to move, this one first (`moved`) and left out (`rest`),
   * and its place in the run (`relation`). */
  untangles: {
    point: "cell",
    spot: "spot",
    cleared: "crossings",
    removed: "number",
    some: "flag",
    how: ["stay", "all", "some", "cuts", "keeps", "keepsClear", "rises"],
    before: "number",
    after: "number",
    better: "flag",
    opens: "number",
    told: ["move", "first", "next", "last"],
    legs: "number",
    left: "number",
    finishes: "flag",
    continues: "flag",
    moved: "cells",
    rest: "cells",
    relation: "relation",
  },
  /** A move of an end of a hooked rope, or a free rope taken out, the first
   * of a short line the search over rope boards (`unhooks.ts`) found that
   * takes every rope out, or brings every end to a socket of its rope, told by: whether it takes a rope out; the moves of
   * an end the line has; how many other ropes are free after it that were
   * not; whether the moved one is free after it; whether the end moved lands in
   * a socket of its rope (`home`), and whether it leaves another's (`clears`);
   * how many ropes it lets its
   * last hook go of (`unhooked`); whether it is wound round one once less and
   * still hooked on it (`unwound`); how many other ropes the line's
   * next move of an end unhooks from each other or from the moved one
   * (`readied`); and whether that move goes to the hole this one empties. */
  unhooks: {
    takesOut: "flag",
    left: "number",
    freed: "cells",
    comesOff: "flag",
    home: "flag",
    clears: "flag",
    unhooked: "cells",
    unwound: "cells",
    readied: "cells",
    empties: "flag",
  },
  /** A merge of one of the smallest numbers with its equal beside it, the one
   * whose reason is the shortest to see (`merges.ts`), told by: the merges
   * left after it; whether one of the two numbers has no other equal beside it
   * (`forced`), and that number (`single`, the one that leaves its square
   * where neither has); `why` it is this merge of that number: `either` it or
   * another can still finish, or no other can, and ending on the other square
   * fails at `sight` or only `ahead`, after more merges, or that is
   * `unsettled`; the dead-end claim that then holds, by its
   * id (the description's, which the compiler adds to `none`), and the cells
   * it names; where one more merge that cannot be avoided loses the board
   * either way round, that merge from the other square, as its two cells
   * (`after`); how many merges on the dead end is (`chain`), 1 only there; and the relation the judging put between the look and the
   * move. */
  merges: {
    left: "number",
    forced: "flag",
    single: "cell",
    why: ["either", "sight", "ahead", "unsettled"],
    springs: ["none"] as readonly string[],
    victims: "cells",
    after: "loses",
    chain: "number",
    relation: "relation",
  },
  /** A move tried ahead and made where its position is best by a measure,
   * which proves nothing of its rivals, so it says nothing more of it. */
  looks: {},
} as const satisfies Record<
  string,
  Readonly<Record<string, keyof FactKinds | readonly string[]>>
>;

/** The sorts a step's marks may name on a board of points beside its points,
 * each by the kind of the fact that gives it. */
export const COORDINATE_SORTS = { spot: "spot", cleared: "crossings" } as const;

/** The planners, by the key that names each one's move. */
export type PlannerName = keyof typeof PLANNER_FACTS;

/** What planner `K` says of a move. */
export type PlannerFacts<K extends PlannerName> = {
  readonly [F in keyof (typeof PLANNER_FACTS)[K]]: (typeof PLANNER_FACTS)[K][F] extends readonly string[]
    ? (typeof PLANNER_FACTS)[K][F][number]
    : FactKinds[(typeof PLANNER_FACTS)[K][F] & keyof FactKinds];
};

/** A planned move, and what its planner says of it. */
export interface Planned<M, K extends PlannerName> {
  readonly move: M;
  readonly facts: PlannerFacts<K>;
}
