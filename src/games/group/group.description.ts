import {
  cell,
  first,
  known,
  place,
  range,
  strike,
  x as xOf,
  y,
} from "../../language/builtins.ts";
import { define, game, its, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { marked, noun, outline, ring, say, stripes } from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 3, max: 26 });
const identity = parameter({ min: 0, max: 1 });
const mul = define((a: Num, b: Num) => cell(b.minus(1), a.minus(1)));
const left = define((c: Cell) => y(c).plus(1));
const right = define((c: Cell) => xOf(c).plus(1));
const domain = name<SetOf<"num">>("domain");
const allCells = name<SetOf<"cell">>("cells");
const none = name<never>("none");
const jName = name<never>("j");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");
const aName = name<never>("a");
const bName = name<never>("b");
const cName = name<never>("c");
const i = name<never>("i");

export default game({
  game: "group",
  catalog: {
    name: "Group",
    description: "Group theory puzzle",
    objective: "Complete the unfinished Cayley table of a group.",
    collection: "original",
    family: "latin",
  },
  help: {
    rules: `Fill the grid with the letters along its top and left. With row *a*,
column *b* read as *a·b*:

- **Latin square**: every row and column holds each letter once.
- **Identity**: one letter leaves every letter unchanged.
- **Inverses**: each letter has a partner it makes the identity with.
- **Associativity**: (*a·b*)·*c* and *a*·(*b·c*) are the same letter.

The Type menu has a section for each mode:

{{rulesets}}`,
    controls: `To place a letter, click in a square to select it, then type the
letter on the keyboard. To erase a letter, click to select a square
and then press Backspace.

Right-click in a square and then type a letter to add or remove the
letter as a pencil mark, indicating letters that you think
*might* go in that square. {{sticky-pencil}}

To fill several squares at once, drag from a square along a diagonal:
every square from it to the pointer is selected, and the letter you
type goes into all of them as one move. In pencil mode the letter is
added to each of them, or taken off all of them where all have it.

You can rearrange the order of elements in the rows and columns by
dragging the column or row headings back and forth. (The rows and
columns will stay in sync with each other.) Also,
left-clicking *between* two row or column headings will add or
remove a thick line between those two rows and the corresponding pair
of columns (which is useful if you're considering a subgroup and its
cosets).

You can also use the arrow keys to move the selected square around.
Press Enter to toggle between entering letters and entering pencil
marks, and Backspace or Space to clear a square.

{{mark-all}} In Group, M is a letter you type on a grid of 13 letters
or more, so there only the button fills the marks.
Once every empty square has marks, the press crosses out of each the
letters already placed in its row and column.

From the keyboard, Shift and Left or Right moves the selected square's
column one place along the order, and Shift and Up or Down moves its row;
the rows and columns stay in sync either way. Press | to add or remove
the thick line after the selected column, and - for the line below the
selected row.`,
    sections: [
      {
        heading: "The four conditions in full",
        body: `A grid that meets them is the
[Cayley table](http://en.wikipedia.org/wiki/Cayley_table)
of a
[group](http://en.wikipedia.org/wiki/Group_(mathematics)), but the
game needs no more of the mathematics than this:

- **Latin square**. Every row and column must contain
  exactly one of each letter.
- **Identity**. There must be some letter *e* such
  that, for all *a*, the letter in row *e* column *a* and
  the one in row *a* column *e* are both *a*. Under
  {{choice:ruleset:0}}, this letter is always *e* and its row and
  column are filled in for you; under {{choice:ruleset:1}}, in the
  Type menu, you have to work out which letter is the identity.
- **Inverses**. For every letter *a*, there must be
  some letter *b* (which may sometimes be the same letter
  as *a*) such that the letters in row *a* column *b* and
  in row *b* column *a* are both the identity letter (as
  defined above).
- **Associativity**. For every combination of
  letters *a*, *b*, and *c*, denote the letter in
  row *a* column *b* by *d*, and the one in row *b*
  column *c* by *e*. Then the letters in row *d*
  column *c* and in row *a* column *e* must be the same.`,
      },
    ],
    hints: `**Hint** explains the next step rather than simply making it. It works
from your own letters and pencil marks, so it carries on from wherever
you are; if a letter you've placed is wrong, or a cell's pencil marks
have crossed out its answer, it asks you to fix the highlighted
mistakes first. It pencils in only as it needs to: a cell
with no marks counts as holding every element its row and column don't
already hold, and the hint writes a cell's marks only when its next
step crosses one out or reasons from them. If you would rather it
filled in every cell's marks first (the same as pressing **Fill marks**), set
**Hints pencil in** to **Every candidate first** in the preferences.

${hintMarks}

The hint writes products the way the grid shows them: *a·b* is the
letter in row *a*, column *b*. The step that belongs to Group alone is
associativity: once the
grid shows *a·b*, *b·c* and one of (*a·b*)·*c* and *a*·(*b·c*), the
other must be the same letter. When you have to find the identity
yourself, a product like *a·b* = *a* shows that *b* is the identity,
and a product that changes a letter rules its partner out as the
identity; the hint then crosses out that element's *identity marks*,
the pencil mark in each cell of its row and column that would have
made it the identity there.

{{wing:cell}}

Rearranging the rows and columns doesn't disturb a hint: its marks
follow the elements to wherever you've dragged them. On an Unreasonable
board, deduction can run out before the grid is full; the hint says so
rather than guessing.`,
    callouts: [
      rule(
        {
          for: from({ e: domain }).where(({ e }) =>
            domain.every((a) => call<"num">("value", mul(e, a)).eq(a)),
          ),
        },
        ({ e }) => ({
          marks: { stripes: { identity: allCells.where((c) => left(c).eq(e)) } },
          says: say`
            ${stripes(marked("identity"), "one row")} is the identity's, which
            matches the letters along the top
          `,
        }),
      ),
    ],
  },
  produces: "latin",
  words: { cell: "cell", value: "element" },
  sizes: { w, identity },
  space: { grid: { w, h: w }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  define: { mul, left, right },
  shape: [call<"bool">("latin", valueName, lines)],
  rules: {
    associative: from({ a: domain })
      .in(() => ({ b: domain }))
      .in(() => ({ c: domain }))
      .every(({ a, b, c }) =>
        call<"num">("value", mul(call<"num">("value", mul(a, b)), c)).eq(
          call<"num">("value", mul(a, call<"num">("value", mul(b, c)))),
        ),
      ),
  },
  breaches: {
    associative: [
      {
        at: mul(call<"num">("value", mul(aName, bName)), cName),
        says: "({a}{b}){c}",
        place: "above",
      },
      {
        at: mul(aName, call<"num">("value", mul(bName, cName))),
        says: "{a}({b}{c})",
        place: "below",
      },
    ],
  },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    labels: { start: i.plus(1), glyph: true },
    select: "diagonal",
    dividers: true,
    order: true,
    leadingDiagonal: true,
    hintNotes: "implicit",
    boards: ["6x6", "8x8", "12x12", "8x8i"],
    defaultTier: "Normal",
    boardTiers: {
      "6x6": ["Easy", "Normal"],
      "8x8": ["Easy", "Unreasonable"],
      "12x12": ["Normal", "Normal"],
      "8x8i": ["Normal", "Normal"],
    },
    boardSkips: { "8x8": ["Hard"] },
    hintMarks: {
      ring: "the cell the step fills in with a letter.",
      strike: "the pencil marks the step crosses out.",
      outline:
        "what the step reasons from: “this cell”, whose pencil marks it crosses out, the three products an associativity step reads, the product that gives away (or rules out) the identity, a group of cells that between them already account for the letters being crossed out, the letter just placed, or “the middle cell” a step weighs and the cells it reads.",
      stripes:
        'the row or column the sentence names: "in this row". Or the several it names together, such as "these 2 columns", where one letter fits only the outlined cells.',
    },
  },
  deal: {
    answer: "a group's table, from the shipped generators, its elements permuted",
    given:
      "every cell's element, then each hidden while the board still finishes; the identity's row and column kept where it is shown",
    tier: "one of the tiers",
    sample: {
      group: {
        hidden: "Identity hidden",
        tables: {
          3: [["BCA"]],
          4: [["BCDA"], ["BADC", "CDAB"]],
          5: [["BCDEA"]],
          6: [["CFEBAD", "BADCFE"], ["DCFEBA"]],
          7: [["BCDEFGA"]],
          8: [
            ["BCEFDGHA"],
            ["BDEFGAHC", "EGBHDCFA"],
            ["EGBHDCFA", "BAEFCDHG"],
            ["BDEFGAHC", "CHDGBEAF"],
            ["BAEFCDHG", "CEAGBHDF", "DFGAHBCE"],
          ],
          9: [["BDECGHFIA"], ["BDEAGHCIF", "CEFGHAIBD"]],
          10: [["CJEBGDIFAH", "BADCFEHGJI"], ["DCFEHGJIBA"]],
          11: [["BCDEFGHIJKA"]],
          12: [
            ["GLDKJEHCBIAF", "BCEFAGIJDKLH"],
            ["EHIJKCBLDGFA"],
            ["BEFGAIJKCDLH", "FJBKHLEGDCIA"],
            ["GLDKJEHCBIAF", "BAEFCDIJGHLK"],
            ["FDIJGHLBKAEC", "GIDKFLHCJEAB"],
          ],
          13: [["BCDEFGHIJKLMA"]],
          14: [["ELGNIBKDMFAHCJ", "BADCFEHGJILKNM"], ["FEHGJILKNMBADC"]],
          15: [["EGHCJKFMNIOBLDA"]],
          16: [
            ["MKNPFOADBGLCIEHJ"],
            ["ILKCONFPEDJHGMAB", "BDFGHIAKLMNCOEPJ"],
            ["MIHPFDCONBLAKJGE", "BEFGHJKALMNOCDPI"],
            ["IFACOGLMDEJBNPKH", "BEFGHJKALMNOCDPI"],
            ["MOHPFKCINBLADJGE", "BDFGHIEKLMNJOAPC"],
            ["MIHPFDJONBLEKCGA", "BDFGHIEKLMNJOAPC"],
            ["MOHPFDCINBLEKJGA", "BAFGHCDELMNIJKPO"],
            ["MIHPFKJONBLADCGE", "GDPHNOEKFLBCIAMJ"],
            ["MIBPFDJOGHLEKCNA", "CLEIJGMPKAOHNFDB"],
            ["MCHPFAIJNBLDEOGK", "BEFGHJKALMNOCDPI", "GKLBNOEDFPHJIAMC"],
            ["MCHPFAIJNBLDEOGK", "LOGFPKJIBNMEDCHA", "CMAIJHPFDEONBLKG"],
            ["IPKCOGMLEDJBNFAH", "BEFGHJKALMNOCDPI", "CMEIJBPFKAOGHLDN"],
            ["IPDJONFLEKCBGMAH", "FJBLMEOCGHPKAIND", "DGIEKLHNJOAMPBCF"],
            [
              "EHJKAMNBOCDPFGIL",
              "BAFGHCDELMNIJKPO",
              "CFAIJBLMDEOGHPKN",
              "DGIAKLBNCOEFPHJM",
            ],
          ],
          17: [["EFGHIJKLMNOPQABCD"]],
          18: [
            ["MKIQOPNAGLRECDBJHF", "BAEFCDJKLGHIOPMNRQ"],
            ["ECJKGHFOPDMNLRIQBA"],
            ["ECJKGHBOPAMNFRDQLI", "KNOPQCFREIGHLJAMBD"],
            ["IFNAKLQCDOPBGHREMJ", "NOQCFRIGHKLJAMPBDE", "BAEFCDJKLGHIOPMNRQ"],
            ["ECJKGHBOPAMNFRDQLI", "FDKLHIOPBMNAREQCJG"],
          ],
          19: [["EFGHIJKLMNOPQRSABCD"]],
          20: [
            ["GTDKREHOBILSFMPCJQAN", "EABICDFMGHJQKLNTOPRS"],
            ["EHIJLCMNPGQRSKBTDOFA"],
            ["DJSHQNCLTRGPEBKAIFOM", "EABICDFMGHJQKLNTOPRS"],
            ["GTDKREHOBILSFMPCJQAN", "ECBIAGFMDKJQHONTLSRP"],
            ["IGFMDKJQHONTLSREPCBA", "FDIJGHMNKLQROPTBSAEC"],
          ],
          21: [
            ["ITLSBOUERDHAGKCJNFMQP", "EJHLMKOPNRSQAUTCDBFGI"],
            ["EGHCJKFMNIPQLSTOUBRDA"],
          ],
          22: [
            ["ETGVIBKDMFOHQJSLUNAPCR", "BADCFEHGJILKNMPORQTSVU"],
            ["FEHGJILKNMPORQTSVUBADC"],
          ],
          23: [["EFGHIJKLMNOPQRSTUVWABCD"]],
          24: [
            ["QXEJWPUMKLRIVBFTSACGHNDO", "HRNOPSWCTUVBLDIJXFGAKQME"],
            ["MQBTUDRWFGHXJELINOPKSAVC"],
            ["IOQRBEUVFWGHKLAXMNPSCDTJ", "NJXOVGDKSMTFIPQELCURBWAH"],
            ["QUEJWVXFKLRIPGMNSACBOTDH", "HSNOPWLDTUVBRIAKXFGCQEMJ"],
            ["QXEJWPUMKLRIVBFTSACGHNDO", "TWHNXLRIOPUMSACQVBFDEJGK"],
            ["QUEJWVXFKLRIPGMNSACBOTDH", "BAFGHCDEMNOPIJKLTUVQRSXW"],
            [
              "QXKJWVUMESRIPGFTLDCBONAH",
              "JUEQRPXFKLWCVBMNSAIGHTDO",
              "HSNOPWLDTUVBRIAKXFGCQEMJ",
            ],
            [
              "QUKJWPXFESRIVBMNLDCGHTAO",
              "JXEQRVUMKLWCPGFTSAIBONDH",
              "TRONXLWCHVUMSAIJPGFDEQBK",
            ],
            ["MRGTULWIOPFXSDJQBVNEKCHA", "VKXHOQASNTPBCWDEUFGIJLMR"],
            ["MRGTULWIOPFXSDJQBVNEKCHA", "RMLWIGTUSDJQOPFXEKCBVNAH"],
            ["IULQRGXMSDCWOPNTEKJBVFAH", "GLMOPRSDTUBVWIEKFXHJQANC"],
            ["UJPXMRCSNHGTLWIKFVBEDQOA", "NRUFVLWIPXMOJEDQHGTCSABK"],
            ["MIBTUAQRFGHXCDEWNOPJKLVS", "OKXVFWSCGUTNDRQJBPMALIHE"],
            [
              "QXKJWVUMESRIPGFTLDCBONAH",
              "JUEQRPXFKLWCVBMNSAIGHTDO",
              "BAFGHCDEMNOPIJKLTUVQRSXW",
            ],
            [
              "QTKJWONXESRIHVUMLDCPGFAB",
              "JNEQRHTUKLWCOPXFSAIVBMDG",
              "HENOPJKLTUVBQRSAXFGWCDMI",
            ],
          ],
          25: [
            ["EHILMNPQRSFTUVBJWXDOYGAKC"],
            ["EHILMNPQRSCTUVBFWXDJYGOKA", "BDEGHIKLMNAPQRSCTUVFWXJYO"],
          ],
          26: [
            ["EXGZIBKDMFOHQJSLUNWPYRATCV", "BADCFEHGJILKNMPORQTSVUXWZY"],
            ["FEHGJILKNMPORQTSVUXWZYBADC"],
          ],
        },
      },
    },
    hide: {
      given: { keep: all(identity.eq(0), any(xOf(its.at).eq(0), y(its.at).eq(0))) },
    },
  },
  settings: {
    identity: {
      kind: "choice",
      gives: "size",
      after: "tier",
      choices: [
        {
          name: "Identity shown",
          code: "",
          rule: "The identity is *e*, and its row and column are filled in.",
          letters: "eabcdfghijklmnopqrstuvwxyz",
          bounds: {
            tiers: {
              Normal: { shorter: { min: 5 } },
              Tricky: { shorter: { min: 6 } },
              Hard: { shorter: { min: 6 } },
              Unreasonable: { shorter: { min: 5 } },
            },
          },
        },
        {
          name: "Identity hidden",
          code: "i",
          rule: "You work out which letter is the identity.",
          letters: "abcdefghijklmnopqrstuvwxyz",
          least: 4,
          tiers: ["Normal", "Tricky", "Hard", "Unreasonable"],
          bounds: {
            tiers: {
              Hard: { shorter: { min: 6 } },
              Unreasonable: { shorter: { min: 5 } },
            },
          },
        },
      ],
    },
  },
  id: [{ digits: "given", apart: "_" }],
  tierLetters: "tnhxu",
  tiers: ["Easy", "Normal", "Tricky", "Hard", "Unreasonable"],
  names: {
    dup: "a placed element's row and column",
    single: "the only element left in a cell",
    regionsFull: "every other element already placed",
    hiddenSingle: "the only cell left for an element",
    set: "elements already accounted for",
    wing: "a wing",
    associativity: "associativity",
    identityFill: "finding the identity",
    identityElim: "an element that isn't the identity",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    rule(
      {
        id: "associativity",
        tier: "Normal",
        rung: "associativity",
        for: from({ a: domain })
          .in(() => ({ b: domain }))
          .let(({ a, b }) => ({ p: mul(a, b) }))
          .where(({ p }) => known(p))
          .in(() => ({ c: domain }))
          .let(({ b, c }) => ({ q: mul(b, c) }))
          .where(({ q }) => known(q))
          .let(({ p, c }) => ({ l: mul(call<"num">("value", p), c) }))
          .let(({ a, q }) => ({ r: mul(a, call<"num">("value", q)) }))
          .where(({ l, r }) => known(l).ne(known(r))),
      },
      ({ a, b, p, c, q, l, r }) => ({
        conclude: all(
          all(known(l), call<"num">("value", l).in(call<never>("cand", r))).implies(
            place(r, call<"num">("value", l)),
          ),
          all(known(r), call<"num">("value", r).in(call<never>("cand", l))).implies(
            place(l, call<"num">("value", r)),
          ),
        ),
        says: told(
          {
            A: a,
            B: b,
            C: c,
            p,
            q,
            AB: call<"num">("value", p),
            BC: call<"num">("value", q),
          },
          ({ A, B, C, AB, BC }) => ({
            marks: {},
            fact: {
              terms: {
                third: first(setOf(l, r).where((x) => known(x))),
                V: call<"num">("value", first(setOf(l, r).where((x) => known(x)))),
              },
              marks: {},
              wordings: [
                {
                  when: known(l),
                  look: say`
                    In any group, (${A}·${B})·${C} = ${A}·(${B}·${C}), and ${outline(p, say`${A}·${B} = ${AB}`)},
                    ${outline(q, say`${B}·${C} = ${BC}`)} and ${outline(
                      marked("third"),
                      say`(${A}·${B})·${C} = ${name<never>("V")}`,
                    )}
                  `,
                  move: say`${ring(say`${A}·(${B}·${C})`)} must also be ${name<never>("V")}`,
                },
                {
                  look: say`
                    In any group, (${A}·${B})·${C} = ${A}·(${B}·${C}), and ${outline(p, say`${A}·${B} = ${AB}`)},
                    ${outline(q, say`${B}·${C} = ${BC}`)} and ${outline(
                      marked("third"),
                      say`${A}·(${B}·${C}) = ${name<never>("V")}`,
                    )}
                  `,
                  move: say`${ring(say`(${A}·${B})·${C}`)} must also be ${name<never>("V")}`,
                },
              ],
            },
          }),
        ),
      }),
    ),
    rule(
      {
        id: "identity",
        tier: "Normal",
        rung: "identityFill",
        for: from({})
          .let(() => ({
            w0: first(
              allCells.where((c) =>
                all(
                  known(c),
                  any(
                    call<"num">("value", c).eq(left(c)),
                    call<"num">("value", c).eq(right(c)),
                  ),
                ),
              ),
            ),
          }))
          .where(({ w0 }) => w0.ne(none))
          .in(() => ({ e: domain }))
          .where(({ w0, e }) =>
            any(
              all(call<"num">("value", w0).eq(left(w0)), e.eq(right(w0))),
              all(call<"num">("value", w0).ne(left(w0)), e.eq(left(w0))),
            ),
          ),
      },
      ({ w0, e }) => ({
        conclude: from({ j: domain })
          .in(({ j }) => ({ c: setOf(mul(j, e), mul(e, j)) }))
          .where(({ c }) => not(known(c)))
          .every(({ j, c }) => all(j.in(call<never>("cand", c)), place(c, j))),
        says: told({ w0, e, A: left(w0), B: right(w0) }, ({ A, B }) => ({
          marks: {},
          fact: {
            terms: { V: jName },
            marks: {},
            wordings: [
              {
                when: call<"num">("value", w0).eq(left(w0)),
                look: say`
                  The product ${outline(w0, say`${A}·${B} = ${A}`)} shows ${B} is the
                  identity
                `,
                follows: say`row ${B} and column ${B} are just the element labels`,
                move: say`${ring(say`this ${noun}`)} must be ${name<never>("V")}`,
                again: say`the identity ${outline(w0, "the outlined product")} shows`,
              },
              {
                look: say`
                  The product ${outline(w0, say`${A}·${B} = ${B}`)} shows ${A} is the
                  identity
                `,
                follows: say`row ${A} and column ${A} are just the element labels`,
                move: say`${ring(say`this ${noun}`)} must be ${name<never>("V")}`,
                again: say`the identity ${outline(w0, "the outlined product")} shows`,
              },
            ],
          },
        })),
      }),
    ),
    rule(
      {
        id: "notIdentity",
        tier: "Tricky",
        rung: "identityElim",
        for: from({ a: domain })
          .let(({ a }) => ({
            o: from({ j: domain })
              .where(({ j }) =>
                any(
                  all(known(mul(j, a)), call<"num">("value", mul(j, a)).ne(j)),
                  all(known(mul(a, j)), call<"num">("value", mul(a, j)).ne(j)),
                ),
              )
              .min(({ j }) => j),
          }))
          .where(({ o }) => o.ne(none)),
      },
      ({ a, o }) => ({
        conclude: domain.every((j) =>
          all(strike(mul(j, a), j), any(j.eq(a), strike(mul(a, j), j))),
        ),
        says: told(
          {
            A: a,
            O: o,
            shown: first(
              setOf(mul(o, a), mul(a, o)).where((x) =>
                all(known(x), call<"num">("value", x).ne(o)),
              ),
            ),
            product: call<"num">(
              "value",
              first(
                setOf(mul(o, a), mul(a, o)).where((x) =>
                  all(known(x), call<"num">("value", x).ne(o)),
                ),
              ),
            ),
          },
          ({ A, O, shown, product }) => ({
            marks: {},
            wordings: [
              {
                when: first(
                  setOf(mul(o, a), mul(a, o)).where((x) =>
                    all(known(x), call<"num">("value", x).ne(o)),
                  ),
                ).eq(mul(o, a)),
                look: say`
                  The product ${outline(shown, say`${O}·${A} = ${product}`)}, not ${O}
                  as it would be if ${A} were the identity
                `,
              },
              {
                look: say`
                  The product ${outline(shown, say`${A}·${O} = ${product}`)}, not ${O}
                  as it would be if ${A} were the identity
                `,
              },
            ],
          }),
        ),
      }),
    ),
    { use: "latin.set", tier: "Tricky", rung: "set" },
    { use: "latin.fish", tier: "Hard", rung: "set" },
    { use: "latin.wing", tier: "Hard", rung: "wing" },
  ],
});
