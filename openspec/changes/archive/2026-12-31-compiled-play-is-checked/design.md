## Which keys a mode takes

The statement must be one the engine or the compiler runs, not a list a check
reads (`docs/doctrine.md` § "One source of truth"). The compiler refusing by it
is that use. It can still be wrong by allowing a key the mode ignores, so the
evidence for each allowed key is that something of the mode's reads it. Decide
how that is held: a test that runs a fixture with and without the key is what
the review did.

`trace`, `shaping` and `pieces` draw through the grid's renderer, so they take
the grid's keys. `status` and `toPlace` work in every mode.

## Tying the emitted play to the engine's type

The engine imports nothing of `src/describe/`. Two ways, to choose between
after trying the first:

- The generated module says `satisfies FillPlay` on its `play`, which makes an
  unknown key an error where the object is written. It needs no second type and
  is likely the whole fix.
- One source for the part passed through unchanged. The review counted 65 of
  `FillPlay`'s 69 keys in the schema, 58 with the same first-level fields.

`satisfies` leaves the hand-written copy, and catches it only where a game or a
fixture emits the key. Every capability has a fixture, so that is enough unless
the trial shows otherwise.
