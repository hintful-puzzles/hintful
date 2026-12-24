/**
 * The words of each step of a tiling board's plan (`hint.ts`), one a
 * note placed or a line firing: a technique's own clauses, and the
 * description's `steps` for what rests on what the planner reads and no
 * formula states. The planner keeps the notes on the board as the plan goes.
 */

import type { HintStep } from "../../contract/game.ts";
import { CELL, type Sentence } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import { type Clauses, statedSentence } from "../../hint/stated.ts";
import type { StepVoice, Voice } from "../../hint/step-voice.ts";
import type { FillBoard } from "../board.ts";
import type { Edit } from "../edit.ts";
import { ASKED_EDGE, CORNER, FACE, PAIR } from "../marks.ts";
import type { FillMove } from "../notes.ts";
import { tiledPoint } from "../tessellation.ts";
import { pairKey, tilingNoteSlot } from "./notes.ts";
import type { TilingStepId } from "./reasons.ts";
import {
  AT_MOST_A_LINE,
  type CornerNote,
  type Link,
  NEEDS_LINE,
  type RelationNote,
  type TilingFiring,
  type TilingWalk,
  termOf,
  type WalkedModule,
} from "./walk.ts";

/** A step marks through its words alone. */
export type TilingHighlights = Readonly<Record<string, never>>;

export type TilingStep = HintStep<FillMove, TilingHighlights, string>;

/** What a compiled module of such a board gives the words: its `steps`,
 * spoken, and its techniques' clauses. */
export interface TiledWords {
  voice<E>(v: Voice<E>): StepVoice<Record<TilingStepId, never>, E>;
  readonly STATED?: Readonly<Record<string, { readonly step?: readonly Clauses[] }>>;
}

/** A step's sentence, its terms and marks as the description declares them. */
export type Speak = (
  id: TilingStepId,
  said: {
    readonly ring: readonly Point[];
    readonly terms?: Readonly<Record<string, unknown>>;
    readonly marks?: {
      readonly outline: Readonly<Record<string, readonly Point[]>>;
    };
  },
) => Sentence;

/** What a reference to each sort a description names is drawn on. */
export const KINDS = {
  face: FACE,
  cell: CELL,
  edge: ASKED_EDGE,
  angle: CORNER,
  pair: PAIR,
};

/** A corner note's mask with neither count struck. */
const ANY_COUNT = 0b111;

const points = (es: readonly number[]): Point[] => es.map(tiledPoint);

/** The notes on the board as the plan goes: the player's, then each one
 * placed. */
class Notes {
  readonly corners: number[];
  private readonly pairs: Map<number, number>;

  constructor(
    board: { readonly corners: ArrayLike<number> | null } & {
      readonly pairs: ReadonlyMap<number, number> | null;
    },
    private readonly edges: number,
  ) {
    this.corners = Array.from(board.corners ?? []);
    this.pairs = new Map(board.pairs ?? []);
  }

  key(a: number, b: number): number {
    return pairKey(this.edges, a, b);
  }

  hasPair(a: number, b: number): boolean {
    return this.pairs.has(this.key(a, b));
  }

  addPair(a: number, b: number, opposite: boolean): void {
    this.pairs.set(this.key(a, b), opposite ? 2 : 1);
  }
}

/** One plan being written. */
export class Planner {
  readonly steps: TilingStep[] = [];
  private readonly notes: Notes;

  constructor(
    private readonly module: WalkedModule,
    private readonly walk: TilingWalk,
    private readonly speak: Speak,
    board: FillBoard,
    private readonly clueAt: (face: number) => number,
  ) {
    this.notes = new Notes(tilingNoteSlot.of(board), board.values.length);
  }

  private push(rung: string, move: Edit, words: Sentence): void {
    this.steps.push({ move, rung, explanation: words.text, words });
  }

  /** How many of `edges` are lines on `values`. */
  private lines(edges: ArrayLike<number>, values: ArrayLike<number>): number {
    const primary = this.module.play?.primary;
    let n = 0;
    for (let i = 0; i < edges.length; i++) if (values[edges[i]] === primary) n++;
    return n;
  }

  private placeNote(
    rung: TilingStepId,
    a: number,
    b: number,
    opposite: boolean,
    words: Sentence,
  ): void {
    this.push(rung, { pair: [this.notes.key(a, b), opposite ? 2 : 1] }, words);
    this.notes.addPair(a, b, opposite);
  }

