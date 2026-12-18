import {
  abs,
  adj8,
  at,
  known,
  place,
  range,
  subsets,
  within,
  x as xOf,
  y as yOf,
} from "../../language/builtins.ts";
import { clue, clues, define, game, its, parameter } from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { count } from "../../language/kinds.ts";
import {
  has,
  marked,
  numeral,
  outline,
  plural,
  type Ref,
  ring,
  say,
  shown,
  stripes,
  when,
} from "../../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 3, max: 9999 });
const h = parameter({ min: 3, max: 9999 });
const mines = parameter({ min: 0, max: 99980001 });
const countClue = clue({
  at: "cell",
  value: range(0, 8),
  means: all(
    call<"num">("value", its.at).eq(2),
    adj8(its.at)
      .count((d) => call<"num">("value", d).eq(1))
      .eq(its.v),
  ),
  probed: {
    does: "open it",
    opens: 2,
    floods: 0,
    trap: "mine",
    chords:
      "on a number with as many flags around it, open all the other squares around it",
    dug: {
      first: {
        look: say`no mine is ever laid in the first square you open or beside it`,
        move: say`${ring("this square")} can't hold one: open it to begin`,
      },
      dead: "you trod on {outline mine: a mine}",
    },
  },
});
const open = define((S: Term<SetOf<"cell">>) => S.where((d) => not(known(d))));
const unopened = define((c: Cell) => open(adj8(c)));
const needDef = define((c: Cell) =>
  countClue.at(c).minus(adj8(c).count((d) => call<"num">("value", d).eq(1))),
);
const meet = define((a: Cell, b: Cell) =>
  all(
    abs(xOf(a).minus(xOf(b))).le(2),
    abs(yOf(a).minus(yOf(b))).le(2),
    unopened(a).some((d) => d.in(unopened(b))),
  ),
);
const none = name<never>("none");
const inside = define((o: Cell) =>
  within(o, 2).where((i) =>
    all(
      i.ne(o),
      countClue.at(i).ne(none),
      unopened(i).size.gt(0),
      unopened(i).subsetOf(unopened(o)),
      unopened(i).size.lt(unopened(o).size),
    ),
  ),
);
const numbered = define((o: Cell) =>
  within(o, 2).where((b) =>
    all(b.ne(o), countClue.at(b).ne(none), unopened(b).size.gt(0)),
  ),
);
const allCells = name<SetOf<"cell">>("cells");
const left = define(mines.minus(allCells.count((c) => call<"num">("value", c).eq(1))));
const outside = define((X: Term<SetOf<"cell">>) =>
  allCells.where((c) => all(not(known(c)), c.notIn(X))),
);
const bothSides =
  "the step compares two sets of squares, and names each by the number it is read from and what that number needs";
const needsAll =
  "the numbers' needs add up to the mines left only because none of their squares are shared, which the premise has to say";
const safe = say`${ring("this square", "the ringed squares")} must be safe`;
const minesWords = say`${ring("this square", "each ringed one")} must be a mine`;
const countedAll = (one: Bool) =>
  stripes(when(one, "the striped square", "the striped squares"));
const pairShared = (one: Bool) =>
  stripes(when(one, "the striped square", "the striped squares"));
