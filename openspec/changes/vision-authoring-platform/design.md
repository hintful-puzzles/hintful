## Context

Parked on purpose (proposal.md). It is opened by the owner, and by no
session on its own initiative. It is not on the route of
`clean-after-the-restructuring`.

The research line it serves is the one the language was first written for:
`archive/2026-10-29-investigate-a-language-for-puzzle-games/language.md`
§ "What it is for", aims 2 and 3. Aim 2 is reasoning about the space of
puzzle games, and aim 3 is invention. A corpus of games written by people
and their agents is data for both.

## Decisions

- **The tree is canonical, and the surfaces are views (owner,
  2026-12-15).** Ludii is the precedent: its game description language is a
  grammar generated from the constructors of the classes that implement it,
  one to one with them (Browne, "A Class Grammar for General Games",
  Advances in Computer Games 2016). Here the builders play the part of the
  constructors, and the printed notation plays the part of the generated
  grammar.
- **Anything an author wants kept lives in the tree.** Names, notes and
  definitions are nodes, so they survive a round trip through the UI
  builder. A TypeScript comment or a local helper does not survive one.
- **The route takes only what is also useful now (owner, 2026-12-15).**
  A step toward this vision goes into a change on the route only where it
  also pays for itself in the collection as it is. The properties
  `descriptions-in-typescript` adds are of that kind:
  - plain data lets a check compile each tree again after a JSON round trip;
  - a portable compiler cuts the describe step's Node dependencies;
  - escaping fixes a real class of bug, since generated code already
    carries text from descriptions.

  Nothing on the route builds a registry, a sandbox or a UI builder.

## When to open it

When the language has settled. The owner decides when that is, from the
measure in proposal.md § "Why": how often the language's own types change,
counted with `git log` over the language module after
`descriptions-in-typescript` lands, and over `description.schema.json`
before.

## Questions for the owner, when it opens

- Do published games owe the collection's bar: a hint for every game,
  techniques checked sound, boards with one answer that need no guessing? Or
  is that bar a badge that a game may lack?
- Moderation of names and help text, licensing of rulesets, and whether
  authors have accounts at all.
- How far the UI builder goes: editing the parameters of existing kinds of
  rule, or writing formulas.
- Whether the collection's own games are published through the registry
  like anyone else's.
