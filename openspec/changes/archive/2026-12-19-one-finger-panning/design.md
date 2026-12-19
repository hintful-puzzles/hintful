## Context

Measured 2026-12-19 over every registered game's opening board at its
default size (a scratch census through `engine/testing/input-probe.ts`):

- **A press the game declines never starts a drag it claims**: 0 such drags
  in any game. But in Thrums, Solo, Light Up and Bridges every press inside
  the grid is claimed; only the border is declined, which a zoomed view rarely
  shows. Declined presses alone would leave those games with no one-finger pan.
- **Whether a drag is claimed is no answer either.** About 17 games never
  claim a drag (Solo, Net, Flip, Samegame...); most paint games claim one at
  once; and Thrums, Loopy, Dominosa, Palisade, Galaxies, Filling and Rome
  first claim one up to two tiles out. In Loopy that late claim is a line; in
  Thrums it is a mark that one thread waits for another, made by a drag from
  the one onto the other.

So the question is not "did the game answer" but "would the drag do anything
a tap would not".

## Decisions

### The game is asked, on a copy, whether the drag means anything

`InputSession.dragAddsNothing(from, to, button)` replays the open press on a
scratch session: the board and a copy of the `Ui` as the press found them, a
fresh draw state at the tile size in play, and a host that executes moves on
a local state and paints nothing. It plays the tap (press and release at
`from`), then, for each release point every half tile along the line from
`from` to `to`, the press, the drag to it and the release. The drag means
nothing when every outcome leaves the state and what the frame draws as a tap
does: at `from`, at the release point (a game whose tap follows the finger),
or none (one that cancels a tap slid off it). The live board, its history,
its hint plan and the frame are never touched.

Two `Ui`s that differ are compared by what a frame of each draws, through a
drawing that keeps every call it is asked to paint (`engine/render/call-log.ts`):
the fill engine's `Ui` keeps where the pointer was last, which no frame
reads, and compared field by field it made every Light Up, Mines and Range
drag "mean something" (Light Up 0% → 100% of its presses pan; its left drag
puts one bulb where it began, as a tap does, and only the right drag
sweeps). A state that differs is never asked what it draws. Measured in
Chrome on a zoomed Thrums board: about 1 ms an answer, worker round trip
included.

Every game is covered by having a `Game`, with nothing written for it.

### The line runs to the edge of the view

`to` is where the pointer's line from the press leaves what shows of the
board (`board-view.ts`): a drag past the view cannot be one the player means.
A shorter horizon would pan more (a tile and a half: Dominosa 19% → 37% of
its presses, Thrums 3% → 30%) but would pan a drag the game reads, such as a
Thrums mark onto a thread two squares off. The owner's word (2026-12-19) is
that in Thrums only a drag that does not go between two threads pans, so the
view's edge it is: one finger pans only where it is clear.

### When the view asks

On a zoomed board only, once per press, when the pointer is past the drag
threshold (the long press's, 8 px). Events that arrive while the answer is
on its way are held, then given to the game or dropped. A pan cancels the
press (`cancelPress`, as a pinch does) and follows the pointer from where it
is, so the board does not jump by the threshold. A press the game declined
pans at once, with nothing to ask.

### Every pointer

A mouse or a pen's left drag pans by the same rule: a puzzle reads the same
gestures from every pointer.

## Risks / Trade-offs

- A tap that slides past the threshold on a zoomed board now pans where the
  drag means nothing, as touch scrolling does everywhere. On a fitted board
  nothing changes.
- The answer costs a round trip and up to a few hundred `interpretMove`
  calls, once per drag; the events of that wait are held, not lost.
