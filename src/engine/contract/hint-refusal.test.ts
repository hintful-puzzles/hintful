/*
 * A game's own hint refusal is about that game, and every refusal's verdict is
 * its advice.
 *
 * `HintRefusal`'s type already keeps a game from returning a sentence it
 * typed: the only ways to make one are `hint-refusal.ts`'s kinds and the
 * dead-end escapes, `puzzleDeadEnd` and `markedDeadEnd`. What the type cannot
 * see is a sentence passed through an escape that another game also passes, or
 * that spells out a kind, so this reads every escape call in the tree and holds
 * each one to what the escape is for:
 *
 *  - **used by one game only.** Two games refusing for the same reason is a
 *    situation the collection has, which is what a kind is. No roster says
 *    which reasons are genuine; the sharing does.
 *  - **not a kind's words.**
 *  - **a dead end's words**: it tells the player to undo, as every kind
 *    `isDeadEnd` calls one does, and no other kind does.
 *
 * ON THE INSTRUMENT: keyed on a call of either escape, bound through its
 * import, wherever it appears, including the engine's hint builders. A
 * template's words are read with each substitution as a hole, a
 * `markedDeadEnd`'s through its `phrase` template,
 * and a call whose argument is none of these fails, since its sentence could
 * not be read. A call whose argument is words `undoWords` makes relays a
 * description's: its sentences are each description's `hint.undo`, read as
 * the engine says them, each the description's game's.
 */
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { calloutPieces } from "../hint/stated-clauses.ts";
import { parsed, resolveSpecifier, usesOf, where } from "../testing/syntax.ts";
import {
  ALREADY_SOLVED,
  CONTRADICTION_UNLOCALIZED,
  DEDUCTION_EXHAUSTED,
  FIX_MISTAKES_FIRST,
  GAME_OVER,
  type HintRefusal,
  isDeadEnd,
  NO_MOVE_WORTH_MAKING,
  PUZZLE_NOT_REASONABLE,
  SEARCH_OUT_OF_REACH,
} from "./hint-refusal.ts";
import { NO_SOLUTION_FROM_HERE, SOLUTION_UNKNOWN } from "./solve-failure.ts";

