## Decisions

- **Readers that check, not a typed key.** Making `ClueKind` carry its shape
  (`ClueKind<"partition">`) would catch a mistake at compile time. But a kind
  comes from a compiled module as a string of the description's, so the brand
  would be put on by a cast where the module is read. Weigh it in 1.2: if every
  kind enters the engine in one place, the brand is the better answer.
- **A wrong shape throws.** It can only be the engine's own mistake, never a
  player's board, so it propagates.
- **The brand was weighed and refused** (2026-12-31). Kinds enter from many
  keys of `play`, `deal` and `id`, and not in one place, so each would be
  branded by a cast of its own.
- **A reader found a claim that was wrong.** The live errors asked `listOf` for
  where any broken clue sits, which Pattern's runs, a kind of lists, answered
  only because both shapes have an `at`. `placesIn` takes either, and a case of
  Pattern's draws a broken line, which no standing test did.
