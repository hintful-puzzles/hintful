# Design

## Where the number comes from

In order, and the first that a board has:

1. A shortest line, where the planner proves one: `min`.
2. The line the planner gives Solve, where the hint follows it
   (`Planner.finds`): `par`. It costs milliseconds, where the hint asked after
   every move took 12 seconds on a 15x20 Same Game. Measured 2026-12-30 on
   three boards of every menu entry, the two were as long in all but Sokoban,
   whose hint asked again sometimes finds shorter.
3. The hint played to the end: `par`. Under a second on nearly every other
   board of a menu, 5 seconds on the largest Untangle. Inertia's is here: its
   Solve plans a round trip, and its hint goes to the nearest gem.

A par by 2 or 3 is no more than the board's shuffle, where the params state one.

The first version pushed had a beam search and a cap of its own for each game
whose hint is far from shortest (Fifteen's par was 57 where its hint takes
about 120). The owner asked for them to go (2026-12-30): one rule for every
game is worth more than a tight par in five.

## Decisions

- **Every game has one**, as the owner asked on finding none in Lamps. The
  exception is a board the hint cannot finish, an Unreasonable one, which the
  owner agreed to: a count that padded out the missing part would be made up.
- **The midend counts the moves of a game that does not.** A hint's step is a
  move, so the count and the par are of the same things.
- **No description states any of it**: a game could not want it different.
- **A shuffled board's own shuffle is a line too**, so no target is over it.
  This replaces `(target N)`.
- **One number, never a padded one.** `min` cannot be beaten and `par` can, and
  the word says which.
- **It is worked out after the deal, never stored.** The worker that deals
  ahead does it, so a New game waits for nothing. A loaded board's is worked
  out once the board is on screen.
- **The ID does not state it.** An ID that lied about it would be believed.
- **Sokoban counts pushes.** A tap walks any distance and a key one square, so a
  count of walks measures the input used, and a target on it would be unfair.