  /**
   * The one pair a chain of relations comes to, placing it a link at a time:
   * from A–B and B–C on the board, a step marks A–C, and so on to the chain's
   * far end.
   */
  private chain(links: readonly Link[]): {
    key: Point;
    opposite: boolean;
  } {
    const pointOf = (a: number, b: number): Point => tiledPoint(this.notes.key(a, b));
    const [x, y] = links[0].edges;
    if (links.length === 1) return { key: pointOf(x, y), opposite: links[0].opposite };
    const start = links[1].edges.includes(x) ? y : x;
    let end = start === x ? y : x;
    let opposite = links[0].opposite;
    for (const link of links.slice(1)) {
      const [p, q] = link.edges;
      if (p !== end && q !== end) throw new Error("tiling hint: a chain with a gap");
      const next = p === end ? q : p;
      const joined = opposite !== link.opposite;
      if (!this.notes.hasPair(start, next)) {
        const words = this.speak("pairChain", {
          ring: [pointOf(start, next)],
          terms: { mixed: joined, opposite },
          marks: {
            outline: {
              edge: [tiledPoint(end)],
              pair: [pointOf(start, end), pointOf(end, next)],
            },
          },
        });
        this.placeNote("pairChain", start, next, joined, words);
      }
      end = next;
      opposite = joined;
    }
    return { key: pointOf(start, end), opposite };
  }

  /** A step placing one corner note: one fact, or two facts from one
   * premise. */
  corner(group: readonly CornerNote[]): void {
    const f = group[0];
    let struck = 0;
    for (const g of group) struck |= 1 << g.bound;
    const had = this.notes.corners[f.angle] || ANY_COUNT;
    const mask = had & ~struck;
    const needs = (struck & (1 << NEEDS_LINE)) !== 0;
    const atMost = (struck & (1 << AT_MOST_A_LINE)) !== 0;
    const exactly = needs && atMost;
    const ring = [tiledPoint(f.angle)];
    const { outline, why } = f;
    const sp = this.walk.space;

    let rung: TilingStepId;
    let words: Sentence;
    switch (why.kind) {
      case "atDot":
        rung = "cornerAtDot";
        words = this.speak(rung, {
          ring,
          terms: { atMost: atMost && !needs, exactly },
          marks: { outline: { cell: points([sp.angleCell[f.angle]]) } },
        });
        break;
      case "clue":
        rung = "cornerFromClue";
        words = this.speak(rung, {
          ring,
          terms: {
            n: why.clue,
            total: why.witness.total,
            atLeast: f.bound === NEEDS_LINE,
          },
          marks: {
            outline: {
              face: points(outline.faces),
              angle: points(why.witness.corners),
            },
          },
        });
        break;
      case "acrossTheDot":
      case "exactlyOneAcross":
        rung = why.kind === "acrossTheDot" ? "cornerAcross" : "cornerOppositeExit";
        words = this.speak(rung, {
          ring,
          marks: {
            outline: {
              angle: points(outline.corners),
              cell: points(outline.dots),
            },
          },
        });
        break;
      case "opposites": {
        rung = "cornerFromPair";
        const pair = this.chain(why.path);
        words = this.speak(rung, {
          ring,
          terms: { exactly, atMost: atMost && !needs },
          marks: { outline: { pair: [pair.key] } },
        });
        break;
      }
    }
    this.push(rung, { corner: [f.angle, mask] }, words);
    this.notes.corners[f.angle] = mask;
  }

  /** A step placing one pair note. */
  pair(f: RelationNote, before: ArrayLike<number>): void {
    const [a, b] = f.edges;
    if (this.notes.hasPair(a, b)) return;
    const sp = this.walk.space;
    // What the board shows of a clue or a dot is read where the note is
    // placed, which may be later than where it was found: the sentence quotes
    // the board.
    const needed = (face: number): number =>
      this.clueAt(face) - this.lines(sp.faceEdges[face], before);
    const dotLines = (dot: number): number => this.lines(sp.cellEdges[dot], before);
    const ring = [tiledPoint(this.notes.key(a, b))];
    const { outline, why, opposite } = f;

    let rung: TilingStepId;
    let words: Sentence;
    switch (why.kind) {
      case "faceParity":
        rung = "pairAtClue";
        words = this.speak(rung, {
          ring,
          terms: { n: why.clue, needed: needed(why.face), opposite },
          marks: { outline: { face: points(outline.faces) } },
        });
        break;
      case "dotParity":
        rung = "pairAtDot";
        words = this.speak(rung, {
          ring,
          terms: { hasLine: dotLines(why.dot) === 1, opposite },
          marks: { outline: { cell: points(outline.dots) } },
        });
        break;
      case "exactlyOneAtCorner":
        rung = "pairAtCorner";
        words = this.speak(rung, {
          ring,
          marks: { outline: { angle: points(outline.corners) } },
        });
        break;
      case "faceLink": {
        rung = "pairAcrossClue";
        const pair = this.chain(why.path);
        words = this.speak(rung, {
          ring,
          terms: {
            n: why.clue,
            needed: needed(why.face),
            pairOpposite: pair.opposite,
            opposite,
          },
          marks: { outline: { face: points(outline.faces), pair: [pair.key] } },
        });
        break;
      }
      case "dotLink": {
        rung = "pairAcrossDot";
        const pair = this.chain(why.path);
        words = this.speak(rung, {
          ring,
          terms: {
            hasLine: dotLines(why.dot) === 1,
            pairOpposite: pair.opposite,
            opposite,
          },
          marks: { outline: { cell: points(outline.dots), pair: [pair.key] } },
        });
        break;
      }
    }
    this.placeNote(rung, a, b, opposite, words);
  }

