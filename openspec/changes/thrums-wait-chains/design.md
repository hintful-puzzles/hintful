## Open questions for the owner

Asked 2026-12-19, with a recommended answer each; the work starts once they
are settled.

1. **Which threads a pull takes out.** The owner's words: "when I pull one in
   a dependency chain, in which any thread is valid, it pulls all of them".
   Recommended: every thread joined to the pulled one by marks, in either
   direction, so any thread of the chain starts it. Where marks branch (one
   thread waits for two, or two wait for one), the whole joined group, in an
   order every mark agrees with. The alternative is the pulled thread and
   what it waits for, recursively, leaving the threads that wait for it.
2. **A circle of marks** (A waits for B, B for A) has no order. Recommended:
   pulling into one snags the first thread of the circle, as a wrong mark
   does, since no real order exists.
3. **The hold's ray and the long press.** On touch, a hold past 350 ms is
   already the right button, which picks a thread for a mark. Recommended:
   the ray shows from the moment the hold is recognized until the finger
   lifts, and the pick still happens on the hold, so both come from one
   gesture. With a mouse, the ray shows while the left button is held on a
   thread (the left click pulls on its release, so a held press has nothing
   else to show).

## Decisions

- One pull is one move and one step of Undo, however many threads it takes
  out: the player made one gesture.
