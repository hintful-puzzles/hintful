/*
 * A loop that draws randomness until something happens is bounded, and says by
 * what.
 *
 * Generators are synchronous, so a "generate until it works" loop that never
 * succeeds owns its thread (`retry-limit.ts` says what that costs). A
 * deterministic loop that never ends hangs on every run and the first test to
 * reach it finds it; a loop that draws from the RNG hangs on the seed nobody
 * tried. So this holds the second kind to one of two answers: it calls a
 * `retryLimit` guard once per pass, or `BOUNDED_OTHERWISE` says what ends it.
 *
 * ON THE INSTRUMENT: keyed on shape and on references, not on a file name or a
 * list of games (Same Game's deal is in `state.ts`, Palisade's in `solver.ts`).
 *
 *   - An OPEN loop is one whose header does not count: `while`, `do…while`, and
 *     a `for` missing its condition or its incrementor. `for…of`, `for…in` and
 *     a `for` with both are bounded by what they walk.
 *   - A loop DRAWS when its header or body names an RNG: a parameter, variable
 *     or property typed `RandomState`, a variable initialized from a function
 *     declared to return one, or a function that itself draws, followed by name
 *     within a file and through relative imports across files.
 *   - A loop is GUARDED when its own body, outside any nested loop or function,
 *     calls a variable initialized from `retryLimit`, declared in a function
 *     that encloses the loop.
 *
 * What it does not see: a counted `for` that steps its counter back to retry in
 * place, an RNG parameter that takes its type from context and is used only
 * through a method call or a re-export, and a guard handed in as an argument.
 * The synthetic cases below are the known positives.
 */
import ts from "typescript";
import { isTest, type Reading, read, srcFiles } from "./tree.ts";

const RETRY_LIMIT = "engine/contract/retry-limit.ts";
const RANDOM = "engine/random/index.ts";

function sources(): Record<string, string> {
  const files = srcFiles().filter(
    (f) =>
      /^src\/(games|engine)\//.test(f) &&
      !f.startsWith("src/engine/testing/") &&
      !isTest(f),
  );
  return Object.fromEntries(files.map((f) => [f.slice("src/".length), read(f)]));
}

/**
 * What ends each open, drawing loop that takes no `retryLimit` guard: one
 * reason per loop, in source order, under the file and the named function
 * around it. The scan asserts this is exactly the set it finds unguarded, so an
 * entry cannot outlive its loop and a new bare loop cannot arrive without one.
 *
 * A reason says what ends the loop: a counter, something each pass uses up, or
 * for rejection sampling what keeps an acceptable draw on offer. "It nearly
 * always works" is not one: a loop that deals a whole board again takes a
 * guard. A guard's default budget is wrong for rejection sampling, though: one
 * free square in 1,600 is refused 10,000 times running about once in 500.
 */
