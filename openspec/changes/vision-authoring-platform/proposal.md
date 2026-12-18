## Why

The owner's direction (2026-12-15): Hintful could become an authoring tool
for puzzle games, with the collection this repository maintains as one
instance of it. People would publish games and rulesets they define, and each
player would fetch the ones they like. An author would work on a game in any
of three ways: a UI builder, the mathematical notation, or TypeScript written
by their AI agent. All three would edit the same game.

**This change is a vision, parked on purpose.** The owner does not want it
taken up yet. It has no `tasks.md`, so no session starts it. It records the
direction so that the work now on the route takes the decisions that keep the
direction open, where those decisions are also useful today, and no others.

**Why not now.** Publishing freezes the language. A published game must keep
working, which is the save-compatibility promise extended to other people's
rulesets, so every later change to the language would need a version and a
migration. Today the language changes constantly, and that freedom is how it
improves. Measured 2026-12-15, over the last 30 days: 491 commits touched
`src/describe/`, and 312 of them changed `description.schema.json`.

**Why it fits.** Measured 2026-12-15:

- All 67 games under `src/games/` are their description alone: no game
  directory holds hand-written TypeScript.
- In `src/describe/`, only `load.ts` and `schema-types.ts` import anything
  that runs only under Node, and `descriptions-in-typescript` deletes both.

## What Changes

Nothing is scheduled. The shape, as discussed with the owner on 2026-12-15:

- **The tree is the game.** A description evaluates to one tree of the
  language's nodes. The TypeScript builders, the printed notation and a UI
  builder are views of that tree, and none of them is canonical.
- **A game is published as data, never as code.** The player's device
  compiles the tree with the app's own compiler. Text from the tree is
  escaped wherever generated code carries it. The page's
  Content-Security-Policy forbids `eval` and blob workers, so the generated
  code runs in a sandboxed frame on its own origin, or through the
  evaluator.
- **A registry that needs no backend.** For example, games are published by
  pull request to a public repository whose CI runs the checks the
  collection's games pass: unique boards, deals that need no guessing, and
  techniques checked sound. The app fetches an index of the games and caches
  the ones a player picks, so it stays an offline PWA.
- **The language is versioned.** Every tree carries the version of the
  language it is written in, and a change to the language ships with a
  migration of older trees.
- **A first milestone, with no ecosystem.** The app loads one of the
  collection's own games from its JSON at runtime, compiled on the device in
  the sandbox. That proves the architecture end to end and changes nothing a
  player sees.

## What the route does toward it now

Only work that is also useful to the collection today (design.md
§ "Decisions"):

- `descriptions-in-typescript`: the tree is plain data with a language
  version; the compiler and the printer run in a browser; the generated code
  escapes text from the tree.
- `one-formula-semantics` (done): each built-in's sort checks stay on the
  tree itself, not only on the builders' types. It deleted the interpreter,
  so a formula runs by being compiled.

## Capabilities

### New Capabilities

(none until the vision is taken up)

### Modified Capabilities

(none until the vision is taken up)

## Impact

None now. When it is taken up: the app shell, the service worker and the
security headers, a sandbox for compiled code, a registry, and the language's
versioning.
