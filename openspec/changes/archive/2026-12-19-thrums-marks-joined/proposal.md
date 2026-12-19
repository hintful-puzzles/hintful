## Why

Trying `thrums-wait-chains` (2026-12-19), the owner could not find how to
mark two threads on touch: the long press, which had been the right-click
that picks, only showed the way out. And a mark showed only as a knot, its
line drawn while a thread was at the cursor, so a dependency could not be
seen. The owner asked for the long press back as the right-click, and for a
full connecting line between the threads, like other games' links.

## What Changes

- A touch long press is the right-click again in Thrums: it picks a thread,
  and a second on another marks it. `input.longPressHolds` is taken out.
- The way out is drawn while the left mouse button is held on a thread.
- Every mark is drawn at all times as the collection's path arrow, from the
  waiting thread's knot onto the thread it waits for.

## Capabilities

### Modified Capabilities

- `thrums`: the long press, the held ray, and how marks are drawn.
- `engine-input`: no game holds a long press.
- `help-pages`: no touch line for a game that holds one.
