## Why

The owner's ask (2026-12-19), while one-finger panning was being built:

> A direct drag from one thread to another marks it as an immediate
> dependency, and then when I pull one in a dependency chain, in which any
> thread is valid, it pulls all of them in the right order, but a wrong pull
> of an invalid dependency would be a loss. And the check function would check
> it.

> A long hold on a thread should show a ray coming out of it to the direction
> it would go if pulled.

Today a Thrums mark is only a note: it "does not change what can be pulled",
and a pull takes out one thread. On a large board the player who has worked
out an order still has to pull every thread of it by hand, one at a time.
Making the marks act turns the reasoning into the move: mark the order, pull
once. A thread's way out is the rule the whole puzzle turns on, and today the
player traces it by eye across the cloth; a ray drawn on a hold shows it.

## What Changes

- A drag from one thread onto another keeps making a mark that the first
  waits for the second (unchanged), as do a long press or right-click on
  each in turn.
- **Pulling a thread that has marks pulls its chain**: every thread joined to
  it by marks comes out, each after the threads it waits for, as one move
  (one step of Undo). A thread with no marks comes out alone, as now.
- **A wrong mark loses**: where the chain's order puts a thread before one
  still on its way out, that thread snags, the board is lost as a snag loses
  it now, and Undo takes back the whole pull.
- **Check & save** keeps pointing out a mark whose second thread is not on the
  first one's way out, so a wrong mark can be found before it is pulled.
- **A long hold on a thread draws its way out**: a ray from the needle,
  straight on to the edge of the cloth, while the finger (or the button) is
  held. On touch the long press shows the ray and no longer picks a thread:
  a mark is made by dragging from one thread onto the other, at once, and
  two far apart are picked with the Right click toggle.
- The help's controls and the hint's words follow: the hint already walks
  the player's marks.

## Capabilities

### New Capabilities

### Modified Capabilities

- `thrums` (or the game's own spec, if one exists; otherwise the
  description's help is the record): what a pull does with marks.
- `engine-input`, if the hold's ray needs the engine: a pressed target drawn
  differently while held is likely already a description feature (marks are
  drawn as arrows "while it is pressed or picked").

## Impact

- `src/games/thrums/thrums.description.yaml`: the pull move over a chain,
  and the drawing of a held thread's way out. Possibly the description
  language, if a move over a set of paths in an order is not yet expressible
  (`moves` sets cells of one thread today).
- Saves: a pull that takes out several threads is a new move; an old save
  replays as before, since a thread with no marks still comes out alone.
- The hint, the soundness checks and the deal are unaffected in what they
  ask, but a chain pull must be legal to the planner's `follows: pull`.
