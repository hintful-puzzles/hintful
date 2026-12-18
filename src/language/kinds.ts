/**
 * The kinds of rule a game places by naming its nouns, where it would
 * otherwise state each technique's formula and words. A kind is a function
 * that returns the technique it stands for, so the compiler, the soundness
 * check and the hint see a technique stated in the game's own description, and
 * the game's definitions (`need`, `open`) are the ones the kind calls.
 *
 * A placement gives the group as binders, and `with` and `says` as functions
 * of what they bind. A clause of a kind's sentence reading words the placement
 * does not give is left out, for a placement that says the step itself
 * (`says`), and `says: false` places the technique without words.
 */

import { type Element, place } from "./builtins.ts";
import {
  noun,
  outline,
  plural,
  ring,
  Said,
  say,
  stripes,
  type Words,
  when,
} from "./say.ts";
import {
  all,
  any,
  type Bool,
  call,
  from,
  type Group,
  type Num,
  name,
  not,
  type SetOf,
  type Term,
} from "./term.ts";

/** Where a placement sits on the ladder, and the id it has there. */
interface Placing {
  as: string;
  tier: string;
  from?: string;
  until?: string;
  most?: number;
  asked?: "first" | "last";
  rung?: string | string[];
}

type Vars = Record<string, Term<unknown>>;

/** A sentence's mark, over the group's own noun. */
type Mark = (words: Words) => Said;

interface Statement {
  for: Group<Vars>;
  conclude: Bool;
}

/** A technique a kind expanded to, with the defect the soundness check must
 * find in it, which is the same under any game's nouns. */
interface KindTechnique extends Partial<Statement> {
  id: string;
  tier: string;
  says?: object;
  plant: Partial<Statement>;
  fromKind: string;
}

interface Kinded<V extends Vars, W, S extends Vars> extends Placing {
  group: Group<V>;
  with: (vars: V) => W;
  says?: ((vars: V & S) => object) | false;
}

const plain = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && Object.getPrototypeOf(v) === Object.prototype;

/** `top` laid over `under`: plain objects merged key by key, anything else
 * `top`'s. */
function laidOver(under: unknown, top: unknown): unknown {
  if (!plain(under) || !plain(top)) return top;
  const out: Record<string, unknown> = { ...under };
  for (const [k, v] of Object.entries(top))
    out[k] = k in under ? laidOver(under[k], v) : v;
  return out;
}

/** `entries` without those left undefined, for want of the words they read. */
const given = (entries: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(entries).filter(([, v]) => v !== null && v !== undefined),
  );

/** `make` of the words, where every one of them is given. */
function worded<T extends readonly unknown[], R>(
  words: readonly [...T],
  make: (...words: { [K in keyof T]: NonNullable<T[K]> }) => R,
): R | null {
  return words.some((w) => w === null || w === undefined)
    ? null
    : make(...(words as unknown as { [K in keyof T]: NonNullable<T[K]> }));
}

function needed<T>(what: string, placing: Placing, x?: T | null): T {
  if (x === undefined || x === null) throw new Error(`${placing.as}: wants ${what}`);
  return x;
}

function technique(
  fromKind: string,
  placing: Placing,
  statement: Partial<Statement>,
  says: object | null,
  plant: Partial<Statement>,
): KindTechnique {
  const { as, tier, from: scale, until, most, asked, rung } = placing;
  return {
    id: as,
    ...given({ tier, from: scale, until, most, asked, rung }),
    tier,
    ...statement,
    ...(says === null ? {} : { says }),
    plant,
    fromKind,
  };
}

/** A kind's own sentence with the placement's `says` laid over it. Where the
 * placement says nothing of its own, the kind's words must be whole. */
function sentence(
  placing: Placing,
  says: object | null,
  own: Record<string, unknown>,
  terms: object,
): object {
  if (says === null) {
    const missing = Object.keys(own).filter((k) => own[k] === null);
    if (missing.length > 0)
      throw new Error(`${placing.as}: wants the words of ${missing.join(", ")}`);
  }
  return laidOver({ ...given(own), terms }, says ?? {}) as object;
}

// What the count kinds share. A group holding as many as it should holds no
// more, so the rest is the other value; one with exactly as many open squares
// as it still needs has them all hold the value. One holding more, or with
// fewer open, makes the marks inconsistent.

interface GroupWords<S extends Element> {
  set: Term<SetOf<S>>;
  /** How many the group still wants: the game's `need` of the set, unless the
   * number is the group's own (a line's clue). */
  need?: Num;
  /** What the group is, as `mark` draws it, and what it holds. */
  unit?: Words;
  items?: Words;
  mark?: Mark;
  marks?: object;
}