const sources = {
  ...import.meta.glob<string>("../../games/**/*.ts", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  ...import.meta.glob<string>("../**/*.ts", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
};

/** Each description's `hint.undo`, as its compiled module holds it. */
const undos = import.meta.glob<Readonly<Record<string, string>>>(
  "../../generated/games/*/*.compiled.ts",
  { import: "undo", eager: true },
);

/** Each description's `hint.lost`, as its compiled module holds it. */
const losts = import.meta.glob<string>("../../generated/games/*/*.compiled.ts", {
  import: "lost",
  eager: true,
});

/** Each dug board's `probed.dug.dead`, said as `hint.lost` is. */
const probeds = import.meta.glob<{ readonly dug?: { readonly dead: string } }>(
  "../../generated/games/*/*.compiled.ts",
  { import: "probed", eager: true },
);

/** Every kind a game's `hint` can return. */
const REFUSAL_KINDS: readonly HintRefusal[] = [
  CONTRADICTION_UNLOCALIZED,
  DEDUCTION_EXHAUSTED,
  GAME_OVER,
  NO_MOVE_WORTH_MAKING,
  PUZZLE_NOT_REASONABLE,
  SEARCH_OUT_OF_REACH,
  NO_SOLUTION_FROM_HERE,
  SOLUTION_UNKNOWN,
];

const KINDS = new Set<string>([...REFUSAL_KINDS, ALREADY_SOLVED, FIX_MISTAKES_FIRST]);

/** A sentence whose advice is to go back: one of its sentences opens "Undo". */
const SAYS_UNDO = /(?:^|[.:!] )Undo\b/;

/** A template's words, with each substitution written `${…}`. Built from its
 * parts so it reads as the text it is, not as a template missing its backticks. */
const HOLE = `$${"{…}"}`;

const ESCAPES = new Set(["puzzleDeadEnd", "markedDeadEnd"]);

interface Call {
  /** The sentence, or `null` when the argument cannot be read. */
  sentence: string | null;
  /** The escape called. */
  via: string;
  owner: string;
  where: string;
}

/** `src/games/<id>/…` belongs to `<id>`; anything else to the engine. */
function ownerOf(path: string): string {
  return /^src\/games\/([^/]+)\//.exec(path)?.[1] ?? "engine";
}

const REFUSAL = "src/engine/contract/hint-refusal.ts";
const UNDO_WORDS = { module: "src/engine/hint/callouts.ts", name: "undoWords" };
const PHRASE = { module: "src/engine/contract/hint-words.ts", name: "phrase" };

function templateText(t: ts.TemplateLiteral): string {
  if (ts.isNoSubstitutionTemplateLiteral(t)) return t.text;
  return t.head.text + t.templateSpans.map((s) => HOLE + s.literal.text).join("");
}

function sentenceOf(via: string, arg?: ts.Expression): string | null {
  if (!arg) return null;
  if (via === "markedDeadEnd") {
    const tagged =
      ts.isTaggedTemplateExpression(arg) &&
      usesOf(arg.getSourceFile(), PHRASE).some(({ node }) => node === arg.tag);
    return tagged ? templateText(arg.template) : null;
  }
  if (ts.isStringLiteral(arg)) return arg.text;
  if (ts.isNoSubstitutionTemplateLiteral(arg) || ts.isTemplateExpression(arg))
    return templateText(arg);
  return null;
}

/** The names `sf` binds to words `undoWords` makes. */
function undoSayers(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const { node, kind } of usesOf(sf, UNDO_WORDS)) {
    if (kind !== "call") continue;
    const made = node.parent.parent;
    if (ts.isVariableDeclaration(made) && ts.isIdentifier(made.name))
      names.add(made.name.text);
  }
  return names;
}

const calls: Call[] = [];
let relays = 0;
let filesScanned = 0;
for (const [key, text] of Object.entries(sources)) {
  const path = resolveSpecifier("src/engine/contract/x.ts", key);
  if (path.endsWith(".test.ts") || path === REFUSAL) continue;
  filesScanned++;
  const sf = parsed(path, text);
  // Bound through the import, so a renamed import is read and a local
  // function of the same name is not.
  const sayers = undoSayers(sf);
  for (const via of ESCAPES)
    for (const { node, kind } of usesOf(sf, { module: REFUSAL, name: via })) {
      if (kind !== "call") continue;
      const call = node.parent as ts.CallExpression;
      const [arg] = call.arguments;
      if (
        arg !== undefined &&
        ts.isCallExpression(arg) &&
        ts.isIdentifier(arg.expression) &&
        sayers.has(arg.expression.text)
      ) {
        relays++;
        continue;
      }
      calls.push({
        sentence: sentenceOf(via, call.arguments[0]),
        via,
        owner: ownerOf(path),
        where: where(call),
      });
    }
}

// A description's dead-end words, as the engine says them: each reference
// in its first form, the sentence capitalized and closed on "Undo.". A lost
// board's words (`hint.lost`) are said the same way.
for (const [key, undo] of Object.entries(undos)) {
  const game = /\/games\/([^/]+)\//.exec(key)?.[1] ?? key;
  const path = `src/games/${game}/${game}.description.yaml`;
  const lost = losts[key];
  const dead = probeds[key]?.dug?.dead;
  const said = {
    ...undo,
    ...(lost === undefined ? {} : { lost }),
    ...(dead === undefined ? {} : { dead }),
  };
  for (const [id, says] of Object.entries(said)) {
    const words = calloutPieces(says, true)
      .map((p) => p.text)
      .join("");
    calls.push({
      sentence: `${words.charAt(0).toUpperCase()}${words.slice(1)}. Undo.`,
      via: "markedDeadEnd",
      owner: ownerOf(path),
      where: `${path}: hint undo ${id}`,
    });
  }
}

describe("a game's own hint refusal", () => {
  it("is not vacuous — the tree was read and the escapes' calls were found", () => {
    // An unmatched glob yields `{}`, and every assertion below would then pass
    // over nothing. The games that still write a refusal by hand (Mines) and
    // the descriptions' words are the known positives, some of them marked.
    expect(filesScanned).toBeGreaterThan(300);
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(calls.some((c) => c.via === "markedDeadEnd")).toBe(true);
    expect(calls.some((c) => c.where.endsWith("hint undo lost"))).toBe(true);
    // A template's substitution is read as a hole, which no call in the tree
    // has for now.
    const sf = ts.createSourceFile(
      "x.ts",
      `f(\`a $${"{x}"} b\`);`,
      ts.ScriptTarget.Latest,
      true,
    );
    const [statement] = sf.statements;
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isCallExpression(statement.expression)
    )
      throw new Error("no call");
    expect(sentenceOf("puzzleDeadEnd", statement.expression.arguments[0])).toBe(
      `a ${HOLE} b`,
    );
    // The engine relays the descriptions' words, and they were read.
    expect(relays).toBeGreaterThan(0);
    expect(
      calls.some((c) => c.where.endsWith(".description.yaml: hint undo frozen")),
    ).toBe(true);
  });

  it("is a sentence the scan can read", () => {
    const unread = calls.filter((c) => c.sentence === null).map((c) => c.where);
    expect(
      unread,
      "pass puzzleDeadEnd a string literal or template, and markedDeadEnd a phrase template",
    ).toEqual([]);
  });

  it("belongs to one game: a reason two games give is a kind", () => {
    const owners = new Map<string, Set<string>>();
    for (const c of calls) {
      if (c.sentence === null) continue;
      const set = owners.get(c.sentence) ?? new Set<string>();
      set.add(c.owner);
      owners.set(c.sentence, set);
    }
    const shared = [...owners]
      .filter(([, games]) => games.size > 1)
      .map(([s, games]) => `${JSON.stringify(s)}: ${[...games].sort().join(", ")}`);
    expect(shared, "add a kind to hint-refusal.ts for these").toEqual([]);
  });

  it("is not a kind spelled out", () => {
    const copies = calls.flatMap(({ sentence, where }) =>
      sentence !== null && KINDS.has(sentence) ? [where] : [],
    );
    expect(copies, "use the kind itself").toEqual([]);
  });

  it("is a dead end, so it tells the player to undo", () => {
    const silent = calls.flatMap(({ sentence, where }) =>
      sentence !== null && !SAYS_UNDO.test(sentence) ? [`${where}: ${sentence}`] : [],
    );
    expect(silent).toEqual([]);
  });
});

describe("a refusal kind's verdict", () => {
  it("is a dead end exactly when its advice is to undo", () => {
    const wrong = REFUSAL_KINDS.filter((k) => isDeadEnd(k) !== SAYS_UNDO.test(k));
    expect(wrong).toEqual([]);
    // Both verdicts are present, so the comparison above can fail either way.
    expect(REFUSAL_KINDS.filter(isDeadEnd).length).toBeGreaterThan(0);
    expect(REFUSAL_KINDS.filter((k) => !isDeadEnd(k)).length).toBeGreaterThan(0);
  });
});
