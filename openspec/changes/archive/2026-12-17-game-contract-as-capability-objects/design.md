## Context

This change belongs to the route `clean-after-the-restructuring`. Two
other changes of the route touch the same surface:

- `fill-modes-as-records` reshapes how `fillGame` builds a `Game` from its
  modes. This change reshapes the `Game` it builds.
- `engine-state-has-an-owner` splits the midend's hint and input state into
  sessions. Those sessions read the grouped hooks this change makes.

The order is this change first. Both of the others then write against the
grouped contract and do not migrate twice.

## Goals / Non-Goals

**Goals:**

- Every either/or rule `assertRegistrable` throws for is a type.
- `contract` is the engine's bottom layer for types as well as for runtime
  imports.
- No vestige of a per-game move dialect is left.

**Non-Goals:**

- Changing what any hook computes. This change moves and renames members;
  it does not change their behavior.
- Narrowing `Game`'s state and move type parameters to the fill and
  position families. The midend stays generic over them. Only the hint
  layer's internal `M`, which a single move type reaches, is dropped.

## Decisions

**Group by what the midend asks, not by which builder supplies it.** A
capability object is a question the midend asks of a game: how a board is
held to the solver (`deal`), how a wrong move is shown and taken off
(`mistakes`), how a hint step is played (`hint.play`), how one element of
the answer is given (`search`). A builder fills whichever arm it has. The
test of a grouping: `docs/mechanics.md` can name the object without naming
a builder.

**A union arm, not an optional field, for each either/or.** For example:

```ts
type Deal = { readonly tiers: Difficulty } | { readonly finishesByDeduction: (s) => boolean };
```

With unions, the compiler refuses a builder that writes both arms or
neither. The registration throw and its scenario go, and the `engine-hints`
and `engine-params` requirements say the type holds the rule.
`assertRegistrable` keeps only what depends on values: a key in a gesture
that the keypad does not offer, for instance.

**Single-builder hooks.** Each goes into the object it belongs to, and is
kept only where the midend or the app reads it:

- `supersededDesc` and `timerHolds` describe a probe game's deal, so they
  go under `deal`.
- `revealOne` is `search`.
- `keyStatus` and `notesWithoutMode` are input; they join an `input` object
  with `requestKeys`, `keysActAt` and `ignoresSecondaryButton`.
- `hasNoSolution` is the `noSolution` arm of `mistakes`.

`ts-engine`'s consumer check keeps holding every member, and it reads
members of the objects too.

**Delete the adapter, not generalize it.** The candidate hint's only
production move type is `FillMove`. `candidate-walk.ts` passes a `dialect`
built from the fill builder. Both become direct `FillMove` code. The
test-only `DialectMove` in `candidate-hint.test.ts` goes with the adapter.
If a later family needs candidate notes with another move shape, it
converts at its boundary.

**Pulling types down.** A type that `contract` names moves into `contract`,
and the module that defined it imports it from there. The hint-words and
rules dependencies are traced to the one type each actually needs.
`module-layering.ts` gains a rule, with its planted pass and refuse trees
as every rule there has: "`contract` imports nothing from another engine
directory, not even a type". The existing runtime-only rule stays for the
other directories. madge is not added as a second tool, because
`module-layering.ts` already resolves the graph.

## Risks / Trade-offs

- **A large mechanical diff across the midend.** Do it in commits by
  object (`deal`, `mistakes`, `hint.play`, `search`, `input`), each green,
  and verify by the shape of the diff (AGENTS.md "Method").
- **A grouped hook could change its call order.** The midend's call sites
  are moved, not reordered. The `test:hint-sweeps` run is the check that
  hint playback is unchanged.