/** The reading that the rest are the other value. */
interface Met<S extends Element> extends GroupWords<S> {
  rest?: number;
  /** Sets an open square to the rest, where the game's are struck. */
  restMove?: (c: Term<S>) => Bool;
  has?: Words;
  restWord?: Words;
  /** What a later leg says of the move, where "too" would not read. */
  restLater?: Words;
  /** Where the group's number is 0, and it is said to take none. */
  zero?: Bool;
}

/** The reading that the open squares are all the value. */
interface Exact<S extends Element> extends GroupWords<S> {
  fill?: number;
  fillMove?: (c: Term<S>) => Bool;
  fillWord?: Words;
  fillLater?: Words;
  /** What the open squares are called. */
  slots?: Words;
}

const n = name<"num">("n");

const openIn = <S extends Element>(set: Term<SetOf<S>>): Term<SetOf<S>> =>
  call("open", set);

const needOf = <S extends Element>(w: GroupWords<S>): Num =>
  w.need ?? call("need", w.set);

const markOf = (w: GroupWords<Element>): Mark => w.mark ?? ((words) => stripes(words));

const marksOf = (w: GroupWords<Element>): object =>
  w.marks ?? { stripes: w.set, reads: w.set };

const moveOf = <S extends Element>(
  what: string,
  placing: Placing,
  move?: (c: Term<S>) => Bool,
  value?: number,
): ((c: Term<S>) => Bool) => {
  if (move !== undefined) return move;
  const to = needed(what, placing, value);
  return (c) => place(c, to);
};

const again = <S extends Element>(w: GroupWords<S>): Said | null =>
  worded([w.unit], (unit) => markOf(w)(unit));

/** "the ringed square", or "each ringed square". */
const theRinged = (verb: Words): Said =>
  say`${ring(say`the ringed ${noun}`, say`each ringed ${noun}`)} ${verb}`;

function metWords<S extends Element>(w: Met<S>): Record<string, unknown> {
  const mark = markOf(w);
  const later = w.restLater ?? worded([w.restWord], (word) => say`${word} too`);
  return {
    move: worded([w.restWord], theRinged),
    later: worded([later], theRinged),
    wordings: worded([w.unit, w.items, w.has], (unit, items, has) => [
      ...(w.zero === undefined
        ? []
        : [{ when: w.zero, look: say`${mark(unit)} takes no ${items}` }]),
      { look: say`${mark(unit)} already has ${has}` },
    ]),
  };
}

function exactWords<S extends Element>(w: Exact<S>): Record<string, unknown> {
  const mark = markOf(w);
  const slots = w.slots ?? say`open ${plural(n, "square", "squares")}`;
  const later = w.fillLater ?? worded([w.fillWord], (word) => say`${word} too`);
  const placed = name<"bool">("placed");
  return {
    look: worded(
      [w.unit, w.items],
      (unit, items) =>
        say`${mark(unit)} needs ${when(placed, say`${n} more`, say`${n}`)} ${items} and has only ${n} ${slots}`,
    ),
    move: worded([w.fillWord], theRinged),
    later: worded([later], theRinged),
  };
}

type WithN<V> = V & { n: Num };

/** A group with as many as it needs has its open squares hold the rest. */
function met<V extends Vars, S extends Element>(
  p: Kinded<V, Met<S>, { n: Num }>,
): KindTechnique {
  const w = p.with(p.group.vars);
  const rest = moveOf("rest", p, w.restMove, w.rest);
  const need = needOf(w);
  const at = (most: number): Group<WithN<V>> =>
    p.group.let(() => ({ n: need })).where(({ n }) => n.le(most)) as Group<WithN<V>>;
  const found = at(0);
  const cleared = openIn(w.set).every((c) => rest(c));
  let says: object | null = null;
  if (p.says !== false) {
    const own = metWords(w);
    says = sentence(
      p,
      p.says?.(found.vars) ?? null,
      {
        marks: marksOf(w),
        again: again(w),
        move: own["move"],
        later: own["later"],
        wordings: own["wordings"],
      },
      { n },
    );
  }
  return technique(
    "count.met",
    p,
    { for: found, conclude: all(n.eq(0), cleared) },
    says,
    { for: at(1), conclude: cleared },
  );
}

/** A group with as many open squares as it needs has them hold the value. The
 * open squares are counted, not bound, as `both`'s are; `placed`, a term of
 * the game's, says whether the group holds some already. */