  /** The sentence the game states for firing `p`, ringing `ring`, or `null`
   * where it states none. */
  private stated(
    p: TilingFiring,
    kind: string,
    ring: (Point & { value: number })[],
  ): { rung: string; words: Sentence } | null {
    const { said } = p;
    const stated = (this.module as unknown as TiledWords).STATED?.[kind]?.step;
    if (stated === undefined) return null;
    const marks = Object.fromEntries(
      Object.entries(said.marks).map(([role, sorts]) => [
        role,
        Object.fromEntries(
          Object.entries(sorts as Readonly<Record<string, readonly number[]>>).map(
            ([sort, es]) => [sort, points(es)],
          ),
        ),
      ]),
    );
    return {
      rung: kind,
      words: statedSentence<Point>(stated[said.wording ?? 0], {
        kind: ASKED_EDGE,
        kinds: KINDS,
        at: tiledPoint,
        // With the value it is set to, which its ring draws.
        ringAt: (e) => {
          const set = ring.find((r) => r.x === e);
          if (set === undefined)
            throw new Error(
              `tiling hint: a ring on edge ${e}, which no line is set on`,
            );
          return set;
        },
        ring,
        marks,
        terms: said.terms,
        value: String,
        noun: "edge",
      }),
    };
  }

  /** The sentence for one line firing, placing first any pair its chain of
   * pairs comes to. */
  private narrate(p: TilingFiring): { rung: string; words: Sentence } {
    const { said, outline, set, technique } = p;
    const primary = this.module.play?.primary;
    const line = set[1] === primary;
    // The ring is the edges the step sets.
    const ring: (Point & { value: number })[] = [];
    for (let i = 0; i < set.length; i += 2)
      ring.push({ ...tiledPoint(set[i]), value: set[i + 1] });

    const kind = said.arm === undefined ? technique : `${technique}.${said.arm}`;
    const own = this.stated(p, kind, ring);
    if (own !== null) return own;

    const sp = this.walk.space;
    const face = { face: points(outline.faces) };
    const words = ((): Sentence => {
      switch (p.role) {
        case "bound": {
          // The corners the count leans on are the walk's, which no formula
          // states.
          const n = termOf(said, "n");
          const marks = {
            outline: { ...face, angle: points(p.witness?.corners ?? []) },
          };
          return line
            ? this.speak("boundLine", { ring, terms: { n, fewer: n - 1 }, marks })
            : this.speak("boundEmpty", { ring, terms: { n, single: n === 1 }, marks });
        }
        case "settles": {
          const bothOpen = sp.angleEdges[termOf(said, "a")].every(
            (e) => p.before[e] === 0,
          );
          const angle = { angle: points(outline.corners) };
          const both = { outline: { ...angle, cell: points(outline.dots) } };
          const one = { outline: angle };
          if (line)
            return bothOpen
              ? this.speak("cornerBothLines", { ring, marks: both })
              : this.speak("cornerOtherLine", { ring, marks: one });
          return bothOpen
            ? this.speak("cornerNeither", { ring, marks: both })
            : this.speak("cornerOtherEmpty", { ring, marks: one });
        }
        case "exit":
          return this.speak("cornerExit", {
            ring,
            marks: {
              outline: {
                angle: points(outline.corners),
                cell: points(outline.dots),
              },
            },
          });
        case "matching": {
          const pair = this.chain(p.chain);
          return this.speak("matchingPair", {
            ring,
            terms: { n: termOf(said, "n"), line },
            marks: { outline: { ...face, pair: [pair.key] } },
          });
        }
        case "faceParity": {
          const pair = this.chain(p.chain);
          const n = termOf(said, "n");
          const drawn = this.lines(sp.faceEdges[termOf(said, "f")], p.before);
          return this.speak("parityFace", {
            ring,
            terms: { n, needed: n - drawn, opposite: pair.opposite, line },
            marks: { outline: { ...face, pair: [pair.key] } },
          });
        }
        case "dotParity": {
          const pair = this.chain(p.chain);
          const drawn = this.lines(sp.cellEdges[termOf(said, "c")], p.before);
          return this.speak("parityDot", {
            ring,
            terms: { hasLine: drawn === 1, opposite: pair.opposite, line },
            marks: { outline: { cell: points(outline.dots), pair: [pair.key] } },
          });
        }
        case "related": {
          const pair = this.chain(p.chain);
          return this.speak("related", {
            ring,
            terms: {
              opposite: pair.opposite,
              fromLine: p.before[termOf(said, "from")] === primary,
              line,
            },
            marks: {
              outline: { pair: [pair.key], edge: points(outline.edges) },
            },
          });
        }
        default:
          throw new Error(`tiling hint: ${kind} draws lines and states no words`);
      }
    })();
    return { rung: kind, words };
  }

  /** The step that draws firing `p`'s lines. */
  line(p: TilingFiring): void {
    const { rung, words } = this.narrate(p);
    this.push(rung, { set: p.set }, words);
  }
}