const BOUNDED_OTHERWISE: Record<string, readonly string[]> = {
  "engine/fill/answer.ts › clearMistakes": [
    "empties a cell not yet emptied each pass, or ends",
  ],
  "engine/fill/deal/crossed.ts › laid": [
    "lays a wall on an open square each pass, or returns",
  ],
  "engine/fill/deal/tetromino-regions.ts › growTetrominoRegions": [
    "gives a cell with no region one each pass",
  ],
  "engine/fill/deal/tetromino-regions.ts › layOnce": [
    "lays a piece each pass, whose place then no longer fits, or ends",
  ],
  "engine/generate/divide.ts › growFromSeeds": ["a region takes a free cell each pass"],
  "engine/generate/divide.ts › growToSize": [
    "claims a free cell each pass",
    "pops a frontier entry each pass",
  ],
  "engine/generate/divide.ts › mergeToCount": [
    "joins two regions each pass or returns null",
  ],
  "engine/generate/divvy.ts › divvyRectangleAttempt": [
    "each pass grows an omino by a square or returns null, and divvyRectangle counts the attempts",
  ],
  "engine/generate/islands.ts › growIslands": [
    "lines a square not yet lined, or counts a bad step of the fifty allowed",
  ],
  "engine/board/grid/tilings/hat.ts › extendCoords": [
    "pushes a level each pass, up to n",
  ],
  "engine/board/grid/tilings/hat.ts › tryStepMetamap": [
    "walks a finite rewrite table and returns on coming back to its first entry",
  ],
  "engine/board/grid/tilings/hat.ts › walkKites": ["an enumerator over the w×h kites"],
  "engine/board/grid/tilings/penrose.ts › extendCoords": [
    "pushes a level each pass, up to n",
  ],
  "engine/board/grid/tilings/spectre.ts › extendCoords": [
    "pushes a level each pass, up to n",
  ],
  "engine/solve/latin.ts › matching": [
    "Hopcroft–Karp: each phase enlarges the matching, which neither side can exceed",
  ],
  "engine/solve/latin.ts › augmentShortestPaths": [
    "a depth-first walk of the phase's layered graph, each edge tried once",
  ],
  "engine/generate/laydomino.ts › dominoLayout": ["each pass pairs off two singletons"],
  "engine/generate/laydomino.ts › farSingleton": [
    "a breadth-first search: each square is queued once",
  ],
  "engine/generate/loopgen.ts › growLoop": [
    "each pass colors a gray face, and none is uncolored",
  ],
  "engine/random/index.ts › randomUpto": [
    "rejection sampling: a draw is accepted more often than not",
  ],
  "engine/mechanics/wires.ts › growSpanningTree": [
    "removes a possibility each pass, and a tile adds its arms once",
  ],
  "engine/position/path-deal.ts › grow": [
    "a path takes an empty cell each pass, or it stops",
  ],
  "engine/generate/paths.ts › growTour": [
    "backbites that lengthen nothing count to STALL",
  ],
  "engine/generate/rim-walk.ts › spreadOnes": [
    "each bend leaves one line fewer with a clue of 1, or it stops",
  ],
  "engine/generate/rim-walk.ts › walk": ["enters a free square each pass, or stops"],
  "engine/generate/unlike-areas.ts › drawn": [
    "each pass that goes round again merges two regions",
  ],
  "engine/fill/turning/deal.ts › network": [
    "a pass that does not reduce the ambiguous sections regenerates, under `attempt`",
  ],
  "engine/generate/wire-network.ts › severLoop": [
    "two wall-followers round a finite loop, ending when either closes",
  ],
  "engine/generate/wire-network.ts › scrambleTurns": [
    "stalled rounds count to MAX_STALLED_ROUNDS, and a worse round reshuffles under `attempt`",
  ],
  "engine/generate/rectangles.ts › placeRandomRects": ["covers a square each pass"],
  "engine/position/backward-deal.ts › backwardGrid": [
    "each pass fills cells, and one that can fill none leaves",
  ],
  "engine/position/backward-deal.ts › insertBlob": ["counts down the insertion points"],
  "engine/position/shapes-deal.ts › undoJumps": [
    "each pass adds a piece to a finite board, and one with none to undo leaves",
  ],
  "engine/generate/trail.ts › grow": [
    "each pass takes a square, and one with none to take returns",
  ],
  "engine/generate/trail.ts › growTrail": [
    "each pass grows a half by a square at least or returns",
  ],
};

type FunctionNode = ts.FunctionLikeDeclaration;
type OpenLoop = ts.WhileStatement | ts.DoStatement | ts.ForStatement;

interface Loop {
  /** `file › function`, the ledger's key. */
  owner: string;
  where: string;
  guarded: boolean;
}

/** A `throw new X(…)` standing straight after a loop that draws: the loop's
 * bound running out, in any loop shape. */
interface GiveUp {
  where: string;
  /** Whether `X` is `RetryLimitExceeded`, the one error the midend answers. */
  answered: boolean;
}

interface Scan {
  loops: Loop[];
  giveUps: GiveUp[];
}

/** The class a `throw new X(…)` right after `loop` throws, or `null`. */
function thrownAfter(loop: ts.Node): string | null {
  const block = loop.parent;
  if (!ts.isBlock(block) && !ts.isSourceFile(block)) return null;
  const next = block.statements[block.statements.indexOf(loop as ts.Statement) + 1];
  if (!next || !ts.isThrowStatement(next)) return null;
  const thrown = next.expression;
  return ts.isNewExpression(thrown) && ts.isIdentifier(thrown.expression)
    ? thrown.expression.text
    : null;
}

