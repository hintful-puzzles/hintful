## Context

Nothing is prototyped. What is said of the code was read or inferred on 2026-12-25:
re-check it.

## What it can share

- **Tracks' `play.squares`**: a square marked as holding a line or none, beside lines
  on the edges, with its pointer and its drag. `none` is a mark there; here it is half
  the answer, and no two may touch.
- **Pearl's loop**: lines drawn by a drag through squares, one loop, and the dealer of
  a loop grown at random (`deal.sample.loop`).

## What the engine lacks

- A loop that leaves lone squares: every square off it is a clue or is shaded, with no
  two shaded side by side.
- A clue of a number and an arrow, counting the squares off the line that way, and a
  painter for it.
- Techniques that go from squares to edges and back: a square with one way out, or none,
  is shaded; the squares beside a shaded one are on the loop; a count that is met or
  needs every open square; two ends that would close a loop too soon.

## Questions for the prototype

- **Does it deal?** No generator was found. Two ways to try: grow a loop with lone gaps
  and then place clues on gaps, or shade first and look for one loop through the rest.
- **How few clues can a board have** and still be finished by techniques a person can
  follow? Clues along every line leave nothing to work out.
- **Is a shaded square a state of its own or the mark for "no line"?** The answer should
  need only one of the two said.

## Risks

- The deal. It is the reason the prototype comes first.
- Two kinds of mark on a phone: shading and drawing must not be taken for each other.