function exact<V extends Vars, S extends Element>(
  p: Kinded<V, Exact<S>, { n: Num; m: Num }>,
): KindTechnique {
  const w = p.with(p.group.vars);
  const fill = moveOf("fill", p, w.fillMove, w.fill);
  const need = needOf(w);
  const at = (slack: number) =>
    p.group
      .let(() => ({ n: need }))
      .let(() => ({ m: openIn(w.set).size }))
      .where(({ m }) =>
        all(n.gt(0), slack === 0 ? n.ge(m) : n.ge(m.minus(slack))),
      ) as Group<V & { n: Num; m: Num }>;
  const found = at(0);
  const filled = openIn(w.set).every((c) => fill(c));
  let says: object | null = null;
  if (p.says !== false) {
    const own = exactWords(w);
    says = sentence(
      p,
      p.says?.(found.vars) ?? null,
      {
        marks: marksOf(w),
        again: again(w),
        look: own["look"],
        move: own["move"],
        later: own["later"],
      },
      { n },
    );
  }
  return technique(
    "count.exact",
    p,
    { for: found, conclude: all(n.eq(found.vars.m), filled) },
    says,
    { for: at(1), conclude: filled },
  );
}

/** `met` and `exact` as one technique, each group's both readings before the
 * next group's, as a game whose order rests on it states them. The open
 * squares are counted, and walked only by the conclusion that decides them:
 * bound as a set, they are gathered for every group on every pass, which made
 * Mosaic's Easy deals 1.4 times as slow. */
function both<V extends Vars, S extends Element>(
  p: Kinded<V, Met<S> & Exact<S>, { n: Num; m: Num }>,
): KindTechnique {
  const w = p.with(p.group.vars);
  const rest = moveOf("rest", p, w.restMove, w.rest);
  const fill = moveOf("fill", p, w.fillMove, w.fill);
  const need = needOf(w);
  const at = (margin: number) =>
    p.group
      .let(() => ({ n: need }))
      .let(() => ({ m: openIn(w.set).size }))
      .where(({ m }) =>
        all(any(n.le(margin), n.ge(m)), any(n.ne(0), m.gt(0))),
      ) as Group<V & { n: Num; m: Num }>;
  const found = at(0);
  const { m } = found.vars;
  const cleared = openIn(w.set).every((c) => rest(c));
  const filled = openIn(w.set).every((c) => fill(c));
  let says: object | null = null;
  if (p.says !== false) {
    const met = metWords(w);
    const exact = exactWords(w);
    const arms = worded(
      [met["move"], met["later"], met["wordings"], exact["look"], exact["move"]],
      () => ({
        met: { when: n.eq(0), ...met },
        exact: { when: n.gt(0), ...exact },
      }),
    );
    says = sentence(
      p,
      p.says?.(found.vars) ?? null,
      { marks: marksOf(w), again: again(w), arms },
      { n },
    );
  }
  return technique(
    "count.both",
    p,
    {
      for: found,
      conclude: all(n.ge(0), n.le(m), n.eq(0).implies(cleared), any(n.eq(0), filled)),
    },
    says,
    {
      for: at(1),
      conclude: all(n.le(1).implies(cleared), any(n.le(1), filled)),
    },
  );
}

interface Compared<S extends Element> {
  openA: Term<SetOf<S>>;
  openB: Term<SetOf<S>>;
  least: Num;
  most: Num;
  fill?: number;
  rest?: number;
  fillMove?: (c: Term<S>) => Bool;
  restMove?: (c: Term<S>) => Bool;
  /** The words of the move, and where each ring lies: needed only by an arm
   * the placement's `says` gives no move. */
  fillWord?: Words;
  restWord?: Words;
  outsideA?: Words;
  outsideB?: Words;
}

/** The frame of `compare`'s sentence, which the game's look and terms are laid
 * over: where each ring lies is said inside it, which tells two rings of one
 * noun apart. */