interface FileFacts {
  sf: ts.SourceFile;
  /** Local name → `file#exportedName`, for each relative named import. */
  imports: Map<string, string>;
  /** Every function with a name, nested ones included. */
  functions: Map<string, FunctionNode>;
  rngNames: Set<string>;
  /** Variables holding a `retryLimit` guard, by declaration. */
  guards: ts.VariableDeclaration[];
}

const isOpenLoop = (n: ts.Node): n is OpenLoop =>
  ts.isWhileStatement(n) ||
  ts.isDoStatement(n) ||
  (ts.isForStatement(n) && (!n.condition || !n.incrementor));

const isAnyLoop = (n: ts.Node): boolean =>
  ts.isIterationStatement(n, /* lookInLabeledStatements */ false);

function resolve(from: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const parts = from.split("/").slice(0, -1);
  for (const seg of specifier.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

/** The name a function is known by: its own, or the variable or property that
 * holds it. */
function nameOf(fn: ts.Node): string | null {
  if (!ts.isFunctionLike(fn)) return null;
  if (fn.name && ts.isIdentifier(fn.name)) return fn.name.text;
  const holder = fn.parent;
  if (
    (ts.isVariableDeclaration(holder) || ts.isPropertyAssignment(holder)) &&
    ts.isIdentifier(holder.name)
  ) {
    return holder.name.text;
  }
  return null;
}

type Facts = ReadonlyMap<string, FileFacts>;

/** Each file's imports and named functions. */
function readFacts(files: Record<string, string>): Facts {
  const facts = new Map<string, FileFacts>();
  for (const [path, text] of Object.entries(files)) {
    const sf = ts.createSourceFile(path, text, ts.ScriptTarget.ESNext, true);
    const imports = new Map<string, string>();
    const functions = new Map<string, FunctionNode>();
    const visit = (n: ts.Node): void => {
      if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) {
        const target = resolve(path, n.moduleSpecifier.text);
        const named = n.importClause?.namedBindings;
        if (target !== null && named && ts.isNamedImports(named)) {
          for (const el of named.elements) {
            imports.set(el.name.text, `${target}#${(el.propertyName ?? el.name).text}`);
          }
        }
      }
      const name = nameOf(n);
      if (name !== null) functions.set(name, n as FunctionNode);
      ts.forEachChild(n, visit);
    };
    visit(sf);
    facts.set(path, { sf, imports, functions, rngNames: new Set(), guards: [] });
  }
  return facts;
}

/** Whether `name`, read in `path`, is the export `wanted` of `file`. */
const refersTo = (
  facts: Facts,
  path: string,
  name: string,
  file: string,
  wanted: string,
): boolean =>
  path === file
    ? name === wanted
    : facts.get(path)?.imports.get(name) === `${file}#${wanted}`;

/** Whether `type`, written in `path`, names `RandomState`. */
function mentionsRngType(facts: Facts, path: string, type?: ts.TypeNode): boolean {
  let hit = false;
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n) && refersTo(facts, path, n.text, RANDOM, "RandomState"))
      hit = true;
    else ts.forEachChild(n, visit);
  };
  if (type) visit(type);
  return hit;
}

/** The functions declared to return a `RandomState`, as `file#name`. */
function makersIn(facts: Facts): ReadonlySet<string> {
  const makers = new Set<string>();
  for (const [path, f] of facts) {
    for (const [name, fn] of f.functions) {
      if (mentionsRngType(facts, path, fn.type)) makers.add(`${path}#${name}`);
    }
  }
  return makers;
}

