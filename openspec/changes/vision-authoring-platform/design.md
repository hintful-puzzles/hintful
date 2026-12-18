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
  2026-12-15).** A surface is a way to write the tree or read it. The one
  the collection has is YAML (`descriptions-in-typescript` design.md
  § "Outcome" says why it is not TypeScript).
- **Anything an author wants kept lives in the tree.** Names, notes and
  definitions are nodes, so they survive a round trip through the UI
  builder. A YAML comment does not survive one.
- **The route takes only what is also useful now (owner, 2026-12-15).**
  A step toward this vision goes into a change on the route only where it
  also pays for itself in the collection as it is. A description is YAML,
  which is already data a device can load without running its author's code
  (`descriptions-in-typescript` design.md § "Outcome").

  Nothing on the route builds a registry, a sandbox or a UI builder.

## When to open it

When the language has settled. The owner decides when that is, from the
measure in proposal.md § "Why": how often the language's own types change,
counted with `git log` over `description.schema.json`.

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
