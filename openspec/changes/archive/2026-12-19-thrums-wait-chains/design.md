## The owner's answers (2026-12-19)

1. **A pull takes out the whole joined group**: every thread joined to the
   pulled one by marks, in either direction, so any thread of the chain
   starts it. Where marks branch, the whole group, in an order every mark
   agrees with.
2. **A circle of marks snags**, as a wrong mark does: the first thread of the
   circle the order reaches snags.
3. **A hold shows the ray, and picks nothing.** The owner asked whether a
   mark could be made by an immediate drag, with no hold, as a pan is; it
   already is (a drag from one thread onto another marks at once, checked in
   Chrome on a zoomed board). So a long press on touch draws the held
   thread's way out instead of picking it. Picking two threads apart stays
   on the right button: a mouse's right-click, the Right click toggle on
   touch, and Space from the keyboard. The help's "pick the first one, move
   the board, and then pick the second" names those.

## Decisions

- One pull is one move and one step of Undo, however many threads it takes
  out: the player made one gesture.
- The ray is the long press's on touch, and the held left button's with a
  mouse (a left click pulls on its release, so a held press shows nothing
  else).
- A pull is the press's `line` of compiled moves, which the engine already
  played as one step of Undo (Solve's), so a save writes it as it writes a
  Solve, and a thread with no marks still saves a single pull. The input
  builds the line (`wait-input.ts`); the order is `chainOf` (`waits.ts`): the
  pressed thread first where marks let it go, else the lowest numbered.
- A circle snags with the press's `otherwise` move, so Thrums' `catch` lost its
  "not clear" guard: a press still makes it only where the pull is illegal,
  and a circle's thread snags whether or not it is clear, as the owner asked.
  The compiler refuses `play.waits` without an `otherwise`.
- The hint's `follows` planner completes a chain before pulling it: a hint
  that said "pull it" of a clear thread whose click then took a chain that
  snagged would be false. Each step is planned afresh from the marks before
  it, so a plan asked again part way is the rest of the same plan; its pull
  step is the line itself, so the step's gesture and the click agree. Thrums
  says such a step with its own words (`chainOut`, fact `joined`).
- A chain is drawn leaving one thread at a time, three threads' time at most,
  since all at once shows threads passing through each other. Solve's line
  plays the same way.
- The long press is a new engine flag, `input.longPressHolds`: the view sends
  the held press as the left button, whatever the toggle, and its lift as
  `cancelPress`. The game cannot tell a long press from the toggle's right
  tap by the codes alone, so the view had to.