/** Fill in each file's RNG names and its `retryLimit` guards. */
function markNames(facts: Facts): void {
  const makers = makersIn(facts);
  const calls = (
    path: string,
    init: ts.Expression | null,
    isTarget: (id: string) => boolean,
  ) => {
    if (!init || !ts.isCallExpression(init) || !ts.isIdentifier(init.expression))
      return false;
    const name = init.expression.text;
    return isTarget(facts.get(path)?.imports.get(name) ?? `${path}#${name}`);
  };

  for (const [path, f] of facts) {
    const visit = (n: ts.Node): void => {
      if (
        (ts.isParameter(n) ||
          ts.isVariableDeclaration(n) ||
          ts.isPropertySignature(n) ||
          ts.isPropertyDeclaration(n)) &&
        ts.isIdentifier(n.name)
      ) {
        const init = ts.isPropertySignature(n) ? null : (n.initializer ?? null);
        if (
          mentionsRngType(facts, path, n.type) ||
          calls(path, init, (id) => makers.has(id))
        ) {
          f.rngNames.add(n.name.text);
        }
        if (
          ts.isVariableDeclaration(n) &&
          calls(path, init, (id) => id === `${RETRY_LIMIT}#retryLimit`)
        ) {
          f.guards.push(n);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(f.sf);
  }
}

/** Whether `n` is read off something other than `this` and not called: a
 * field, and no function of this file however it is spelled
 * (`this.game.deal?.held` is not the class's `deal`). */
const memberOfOther = (n: ts.Identifier): boolean =>
  ts.isPropertyAccessExpression(n.parent) &&
  n.parent.name === n &&
  n.parent.expression.kind !== ts.SyntaxKind.ThisKeyword &&
  !(ts.isCallExpression(n.parent.parent) && n.parent.parent.expression === n.parent);

type Draws = (path: string, root: ts.Node) => boolean;

/** Whether a node draws. The functions that do are found to a fixpoint: one
 * that names an RNG, or names a function that draws. */
function drawsIn(facts: Facts): Draws {
  const drawing = new Set<string>();
  const draws = (path: string, root: ts.Node): boolean => {
    const f = facts.get(path);
    if (!f) return false;
    let hit = false;
    const visit = (n: ts.Node): void => {
      if (hit) return;
      if (ts.isIdentifier(n)) {
        const id = f.imports.get(n.text) ?? `${path}#${n.text}`;
        if (f.rngNames.has(n.text) || (!memberOfOther(n) && drawing.has(id)))
          hit = true;
        return;
      }
      ts.forEachChild(n, visit);
    };
    visit(root);
    return hit;
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const [path, f] of facts) {
      for (const [name, fn] of f.functions) {
        const id = `${path}#${name}`;
        if (!drawing.has(id) && draws(path, fn)) {
          drawing.add(id);
          changed = true;
        }
      }
    }
  }

  return draws;
}

const enclosingFunction = (n: ts.Node): ts.Node => {
  let p: ts.Node = n.parent;
  while (!ts.isFunctionLike(p) && !ts.isSourceFile(p)) p = p.parent;
  return p;
};

const encloses = (outer: ts.Node, inner: ts.Node): boolean => {
  for (let p: ts.Node = inner; p; p = p.parent) if (p === outer) return true;
  return false;
};

/** Whether `loop`'s own body calls a guard that is in scope for it. */
function isGuarded(f: FileFacts, loop: OpenLoop): boolean {
  const inScope = new Set(
    f.guards
      .filter((g) => encloses(enclosingFunction(g), loop))
      .map((g) => g.name.getText(f.sf)),
  );
  let hit = false;
  const visit = (n: ts.Node): void => {
    if (hit || isAnyLoop(n) || ts.isFunctionLike(n)) return;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      if (inScope.has(n.expression.text)) hit = true;
    }
    ts.forEachChild(n, visit);
  };
  visit(loop.statement);
  return hit;
}

const ownerName = (n: ts.Node): string => {
  for (let p: ts.Node = n.parent; p; p = p.parent) {
    const name = nameOf(p);
    if (name !== null) return name;
  }
  return "(top level)";
};

function scan(files: Record<string, string>): Scan {
  const facts = readFacts(files);
  markNames(facts);
  const draws = drawsIn(facts);
  const loops: Loop[] = [];
  const giveUps: GiveUp[] = [];
  for (const [path, f] of facts) {
    const visit = (n: ts.Node): void => {
      if (isAnyLoop(n) && draws(path, n)) {
        const line = f.sf.getLineAndCharacterOfPosition(n.getStart(f.sf)).line + 1;
        const where = `${path}:${line}`;
        if (isOpenLoop(n)) {
          loops.push({
            owner: `${path} › ${ownerName(n)}`,
            where,
            guarded: isGuarded(f, n),
          });
        }
        const thrown = thrownAfter(n);
        if (thrown !== null) {
          giveUps.push({
            where,
            answered: refersTo(facts, path, thrown, RETRY_LIMIT, "RetryLimitExceeded"),
          });
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(f.sf);
  }
  return { loops, giveUps };
}

/** What the ledger and the scan disagree about, one line per owner. */
function disagreements(
  loops: Loop[],
  ledger: Record<string, readonly string[]>,
): string[] {
  const bare = new Map<string, string[]>();
  for (const l of loops) {
    if (!l.guarded) bare.set(l.owner, [...(bare.get(l.owner) ?? []), l.where]);
  }
  const out: string[] = [];
  for (const owner of new Set([...bare.keys(), ...Object.keys(ledger)])) {
    const found = bare.get(owner) ?? [];
    const stated = ledger[owner]?.length ?? 0;
    if (found.length !== stated) {
      out.push(
        `${owner}: ${found.length} unguarded (${found.join(", ")}), ${stated} in the ledger`,
      );
    }
  }
  return out.sort();
}

/** A tree the scan is proved on: the two engine modules it binds to, and a
 * game whose `deal.ts` is `body`. */
function plantedGame(body: string): Record<string, string> {
  // Assembled, so that no import statement stands in this file's own text for
  // a scan of real imports to read.
  const importing = (names: string, from: string) =>
    `import { ${names} } ${"from"} "${from}";`;
  const random = "../../engine/random/index.ts";
  const retry = "../../engine/contract/retry-limit.ts";
  return {
    [RETRY_LIMIT]:
      "export function retryLimit(label: string): () => void { return () => {}; }",
    [RANDOM]: [
      "export type RandomState = { pos: number };",
      "export function randomNew(seed: string): RandomState { return { pos: 0 }; }",
      "export function randomUpto(state: RandomState, limit: number): number { return 0; }",
    ].join("\n"),
    "games/x/deal.ts": [
      importing("retryLimit as limit", retry),
      importing("RetryLimitExceeded as Spent", retry),
      importing("type RandomState, randomNew, randomUpto", random),
      importing("fill", "./fill.ts"),
      "declare function solved(): boolean;",
      body,
    ].join("\n"),
    "games/x/fill.ts": [
      importing("randomUpto, type RandomState", random),
      "const held: { rs: RandomState } = { rs: { pos: 0 } };",
      "export function fill(): boolean { return randomUpto(held.rs, 2) === 0; }",
    ].join("\n"),
  };
}

/** Each planted `deal.ts`, with the open drawing loops it holds. */
const PLANTED_LOOPS: readonly (readonly [string, string])[] = [
  // A bare retry in each open shape.
  [
    "function a(rng: RandomState) { for (;;) { if (randomUpto(rng, 2)) break; } }",
    "a:bare",
  ],
  [
    "function a(rng: RandomState) { while (true) { if (randomUpto(rng, 2)) break; } }",
    "a:bare",
  ],
  ["function a(rng: RandomState) { do {} while (randomUpto(rng, 2)); }", "a:bare"],
  ["function a(rng: RandomState) { while (!solved()) randomUpto(rng, 2); }", "a:bare"],
  [
    "function a(rng: RandomState) { for (let i = 0; ; i++) { if (randomUpto(rng, 2)) break; } }",
    "a:bare",
  ],
  [
    "function a(rng: RandomState) { for (let i = 0; i < 9; ) { i += randomUpto(rng, 2); } }",
    "a:bare",
  ],
  // A draw behind a local variable, a local function and an import.
  [
    'function a() { const r = randomNew("s"); for (;;) { if (randomUpto(r, 2)) break; } }',
    "a:bare",
  ],
  [
    "function pick(rng: RandomState) { return randomUpto(rng, 2); }\nconst b = (rng: RandomState) => { while (!pick(rng)) {} };",
    "b:bare",
  ],
  ["function a() { while (!fill()) {} }", "a:bare"],
  // A guard called once per pass, under an import alias.
  [
    'function a(rng: RandomState) { const attempt = limit("a"); for (;;) { attempt(); if (randomUpto(rng, 2)) break; } }',
    "a:guarded",
  ],
  [
    'function a(rng: RandomState) { const attempt = limit("a"); while (!randomUpto(rng, 2)) attempt(); }',
    "a:guarded",
  ],
  // A guard that is not this loop's: never called; called by the loop inside,
  // which is the one it bounds; another function's; a call that only looks
  // like one.
  [
    'function a(rng: RandomState) { const attempt = limit("a"); for (;;) { if (randomUpto(rng, 2)) break; } }',
    "a:bare",
  ],
  [
    'function a(rng: RandomState) { const attempt = limit("a"); for (;;) { for (;;) { attempt(); if (randomUpto(rng, 2)) break; } if (solved()) break; } }',
    "a:bare,a:guarded",
  ],
  [
    'function g() { const attempt = limit("g"); attempt(); }\nfunction a(rng: RandomState) { const attempt = () => {}; for (;;) { attempt(); if (randomUpto(rng, 2)) break; } }',
    "a:bare",
  ],
  [
    "declare function retryLimit(l: string): () => void;\nfunction a(rng: RandomState) { const attempt = retryLimit('a'); for (;;) { attempt(); if (randomUpto(rng, 2)) break; } }",
    "a:bare",
  ],
  // A loop that counts, and one that draws nothing.
  [
    "function a(rng: RandomState) { for (let i = 0; i < 9; i++) randomUpto(rng, 2); for (const x of [1]) randomUpto(rng, x); }",
    "",
  ],
  ["function a() { for (;;) { if (solved()) break; } }", ""],
];

/** Each planted `deal.ts`, with whether each throw after a loop is answered. A
 * throw after a loop that draws nothing is not a retry running out. */
const PLANTED_GIVE_UPS: readonly (readonly [string, string])[] = [
  [
    'function a(rng: RandomState) { for (let i = 0; i < 9; i++) { if (randomUpto(rng, 2)) return; } throw new Error("a"); }',
    "false",
  ],
  [
    'function a(rng: RandomState) { for (let i = 0; i < 9; i++) { if (randomUpto(rng, 2)) return; } throw new Spent("a"); }',
    "true",
  ],
  ['function a() { for (let i = 0; i < 9; i++) {} throw new Error("a"); }', ""],
];

/** The scan and the ledger's comparison, on trees written to be found. */
function proveScan(): string[] {
  const problems: string[] = [];
  const same = (body: string, got: string, want: string): void => {
    if (got !== want)
      problems.push(`planted loop read as "${got}", not "${want}": ${body}`);
  };
  const shape = (l: Loop) =>
    `${l.owner.split(" › ")[1]}:${l.guarded ? "guarded" : "bare"}`;
  for (const [body, want] of PLANTED_LOOPS)
    same(body, scan(plantedGame(body)).loops.map(shape).join(), want);
  for (const [body, want] of PLANTED_GIVE_UPS)
    same(
      body,
      scan(plantedGame(body))
        .giveUps.map((g) => g.answered)
        .join(),
      want,
    );
  const [bare] = PLANTED_LOOPS[0] as readonly [string, string];
  const { loops } = scan(plantedGame(bare));
  const owner = "games/x/deal.ts › a";
  const ledgers: readonly Record<string, readonly string[]>[] = [
    { [owner]: ["counts down"] },
    {},
    { [owner]: ["counts down", "twice"] },
    { [owner]: ["counts down"], "games/x/gone.ts › b": ["was here"] },
  ];
  const counts = ledgers.map((l) => disagreements(loops, l).length).join();
  same("the ledger's comparison", counts, "0,1,1,1");
  return problems;
}

export function retryBound(): Reading {
  const files = sources();
  const { loops, giveUps } = scan(files);
  const problems = proveScan();
  // The midend answers a `RetryLimitExceeded` with a sentence and the board in
  // play; any other error from a generator is a fault and propagates, which for
  // a bound that merely ran out leaves the player with a deal that never ends.
  for (const g of giveUps.filter((g) => !g.answered))
    problems.push(`${g.where}: a bound that runs out throws RetryLimitExceeded`);
  // Few are left: a loop that counts for itself does not read the deal's
  // deadline, so a deal-again loop takes the guard.
  if (giveUps.length === 0) problems.push("saw no throw after a loop that draws");
  for (const line of disagreements(loops, BOUNDED_OTHERWISE))
    problems.push(`${line}: guard it with retryLimit, or state its bound`);
  // An instrument gone blind sees none of either kind. Not counts of the tree:
  // a game moved onto its description takes its loops with it.
  if (!loops.some((l) => l.guarded)) problems.push("saw no guarded loop");
  for (const [owner, reasons] of Object.entries(BOUNDED_OTHERWISE))
    if (reasons.some((r) => r.trim() === ""))
      problems.push(`${owner}: a ledger entry with no reason`);
  return { files: Object.keys(files).length, matches: loops.length, problems };
}