const mineMove = say`${ring(1, "this square", "each ringed one")} must be a mine`;
const safeMove = say`${ring(2, "this square", "the ringed squares")} must be safe`;
const aNeeds = (a: Ref, moreA: Bool, ra: Num) => say`
  ${outline(a, say`the ${shown(a, "outlined")}`)} needs ${when(
    moreA,
    say`${numeral(ra)} more`,
    say`${numeral(ra)} ${plural(ra, "mine", "mines")}`,
  )}
`;
const bNeeds = (b: Ref, moreB: Bool, nb: Num) => say`
  ${outline(b, say`the ${shown(b, "outlined")}`)} needs ${when(
    moreB,
    say`${numeral(nb)} more`,
    say`${numeral(nb)} ${plural(nb, "mine", "mines")}`,
  )}
`;
const bAllows = (b: Ref) => say`${outline(b, say`the ${shown(b, "outlined")}`)} allows`;
const bMines = (oneB: Bool, b: Ref, nb: Num) =>
  when(
    oneB,
    say`${outline(b, say`the ${shown(b, "outlined")}'s`)} mine`,
    say`
      all ${numeral(nb)} of ${outline(b, say`the ${shown(b, "outlined")}'s`)}
      mines
    `,
  );
const beforeWords = (i: Ref, o: Ref, noneR: Bool, r: Num) => say`
  ${outline(i, say`the ${shown(i, "outlined")}'s`)} unopened squares
  all touch ${outline(o, say`the ${shown(o, "outlined")}`)}, whose ${stripes("others (striped)")}
  ${when(
    noneR,
    "hold no mine",
    say`hold exactly ${numeral(r)} ${plural(r, "mine", "mines")}`,
  )}
`;
const beforeOther = (q: Ref, p: Ref, noneS: Bool, s: Num) => say`
  ${outline(q, say`the ${shown(q, "outlined")}'s`)} unopened squares
  all touch ${outline(p, say`the ${shown(p, "outlined")}`)}, whose
  others ${when(
    noneS,
    "hold no mine",
    say`hold exactly ${numeral(s)} ${plural(s, "mine", "mines")}`,
  )}
`;
const rName = (one: Bool) =>
  stripes(when(one, "the striped square", "the striped squares"));
const rAllows = (one: Bool) => say`${rName(one)} ${when(one, "allows", "allow")}`;
const rMines = (oneR: Bool, one: Bool, r: Num) =>
  when(
    oneR,
    say`
      ${stripes(when(one, "the striped square's", "the striped squares'"))} mine
    `,
    say`
      all ${numeral(r)} of ${stripes(
        when(one, "the striped square's", "the striped squares'"),
      )} mines
    `,
  );

export default game({
  game: "mines",
  catalog: {
    name: "Mines",
    aliases: ["Minesweeper"],
    description: "Mine-finding puzzle",
    objective: "Find all the mines without treading on any of them.",
    collection: "original",
    family: "hidden",
    similar: "Minesweeper",
  },
  help: {
    rules: `Try to expose every square in the grid that is not one of the hidden
mines, without opening any square that is a mine.

Every opened square is marked with the number of mines in the
surrounding 8 squares, if there are any; if not, all the surrounding
squares are automatically opened.

The first square you open is guaranteed to be safe, and you are
guaranteed to be able to solve the whole grid by deduction rather than
guesswork.`,
    controls: `${controls}

**Check & save** checks your flags against the mines, as it checks your
answers in every other puzzle, and highlights a flag on a square with no
mine under it.`,
    sections: [
      {
        heading: "The first square, and guessing",
        body: `The mines are laid out around the first square you open. If you undo
that first move, the board is not laid out any more: whichever square
you open next is safe in the same way, and gets a board of its own.

If a grid seems to need a guess, look again: there is a deduction to
find, perhaps one about the total number of mines. Every report since
the game was written in 2005 of a grid with two solutions, or one that
needed a guess at a safe square, has turned out to be a deduction
missed rather than a fault in how the grid was made.`,
      },
    ],
    hints: `**Hint** explains the next step rather than simply making it. Each step flags squares that must be mines or opens squares that must be safe. It waits until no flag is wrong, as **Check & save** does. The hint reasons only from the numbers you have opened, never from your flags, since a flag may be a lucky guess until the numbers prove a mine under it: a mine it mentions is one the numbers prove, and flagged by an earlier step if you had not flagged it already. An *unopened* square, in its words, is one that is neither opened nor proved.

${hintMarks}

A few ideas are worth learning by name:

* **A number that is full** already touches all its mines, so its other unopened squares are safe; **a number with just enough room** has exactly as many unopened squares as mines still to place, so they are all mines.
* **Two numbers that share squares.** If one needs more mines than the shared squares can give it, because the other number allows only so many there, its own squares must hold the rest.
* **A number inside another.** When every unopened square around one number also touches a second, the second's other squares hold exactly the difference between what the two need.
* **Counting the mines left.** Near the end, numbers whose squares do not overlap may account for every mine still to find, so every other unopened square is safe.

The first step of a new board opens a square in the middle: no mine is ever laid in the first square you open or beside it.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(countClue) })
            .let(({ k }) => ({ c: at(k) }))
            .let(({ c }) => ({
              M: adj8(c).where((d) => call<"num">("value", d).eq(1)),
            }))
            .where(({ M }) => M.size.gt(1)),
        },
        ({ c, M }) => ({
          marks: { outline: { number: setOf(c) }, stripes: { mines: M } },
          says: say`
            ${outline(marked("number"), "a number")} counts ${stripes(marked("mines"), "the mines")}
            around it
          `,
        }),
      ),
    ],
  },
  produces: "shading",
  sizes: { w, h, mines },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { open, unopened, need: needDef, meet, inside, numbered, left, outside },
  rules: { total: allCells.count((c) => call<"num">("value", c).eq(1)).eq(mines) },
  clues: { count: countClue },
  freedom: { kind: "query" },
  play: {
    values: {
      1: { does: "flag it as a mine", key: "F", glyph: " * ", paint: "flag" },
      2: { does: "open it", key: "O", glyph: "   ", paint: "open" },
    },
    primary: 2,
    secondary: 1,
    blank: 1,
    status: "Marked: {#1} / {mines}",
    boards: ["9x9n10", "9x9n35", "16x16n40", "16x16n99", "16x30n99", "16x30n170"],
    default: "9x9n10",
    hintMarks: {
      ring: "each square the step decides: it must be a mine, or it must be safe, as the sentence says.",
      outline:
        "what the step reasons from: the numbers it counts, and the mines one of them already touches.",
      stripes:
        "one set of squares the reasoning treats as a whole: the squares two numbers share, a number's squares beyond another's, or the squares a count of the mines left covers.",
    },
  },
  settings: {
    mines: {
      kind: "number",
      gives: "size",
      letter: "n",
      kw: "mines",
      name: "Mines",
      doc: "How many mines are hidden. Give a number, or a percentage such as <code>20%</code> of the grid's squares. There must be at least nine squares without a mine, because none is ever placed in or next to the first square you open.",
      min: 1,
      max: 99980001,
      onePer: 10,
      default: 10,
      spare: 9,
      percent: "area",
      fraction: true,
      unsaid: "never",
      words: "{n} mine{s}",
    },
  },
  deal: {
    answer:
      "the mines, laid out at the first square opened, none on it or beside it, so that the techniques finish the board from there",
    tier: "the one tier",
    sample: { pinned: { value: 1, from: "mines", to: "mines" }, rest: 2 },
  },
  id: [{ held: "bitmap", count: "mines" }],
  unusedLetters: { a: "size", "X#": "size", "Y#": "size" },
  tiers: ["Normal"],
  names: {
    alone: "one number's count on its own",
    pair: "two overlapping numbers compared",
    region: "a number read beside its neighbor",
    regions: "two numbers' leftovers compared",
    count: "the mines left on the board",
  },
  techniques: [
    count.both({
      as: "alone",
      tier: "Normal",
      group: from({ k: clues(countClue) }).let(({ k }) => ({ c: at(k) })),
      with: ({ c }) => ({
        set: adj8(c),
        need: needDef(c),
        rest: 2,
        fill: 1,
        marks: {
          outline: setOf(c).plus(adj8(c).where((d) => call<"num">("value", d).eq(1))),
          reads: setOf(c).plus(adj8(c)),
        },
      }),
      says: ({ c, n }) =>
        told(
          {
            c,
            v: countClue.at(c),
            more: adj8(c)
              .count((d) => call<"num">("value", d).eq(1))
              .gt(0),
            found: adj8(c).where((d) => call<"num">("value", d).eq(1)),
          },
          ({ v, more, found }) => ({
            arms: {
              met: {
                when: n.eq(0),
                move: safe,
                wordings: [
                  {
                    when: v.eq(0),
                    look: say`${outline(c, say`the ${shown(c, "outlined")}`)} has no mine around it`,
                  },
                  {
                    when: v.eq(1),
                    look: say`
                      ${outline(c, say`the ${shown(c, "outlined")}`)} already touches ${outline(found, "its mine (outlined)")}
                    `,
                  },
                  {
                    when: v.eq(2),
                    look: say`
                      ${outline(c, say`the ${shown(c, "outlined")}`)} already touches ${outline(found, "both its mines (outlined)")}
                    `,
                  },
                  {
                    look: say`
                      ${outline(c, say`the ${shown(c, "outlined")}`)} already touches ${outline(
                        found,
                        say`all ${numeral(v)} of its mines (outlined)`,
                      )}
                    `,
                  },
                ],
              },
              exact: {
                when: n.gt(0),
                move: minesWords,
                wordings: [
                  {
                    when: more,
                    look: say`
                      ${outline(c, say`the ${shown(c, "outlined")}`)} still needs ${numeral(n)}
                      ${plural(n, "mine", "mines")} and has just ${numeral(n)} unopened ${plural(n, "square", "squares")}
                      left
                    `,
                  },
                  {
                    look: say`
                      ${outline(c, say`the ${shown(c, "outlined")}`)} has exactly ${numeral(n)}
                      unopened ${plural(n, "square", "squares")} around it
                    `,
                  },
                ],
              },
            },
          }),
        ),
    }),
    count.compare({
      as: "pair",
      tier: "Normal",
      group: from({ k: clues(countClue) })
        .let(({ k }) => ({ a: at(k) }))
        .where(({ a }) => unopened(a).size.gt(0))
        .in(({ a }) => ({ b: within(a, 2) }))
        .where(({ a, b }) => all(b.ne(a), countClue.at(b).ne(none), meet(a, b))),
      with: ({ a, b }) => ({
        openA: unopened(a),
        openB: unopened(b),
        least: needDef(a),
        most: needDef(b),
        fill: 1,
        rest: 2,
      }),
      says: ({ a, b, RA }) =>
        told(
          {
            a,
            b,
            ra: needDef(a),
            nb: needDef(b),
            moreA: adj8(a)
              .count((d) => call<"num">("value", d).eq(1))
              .gt(0),
            moreB: adj8(b)
              .count((d) => call<"num">("value", d).eq(1))
              .gt(0),
            oneB: needDef(b).eq(1),
            noneB: needDef(b).eq(0),
            one: unopened(a).minus(RA).size.eq(1),
          },
          ({ ra, nb, moreA, oneB, noneB, one }) => ({
            marks: { outline: setOf(a, b), stripes: unopened(a).minus(RA) },
            again: say`
              ${when(
                noneB,
                say`${bAllows(b)} none`,
                say`${bMines(oneB, b, nb)} ${when(oneB, "is", "are")}`,
              )} in ${pairShared(one)}
            `,
            arms: {
              more: {
                when: all(RA.size.gt(0), unopened(b).minus(unopened(a)).size.eq(0)),
                look: say`
                  ${aNeeds(a, moreA, ra)}, but ${when(noneB, "none", say`at most ${numeral(nb)}`)}
                  fits in ${outline(b, say`the ${shown(b, "outlined")}'s`)} ${stripes(when(one, "square", "squares"))}
                `,
                move: mineMove,
              },
              same: {
                look: say`
                  ${outline(a, say`the ${shown(a, "outlined")}'s`)} ${stripes("squares")}
                  all touch ${outline(b, say`the ${shown(b, "outlined")}`)} too, and
                  both need ${numeral(nb)} ${plural(nb, "mine", "mines")}
                `,
                move: safeMove,
              },
              split: {
                when: RA.size.gt(0),
                look: has(
                  1,
                  say`
                    ${aNeeds(a, moreA, ra)}; ${bAllows(b)} ${when(noneB, "none", say`at most ${numeral(nb)}`)}
                    in ${pairShared(one)}
                  `,
                  say`
                    ${aNeeds(a, moreA, ra)}, which leaves ${bMines(oneB, b, nb)} in ${pairShared(one)}
                  `,
                ),
                move: say`${has(1, mineMove)}${has(2, safeMove)}`,
                long: bothSides,
              },
            },
          }),
        ),
    }),
    rule(
      {
        id: "region",
        tier: "Normal",
        for: from({ k: clues(countClue) })
          .let(({ k }) => ({ o: at(k) }))
          .where(({ o }) => unopened(o).size.gt(0))
          .in(({ o }) => ({ i: inside(o) }))
          .in(({ o }) => ({ b: numbered(o) }))
          .where(({ i, b }) => b.ne(i))
          .let(({ o, i }) => ({ R: unopened(o).minus(unopened(i)) }))
          .let(({ b }) => ({ B: unopened(b) }))
          .where(({ R, B }) => R.some((d) => d.in(B)))
          .let(({ o, i }) => ({ r: needDef(o).minus(needDef(i)) }))
          .let(({ b }) => ({ nb: needDef(b) }))
          .let(({ R, B, r, nb }) => ({ heavy: r.minus(nb).ge(R.minus(B).size) }))
          .where(({ R, B, r, nb, heavy }) =>
            all(
              any(heavy, nb.minus(r).ge(B.minus(R).size)),
              R.minus(B).size.plus(B.minus(R).size).gt(0),
            ),
          ),
      },
      ({ o, i, b, R, B, r, nb, heavy }) => ({
        conclude: all(
          heavy.implies(
            all(
              r.minus(nb).eq(R.minus(B).size),
              R.minus(B).every((d) => place(d, 1)),
              B.minus(R).every((d) => place(d, 2)),
            ),
          ),
          any(
            heavy,
            all(
              nb.minus(r).eq(B.minus(R).size),
              B.minus(R).every((d) => place(d, 1)),
              R.minus(B).every((d) => place(d, 2)),
            ),
          ),
        ),
        says: told(
          {
            o,
            i,
            b,
            r,
            nb,
            heavy,
            moreB: adj8(b)
              .count((d) => call<"num">("value", d).eq(1))
              .gt(0),
            oneB: nb.eq(1),
            oneR: r.eq(1),
            noneB: nb.eq(0),
            noneR: r.eq(0),
            one: R.size.eq(1),
          },
          ({ moreB, oneB, oneR, noneB, noneR, one }) => ({
            marks: { outline: setOf(o, i, b), stripes: R },
            again: say`
              ${when(
                heavy,
                when(
                  noneB,
                  say`${bAllows(b)} none`,
                  say`${bMines(oneB, b, nb)} ${when(oneB, "is", "are")}`,
                ),
                when(
                  noneR,
                  say`${rAllows(one)} none`,
                  say`${rMines(oneR, one, r)} ${when(oneR, "is", "are")}`,
                ),
              )} in the shared squares
            `,
            arms: {
              more: {
                when: any(
                  all(heavy, B.minus(R).size.eq(0)),
                  all(not(heavy), R.minus(B).size.eq(0)),
                ),
                look: say`
                  ${beforeWords(i, o, noneR, r)}${when(
                    heavy,
                    say`
                      , but ${when(noneB, "none", say`at most ${numeral(nb)}`)} fits in ${outline(b, say`the ${shown(b, "outlined")}'s`)}
                      unopened squares
                    `,
                    say`
                      , while ${bNeeds(b, moreB, nb)}, but ${when(noneR, "none", say`at most ${numeral(r)}`)}
                      fits in ${rName(one)}
                    `,
                  )}
                `,
                move: mineMove,
                long: bothSides,
              },
              same: {
                when: any(
                  all(heavy, R.minus(B).size.eq(0)),
                  all(not(heavy), B.minus(R).size.eq(0)),
                ),
                look: say`
                  ${beforeWords(i, o, noneR, r)}${when(
                    heavy,
                    say`
                      , and ${when(one, "that square touches", "those squares all touch")} ${outline(b, say`the ${shown(b, "outlined")}`)},
                      which needs ${numeral(nb)} too
                    `,
                    say`
                      ; ${outline(b, say`the ${shown(b, "outlined")}'s`)} unopened squares
                      are all among them, and need ${numeral(r)} too
                    `,
                  )}
                `,
                move: safeMove,
                long: bothSides,
              },
              split: {
                when: any(R.minus(B).size.gt(0), B.minus(R).size.gt(0)),
                look: say`
                  ${beforeWords(i, o, noneR, r)}${has(
                    1,
                    when(
                      heavy,
                      say`
                        , and ${bAllows(b)} ${when(noneB, "none", say`at most ${numeral(nb)}`)}
                        in the shared squares
                      `,
                      say`
                        , while ${bNeeds(b, moreB, nb)}; ${rAllows(one)} ${when(noneR, "none", say`at most ${numeral(r)}`)}
                        in the shared squares
                      `,
                    ),
                    when(
                      heavy,
                      say`, which leaves ${bMines(oneB, b, nb)} in the shared squares`,
                      say`
                        , while ${bNeeds(b, moreB, nb)}, which leaves ${rMines(oneR, one, r)}
                        in the shared squares
                      `,
                    ),
                  )}
                `,
                move: say`${has(1, mineMove)}${has(2, safeMove)}`,
                long: bothSides,
              },
            },
          }),
        ),
      }),
    ),
    count.compare({
      as: "regions",
      tier: "Normal",
      group: from({ k: clues(countClue) })
        .let(({ k }) => ({ o: at(k) }))
        .where(({ o }) => unopened(o).size.gt(0))
        .in(({ o }) => ({ i: inside(o) }))
        .let(({ o, i }) => ({ R: unopened(o).minus(unopened(i)) }))
        .let(({ o, i }) => ({ r: needDef(o).minus(needDef(i)) }))
        .in(({ o }) => ({ p: within(o, 2) }))
        .where(({ o, p }) =>
          all(p.ne(o), countClue.at(p).ne(none), unopened(p).size.gt(0)),
        )
        .in(({ p }) => ({ q: inside(p) }))
        .let(({ p, q }) => ({ S: unopened(p).minus(unopened(q)) }))
        .where(({ R, S }) => R.some((d) => d.in(S))),
      with: ({ R, r, p, q, S }) => ({
        openA: R,
        openB: S,
        least: r,
        most: needDef(p).minus(needDef(q)),
        fill: 1,
        rest: 2,
      }),
      says: ({ o, i, R, r, p, q, S, RA }) =>
        told(
          {
            o,
            i,
            p,
            q,
            r,
            s: needDef(p).minus(needDef(q)),
            noneR: r.eq(0),
            noneS: needDef(p).minus(needDef(q)).eq(0),
            one: R.size.eq(1),
          },
          ({ s, noneR, noneS, one }) => ({
            marks: { outline: setOf(o, i, p, q), stripes: R },
            again: say`
              ${when(
                noneS,
                "none of those are",
                plural(s, "that mine is", say`all ${numeral(s)} of those are`),
              )} in ${rName(one)}
            `,
            arms: {
              more: {
                when: all(RA.size.gt(0), S.minus(R).size.eq(0)),
                look: say`
                  ${beforeWords(i, o, noneR, r)}; ${beforeOther(q, p, noneS, s)}, and
                  those all lie in ${rName(one)}
                `,
                move: mineMove,
                long: bothSides,
              },
              same: {
                look: say`
                  ${beforeWords(i, o, noneR, r)}; ${beforeOther(q, p, noneS, s)}, which
                  take in ${rName(one)}
                `,
                move: safeMove,
                long: bothSides,
              },
              split: {
                when: RA.size.gt(0),
                look: say`
                  ${beforeWords(i, o, noneR, r)}; ${beforeOther(q, p, noneS, s)}${has(
                    1,
                    say`
                      , which can give ${rName(one)} ${when(noneS, "none", say`at most ${numeral(s)}`)}
                    `,
                    say`
                      , which puts ${plural(s, "its mine", say`all ${numeral(s)} of them`)}
                      in the shared squares
                    `,
                  )}
                `,
                move: say`${has(1, mineMove)}${has(2, safeMove)}`,
                long: bothSides,
              },
            },
          }),
        ),
    }),
    rule(
      {
        id: "count",
        tier: "Normal",
        for: from({})
          .let(() => ({
            C: clues(countClue).where((k) => adj8(at(k)).some((d) => not(known(d)))),
          }))
          .where(({ C }) => C.size.le(10))
          .let(() => ({ L: left }))
          .let(() => ({ u: allCells.count((c) => not(known(c))) }))
          .in(() => ({ size: range(0, 5) }))
          .in(({ C }) => ({ T: subsets(C) }))
          .where(({ size, T }) =>
            all(
              T.size.eq(size),
              from({ x: T })
                .in(() => ({ y: T }))
                .where(({ x, y }) => x.ne(y))
                .every(({ x, y }) => not(meet(at(x), at(y)))),
            ),
          )
          .let(({ T }) => ({ n: T.sum((x) => needDef(at(x))) }))
          .let(({ T }) => ({
            X: from({ x: T })
              .in(({ x }) => ({ d: unopened(at(x)) }))
              .set(({ d }) => d),
          }))
          .where(({ L, u, n, X }) =>
            all(u.gt(X.size), any(n.eq(L), L.minus(n).eq(u.minus(X.size)))),
          ),
      },
      ({ L, T, n, X }) => ({
        conclude: all(
          n.eq(left).implies(outside(X).every((d) => place(d, 2))),
          all(n.ne(left), left.minus(n).eq(outside(X).size)).implies(
            outside(X).every((d) => place(d, 1)),
          ),
        ),
        says: told(
          { hidden: L, need: n, total: mines, one: X.size.eq(1) },
          ({ hidden, need, total, one }) => ({
            marks: { outline: T.map((x) => at(x)), stripes: X },
            wordings: [
              {
                when: all(T.size.eq(0), n.eq(L)),
                look: say`all ${numeral(total)} mines are found`,
                move: safe,
              },
              {
                when: T.size.eq(0),
                look: say`
                  ${numeral(hidden)} ${plural(hidden, "mine is", "mines are")} left and
                  just ${numeral(hidden)} unopened ${plural(hidden, "square", "squares")}
                `,
                move: minesWords,
              },
              {
                when: all(n.eq(L), T.size.eq(1)),
                look: say`
                  ${numeral(hidden)} ${plural(hidden, "mine is", "mines are")} left,
                  and ${outline("the outlined number")} needs ${plural(hidden, "it", say`all ${numeral(hidden)}`)}
                  in ${countedAll(one)}
                `,
                move: safe,
              },
              {
                when: n.eq(L),
                look: say`
                  ${numeral(hidden)} ${plural(hidden, "mine is", "mines are")} left,
                  and ${outline("the outlined numbers")} need ${plural(hidden, "it", say`all ${numeral(hidden)}`)}
                  in ${countedAll(one)}, which none of them share
                `,
                move: safe,
                long: needsAll,
              },
              {
                when: T.size.eq(1),
                look: say`
                  ${numeral(hidden)} ${plural(hidden, "mine is", "mines are")} left,
                  and ${outline("the outlined number")} needs just ${numeral(need)} in ${countedAll(one)}
                `,
                move: minesWords,
              },
              {
                look: say`
                  ${numeral(hidden)} ${plural(hidden, "mine is", "mines are")} left,
                  and ${outline("the outlined numbers")} need just ${numeral(need)} in ${countedAll(one)},
                  which none of them share
                `,
                move: minesWords,
                long: needsAll,
              },
            ],
          }),
        ),
      }),
    ),
  ],
});
