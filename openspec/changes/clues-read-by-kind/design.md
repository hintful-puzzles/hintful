## Decisions

- **Readers that check, not a typed key.** Making `ClueKind` carry its shape
  (`ClueKind<"partition">`) would catch a mistake at compile time. But a kind
  comes from a compiled module as a string of the description's, so the brand
  would be put on by a cast where the module is read. Weigh it in 1.2: if every
  kind enters the engine in one place, the brand is the better answer.
- **A wrong shape throws.** It can only be the engine's own mistake, never a
  player's board, so it propagates.