function comparedFrame<S extends Element>(
  w: Compared<S>,
  RA: Term<SetOf<S>>,
  by: Num,
): Record<string, unknown> {
  const two = name("2");
  const rest = worded(
    [w.outsideA, w.restWord],
    (outside, word) =>
      say`, and ${ring(two, say`the ringed ${noun} ${outside}`, say`each ringed ${noun} ${outside}`)} ${word}`,
  );
  const more = worded(
    [w.outsideB, w.fillWord, rest],
    (outside, word, other) =>
      say`${ring(name("1"), say`the ringed ${noun} ${outside}`, say`each ringed ${noun} ${outside}`)} ${word}${new Said(
        [{ over: "2", role: "has", words: [other] }],
      )}`,
  );
  return {
    terms: { by },
    arms: {
      more: given({
        when: RA.size.gt(0),
        move: more,
        long: "a step that fills one count's squares and clears the other's says where each of the two lies, so the player can tell which ringed square takes which",
      }),
      // The look has said that A's squares all lie in B's.
      same: given({
        when: RA.size.eq(0),
        move: worded(
          [w.restWord],
          (word) =>
            say`${ring(two, say`the ringed ${noun}`, say`each ringed ${noun}`)} ${word}`,
        ),
      }),
    },
  };
}

interface Arm {
  move?: unknown;
  long?: unknown;
}

/** `says` over the frame, a `long` going with the move it was written beside. */
function framed(
  placing: Placing,
  says: object,
  frame: Record<string, unknown>,
): object {
  const arms = frame["arms"] as Record<string, Arm>;
  const own = (says as { arms?: Record<string, Arm> }).arms ?? {};
  for (const [name, arm] of Object.entries(arms)) {
    if (own[name]?.move !== undefined) delete arm.long;
    else needed(`the move of arm ${name}`, placing, arm.move);
  }
  return laidOver(frame, says) as object;
}

/** One square of A's own more than the difference, all read as the value. */
function comparedPlant<V extends Vars, S extends Element>(
  group: Group<V>,
  w: Compared<S>,
  fill: (c: Term<S>) => Bool,
  rest: (c: Term<S>) => Bool,
): Partial<Statement> {
  const planted = group
    .let(() => ({ RA: w.openA.minus(w.openB) }))
    .let(() => ({ RB: w.openB.minus(w.openA) }))
    .let(() => ({ by: w.least.minus(w.most) }))
    .where(({ RA, RB, by }) =>
      all(by.ge(RA.size.minus(1)), RA.size.plus(RB.size).gt(0)),
    );
  const { RA, RB } = planted.vars;
  return {
    for: planted,
    conclude: all(
      RA.every((c) => fill(c)),
      RB.every((c) => rest(c)),
    ),
  };
}

/** Two counts over sets that overlap: A holds at least `least` of the value in
 * `openA`, B at most `most` in `openB`. The squares they share hold at most
 * `most`, so A's own squares, RA, hold at least the difference, `by`. Where
 * that is all of them, they hold the value, the shared squares hold all of
 * B's, and B's own squares hold the rest. More than all of them makes the
 * marks inconsistent. Each needs what only the game can name, so the look is
 * the game's. */
function compare<V extends Vars, S extends Element>(
  p: Kinded<V, Compared<S>, { by: Num; RA: Term<SetOf<S>> }>,
): KindTechnique {
  const w = p.with(p.group.vars);
  const rest = moveOf("rest", p, w.restMove, w.rest);
  const fill = moveOf("fill", p, w.fillMove, w.fill);
  const { openA, openB } = w;
  const onlyB = openB.minus(openA);
  // `by` is read before either set is made, and B's own squares only where A
  // has none: made for every pair on every pass, they doubled the time of
  // Mosaic's Unreasonable deals.
  const found = p.group
    .let(() => ({ by: w.least.minus(w.most) }))
    .where(({ by }) => by.ge(0))
    .let(() => ({ RA: openA.minus(openB) }))
    .where(({ by, RA }) =>
      all(by.ge(RA.size), any(RA.size.gt(0), onlyB.size.gt(0))),
    ) as Group<V & { by: Num; RA: Term<SetOf<S>> }>;
  const { by, RA } = found.vars;
  const says =
    p.says === false || p.says === undefined
      ? null
      : framed(p, p.says(found.vars), comparedFrame(w, RA, by));
  return technique(
    "count.compare",
    p,
    {
      for: found,
      conclude: all(
        by.eq(RA.size),
        RA.every((c) => fill(c)),
        onlyB.every((c) => rest(c)),
      ),
    },
    says,
    comparedPlant(p.group, w, fill, rest),
  );
}

export const count = { met, exact, both, compare };

// The loop kinds read lines drawn on edges: a line is 1 and an empty edge 2.

type Edge = Term<"edge">;
type Edges = Term<SetOf<"edge">>;
type Loop = { L: Edges; e: Edge; G: Term<SetOf<"cell">> };

const edges = name<SetOf<"edge">>("edges");

