## Context

The code was read on 2026-12-26; re-check it. Rulesets that replace a rule are
`variations` (Solo's Jigsaw is one). `sample.walls.pentominoes` has one value, `apart`.

## Decisions

- **The rule** replaces "no two of one shape side by side" by "no two of one shape".
- **The deal**: `pentominoes: once` beside `apart`, chosen by the ruleset. The division
  lays each piece by trying shapes, so it refuses one already on the board in place of
  one beside it.
- **Shapes on the keys** need no change. A shape already laid could be shown as used on
  its key (`KeyStatus`): try it in the app.

## The techniques

Everything Like shapes apart has holds, since its rule follows from this one. New:

- **Two groups of one letter are one region**, wherever they are, so a square no way to lie
  over both covers is out of it, and one that every way covers is in it. Easy or Normal is
  to be measured.
- **A region can't take a shape another finished region has.**

Neither may be a step that only restates the rule: the owner has had two such steps
removed (`openspec/changes/archive/2026-12-26-add-pentominoes/design.md`, "The owner's
review"). Read it in the terms of another step instead, as `joined` and `unlike` do.

## Measured before

By a throwaway script (2026-12-25, in the archived design.md): of 15 boards at 10x6 with
letters, all 15 finish, at a median of 11 letters shown for 13 in the first ruleset.

## Risks

- A letter the board shows twice gives much away, and one not shown gives little: the
  letters may need thinning so that no shape is named more than twice.
- The first ruleset's walks must not move: compare them before and after.