const end1 = (e: Edge) => call<"cell">("end1", e);
const end2 = (e: Edge) => call<"cell">("end2", e);
const through = (c: Term<"cell">, E: Edges) => call<SetOf<"cell">>("through", c, E);
const value = (e: Edge) => call<"num">("value", e);
const known = (e: Edge) => call<"bool">("known", e);

const lines = () => from({}).let(() => ({ L: edges.where((e) => value(e).eq(1)) }));

interface Early {
  /** What still needs doing once the loop closes, or a term that is always
   * true where the line may never close. */
  elsewhere: Bool;
  /** What else an edge must be to be read. */
  edge?: Bool;
  marks: object;
  /** The mark reference drawing the line the edge would close. */
  line?: Mark;
  /** Where the loop would leave out what `offWords` says, not other lines. */
  off?: Bool;
  offWords?: Words;
  edgeWords?: Words;
  lineNoun?: Words;
  /** What the loop would leave out, "" where nothing may be. */
  leaves?: Words;
  blockWord?: Words;
}

/** The sentence of a loop closing too early. */
function earlySays(placing: Placing, w: Early, says: object | null): object {
  const line = w.line ?? ((words) => outline(words));
  const close = say`${w.edgeWords ?? ring("this edge", "these edges")} would close ${line(say`the outlined ${w.lineNoun ?? "line"}`)} into a loop`;
  const off =
    w.off === undefined
      ? []
      : [
          {
            when: w.off,
            look: say`${close} that ${needed("offWords", placing, w.offWords)}`,
          },
        ];
  const look = say`${close}${w.leaves ?? " that leaves other lines out"}`;
  return sentence(
    placing,
    says,
    {
      marks: w.marks,
      move: say`it ${w.blockWord ?? "can't be a line"}`,
      wordings: [...off, { look }],
    },
    {},
  );
}

/** An open edge whose ends the lines already join would close a loop, which is
 * the answer only once nothing else needs it. Closing the last loop is the
 * defect. The ring is named by the kind, not the hint: a game's own noun for
 * it may be its square's. */
function early(
  p: Placing & {
    with: (vars: Loop) => Early;
    says?: ((vars: Loop) => object) | false;
  },
): KindTechnique {
  const L = name<SetOf<"edge">>("L");
  const e = name<"edge">("e");
  const G = name<SetOf<"cell">>("G");
  const w = p.with({ L, e, G });
  const open = () =>
    lines()
      .in(() => ({ e: edges }))
      .where(({ e }) =>
        w.edge === undefined ? not(known(e)) : all(not(known(e)), w.edge),
      )
      .let(() => ({ G: through(end1(e), L) }));
  const found = open().where(() => all(end2(e).in(G), w.elsewhere));
  const says =
    p.says === false ? null : earlySays(p, w, p.says?.(found.vars as Loop) ?? null);
  return technique("loop.early", p, { for: found, conclude: place(e, 2) }, says, {
    for: open().where(() => end2(e).in(G)),
  });
}

interface Closed {
  /** The lines at a point. */
  lines: (c: Term<"cell">) => Num;
  /** What else must be on the loop, read on its points `G`. */
  more?: (G: Term<SetOf<"cell">>) => Bool;
}

/** Lines with no loose end, while an edge is still open, are the loop: every
 * other edge is empty. Lines in more than one group, or leaving out what must
 * be on the loop, make the marks inconsistent. It carries no words: the loop
 * closing is the end of a walk. */
function closed(p: Placing & { with: Closed }): KindTechnique {
  const { lines: at, more } = p.with;
  const none = name<never>("none");
  const cells = name<SetOf<"cell">>("cells");
  const start = () => lines().let(({ L }) => ({ g: call<"edge">("first", L) }));
  const open = () => edges.some((e) => not(known(e)));
  const found = start()
    .where(({ g }) =>
      all(
        g.ne(none),
        open(),
        cells.every((c) => at(c).ne(1)),
      ),
    )
    .let(({ L, g }) => ({ G: through(end1(g), L) }));
  const { L, G } = found.vars;
  const onLoop = L.every((x) => end1(x).in(G));
  const rest = from({ e: edges })
    .where(({ e }) => not(known(e)))
    .every(({ e }) => place(e, 2));
  return technique(
    "loop.closed",
    p,
    {
      for: found,
      conclude: more === undefined ? all(onLoop, rest) : all(onLoop, more(G), rest),
    },
    null,
    // Lines with a loose end read as closed.
    {
      for: start()
        .where(({ g }) => all(g.ne(none), open()))
        .let(({ L, g }) => ({ G: through(end1(g), L) })),
    },
  );
}

export const loop = { early, closed };
