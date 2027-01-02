# Features every puzzle shares

The puzzles differ; the app around them is the same. This page covers what
every puzzle gets from it: hints that explain, checking your work, saving and
checkpoints, and playing by touch, mouse or keyboard on any size of screen.

## Finding a puzzle {#finding}

The home screen shows every puzzle as a **Map** or as a **List**; the buttons
beside the search box choose, and your choice is kept. On the map each color is
a kind of puzzle, and the pale cells are what puzzles have in common. Press a
puzzle to see everything it shares with others, then press one of those to see
which puzzles have it, wherever they are. A puzzle you press turns into a
**Play** button, or **Resume** if you have a game of it going: press it again to
start. **Show all** above the map lets go, as does Escape. On a
narrow screen the map opens with the kinds alone: press one to see its puzzles
up close, move sideways to its neighbors, and press *Whole map*, or go back, to
see all the kinds again.

The list is sorted by name. **Sort by** above it can put the newest puzzles
first instead, or the ones you played last, and your choice is kept.

The search box finds a puzzle by its name, by other names it goes by, by its
kind, or by what you do in it. What it finds is shown as a list, the closest match first; empty the box, or
press **Map**, to have the map back.

## The first time you open a puzzle {#first-open}

The first time you open a puzzle, its rules appear in a card over the board.
**Play** closes it, as do Escape and a tap anywhere outside it, and **Full
rules and controls** opens the puzzle's whole page. The card is shown once
for each puzzle and does not come back; the page is always in the Menu, as
*How to play*, and so is the example below, as *Solved example*.

**Examine a solved example** shows another board of the same puzzle, already
solved. Where parts of it are listed, pick one to mark it on the board, and
pick it again to clear the marks. **Play** goes back to your own board, which
is as it was: the example counts for nothing, and your timer waits for you.

## On-screen keyboard {#virtual-keyboard}

Puzzles you solve by typing, such as Sudoku and Calcudoku, show an on-screen keypad
so they can be played by touch. A word puzzle's keypad is laid out like a
keyboard, and its keys show what your guesses have found out about each
letter, marked as the board marks it.

If you have a real keyboard and would rather have the screen space, turn the
keypad off in the
<command-link command="settings:appearance">preferences</command-link>.

## Right-clicking on a touch screen {#right-mouse}

Many puzzles use both mouse buttons. When a puzzle’s help says “right-click”
and you are playing by touch, you have four ways to do it:

* **Tap again.** In many puzzles a click cycles a square through all of its
  states, so tapping again reaches what a right-click would, and then clears it.

* **Long press.** Holding a finger down counts as a right-click. To right-drag,
  keep holding and move.

* **Two-finger tap.** A second finger, anywhere on the screen, turns a touch
  into a right-click. The fingers need not land together: put the first where
  you want to click, then tap and release the second. To right-drag, lift the
  second finger and move the first.

* **The ::mouse-left-button|left-click::/::mouse-right-button|right-click::
  toggle.** The *Right click* button at the end of the bar decides what a
  plain tap means. Press it and it lights up: every tap is now a right-click,
  until you press it again. It switches itself off when you leave the puzzle,
  and a puzzle with nothing on the right button has no such button. You can
  hide it in the
  <command-link command="settings:mouse">preferences</command-link>. While it
  is lit, it also inverts the long press and the two-finger tap to mean
  *left*-click, and it swaps the buttons of a mouse or trackpad the same way.

Tapping again is always available where a puzzle supports it. The others can be
tuned or turned off in the
<command-link command="settings:mouse">preferences</command-link>, along with
the hold time and the audio feedback.

**In puzzles that have no use for a right-click, these gestures are switched
off**: {{no-right-click-games}}. There, holding your finger still simply presses; you can rest a
finger on a peg while you decide where to jump it, and the drag still works when
you move. A mouse's right button does what the left one does.

## A mouse and a finger play the same way {#one-pointer}

Every puzzle uses two buttons and nothing else: a click or a tap is the left
button, and a right-click or a long press is the right. Dragging works with
either. So a puzzle plays the same whether you use a mouse, a trackpad or a
touch screen, and nothing needs the middle button or a key held down while you
click. Where a puzzle has more to do than two buttons can hold, there is a mode
you turn on or a key on the on-screen keypad for it.

## Hints {#hints}

Many puzzles here have a ::hint:: **Hint** button, in the bar along the bottom
of the screen (or down its side, in a window too short for that). It doesn't
simply reveal a move. It shows you the next move *and
explains why that move is forced*, so that what you take away is a technique you
can use again by yourself rather than one square you didn't work out.

Every puzzle is meant to have one. A puzzle still waiting for its hint, or for
another of the features on this page, is marked **Draft** on the home screen.
It plays just the same; hold the pointer over the label to see what's still to
come. When a puzzle has no such thing by its nature, such as mistakes to check
in a sliding-tile puzzle, its own help page says why under *Not in this game*.

Hint works in three beats:

* **Press once to see where to look.** The board marks one thing, the part of
  it the next step reasons from, and the line just above the bar says *Look
  here.* That may be all the nudge you need. Where a step reasons from nothing
  but the square it decides, that square is what's marked.

* **Press again to see why.** The button now says **Explain the hint**. The
  board marks everything the hint is talking about and the explanation appears
  just above the bar, without moving the board or any key. Nothing has been
  played — the move is still yours to make, with the puzzle's own keys still
  in reach, and you're free to make a different one.

* **Press again to play it.** The button now says **Apply the hint**. A third
  press, with nothing done in between, plays that one step in slow motion and
  stops there. Ask again for the next.

A step that carries on from the one before, such as the second half of a slide
or the rest of a run the last step started, skips the first beat: you're
already looking there. Anything you do in between — a move of your own, undo,
redo — puts the hint back to the first beat, so a press always shows before it
plays. Moving the cursor, or anything else that leaves the hint on screen as it
was, keeps the button where it was.

**The words in pills point at the board.** Tap or click one, "this cell" or
"the outlined cells", and the marks those words mean light up for a second,
white on a dark board and black on a light one, while the rest stay as they
are, and a line leads from the words to them. With a mouse, moving the
pointer onto the words does the same. Each pill has a color of its own, and
the marks it means are drawn in it: blues for what the hint decides, greens
for what it reasons from, and warm colors for the line or region it names.

::play:: **Auto-solve for me**, in the Menu, plays hint after hint at about a
second a step, waiting for each move's animation in the puzzles that have one.
::stop:: **Stop auto-solving** stops it, and it stops by itself when the puzzle is solved or when
the hint runs out of things to say.

### What the marks mean {#hint-marks}

A hint marks the board, and the marks mean the same things in every puzzle, so
they're worth learning once.

* **A ring, drawn around the contents of a square, is what the hint is acting
  on** — the square, edge or line that the deduction forces. It is drawn *around*
  what's there rather than over it, so anything you've already written stays
  readable underneath.

* **An outline around a row, region or area is the evidence** — what the hint is
  reasoning *from*, as opposed to what it concludes. Where a puzzle's evidence is
  squares that are empty by nature, this is a soft shade rather than an outline,
  since there's nothing there to read through it.

* **Stripes across a row, column or region are the line the explanation
  names**, when it says "this row" or "the striped region".

Some puzzles need to point at two kinds of evidence at once — a filled square
and an empty one, say — and mark them differently from each other. The
explanation always names what it's pointing at, so you never have to go by
color alone.

### How a hint uses pencil marks {#hint-notes}

In puzzles with pencil marks, you choose how a hint writes them, under
**Hints pencil in** in the puzzle's preferences:

* **Only as needed.** A square with no marks counts as holding
  everything its row, column or region hasn't ruled out yet, which is how many
  players solve before they write anything down. A hint writes a square's marks
  only when its next deduction crosses one out or reasons from it, and tells
  you why those are the ones to write. Much of a sudoku then needs no marks at
  all. In Map, a region with no dots counts as any color its neighbors don't
  show.

* **Every candidate first.** The hint starts by filling in every square's marks,
  as the ::mark-all:: button does, clears the ones the board already rules out,
  and reasons from the marks from then on.

Each puzzle starts on whichever suits it better: puzzles that mostly fall to
squares with one possibility left, such as Sudoku and Seismic, start on the first;
puzzles where nearly every square ends up needing marks, such as Calcudoku and Skyscrapers,
start on the second. The hints teach the same deductions either way.

### When there's no hint to give {#hint-refusals}

Three quite different things stop a hint, and they call for different responses,
so it's worth knowing which one you're looking at.

* **There's a mistake on the board.** A hint won't reason from a position that
  already contradicts the clues, because everything it deduced from there would
  be wrong too. It refuses, and highlights the squares that clash — the same
  highlighting [Checking your work](#checking) uses. Fix those and ask again,
  or apply the hint and it takes them off for you.

* **There's no way to finish from here.** Some boards can go wrong without any
  one square being wrong: entries that contradict each other, a peg cut off, a
  game lost. The hint says so, and applying it goes back to the last position
  the board can still be finished from. *Redo* brings your moves back.

* **Deduction has run out.** Nothing further *follows* from what's on the board.
  The puzzle is still solvable; there just isn't a next step that can be
  explained, which is what an [Unreasonable](#difficulty) puzzle is for. Save
  your position, try something, and come back if it doesn't work out — or apply
  the hint, and it fills in one piece of the answer and reasons on from there.

* **The hint can't see that far.** In the puzzles where a hint plans a route
  home rather than teaching a technique, such as *Sixteen* and *Netslide*, it
  works by searching ahead a limited number of moves. From a badly tangled
  position the way home is longer than it can search, and the honest answer is
  that it didn't find one. This is *not* a claim that no move would help: play a
  few moves of your own and ask again, or apply the hint to go back to the last
  position it finds a way from. *Redo* brings your moves back. On a board it
  can't find a way through from the start, applying it shows the answer.

The hint says which of these has happened, and the Hint button then reads
*Apply the hint* wherever applying it does something. So pressing Hint over and
over finishes any board, wherever you've got to. The one exception is a board
with more than one answer, which a pasted game ID can be: there is no answer to
lead you to.

A hint never guesses on your behalf and then presents the guess as a deduction:
a guess that happens to come off is not a technique, and teaching you one would
be the point. *Guess*, where guessing is the game, is the one place a hint
suggests one — after pointing out everything the rows prove, and saying what it
counted about the guess rather than claiming it is forced.

## Checking your work {#checking}

Where a puzzle has a single provable answer, this app can tell you whether what
you've entered so far contradicts it.

::check-and-save:: **Check & save** — on the bar of commands by the board, and
on <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>S</kbd> — checks the board and
then saves your position if it's sound. If it isn't, it says how many squares are
wrong, in red under the board where hints appear, highlights them, and
**doesn't save**; the position you saved earlier is
left exactly as it was, so a check you fail can never cost you the one you
passed. Return to that saved position at any time with
::back-to-last-save:: **Back to last save**, in the *Menu* beside the move
number.

The check also asks the puzzle's [hint](#hints) whether there is any way on from
here. A position can be past saving without a single square being wrong: a peg
in *Peg Solitaire* that nothing can reach again, a gem in *Inertia* the ball can never get
back to, or entries that contradict each other with none of them provably wrong.
When the hint would ask you to undo, the check says why in the hint's own words,
marks what it is about where it can, and **doesn't save**, so your saved position
is always one you can still finish from. In the puzzles whose hint works by
searching ahead, a position can be further from the finish than the search can
see. The check can't settle that either way, so it saves, and tells you it
couldn't tell.

When nothing is wrong, the check also looks at **your last move**: the one you
were probably unsure of when you reached for the button. In many puzzles it can
tell you whether the board forced that move, and if so it names the
deduction that forces it, such as *a line with all its track*. Where more than
one deduction gets there from the board as it stood, it names them all, as far
as there's room, so the one you used is likely among them. Where no single
deduction gets there, it says that the move takes more than one step to force,
and names the first of them where it can tell which that was: you may have
worked it all out, or guessed. It can also tell you that the
move was correct but that nothing on the board forces it yet: a lucky guess, or a
step you saw further ahead than the board shows. A mark the board had already
settled, such as a cross beside a *Tracks* square that already has both its
rails, is said to be one the board already shows. The check marks
nothing on the board for your move; it only says what it found. Crosses and ruled-out
candidates count as moves. Adding a pencil note to a square's notes doesn't,
since a note decides nothing, but writing the first notes into an empty square
does: it says what the square can't be. Where there is nothing to say of
your move, the check says that the board is solvable. Its words are shown where hints appear and stay until your next move.

In a puzzle that can't check itself the button reads the same and simply saves —
one name for the save in every puzzle.

There is also a quieter ::check-only:: **Check without saving**, low in the
*Help me play* group. It runs the same check and reports it exactly as above but
writes nothing, which is what you want when you already saved a position you
mean to keep: the save slot holds one position per puzzle, so checking-and-saving
would replace it.

Two things worth knowing about what the highlighting claims:

* It marks what is **wrong**, never what is **missing**. An unfinished board is
  not a mistaken one, and squares you haven't filled in yet are never
  highlighted.
* The marks are a snapshot, not a running check. They last until your next move,
  which clears them — so they always describe the board you asked about.

There is one saved position per puzzle. It's separate from the numbered
[checkpoints](#checkpoints) in the history panel, which are a different feature:
those live in your move history and you can hold several at once.

## Difficulty {#difficulty}

Many puzzles offer a range of difficulty levels in the ::puzzle-type:: type
menu. Nearly all of those levels promise the same thing, and one of them
promises something different.

On every level *except* one named **Unreasonable**, the puzzle can be finished
by reasoning alone. You may not spot the next step, and it may be a hard step to
spot, but there is always one there to be found, and you never need to try
something out to see whether it works.

**Unreasonable** withdraws exactly that promise. Such a board may reach a
position where no further step follows from what you can see, and the only way
on is to pick one of the possibilities, play it out, and be ready to take it
back. That's not a flaw in the board; it's what the name is telling you in
advance. It's also the only name that's allowed to mean it — if a level is
called something else, it doesn't require this of you.

Three things make trying-and-taking-back cheap:

* ::undo:: **Undo**, for stepping back a move at a time.
* **[Save your position](#checking)** before you commit to a line, and
  *Back to last save* to get back to it.
* **[Checkpoints](#checkpoints)**, when you want to hold more than one position
  at once, or to mark the spot and keep playing.

The [hint](#hints) knows about all this. On an Unreasonable board it will tell
you when deduction has run out rather than making a choice for you and calling
it a deduction.

## Boards that take a while to find {#slow-deals}

Most boards are dealt at once. A large *Custom type…* size, or a rare
combination of size and difficulty, can take many seconds to find. After
a second the app says *Looking for a board…*, and the board you were on stays
where it is: you can go on playing it, hints and all, until the new one
arrives. When a page opens with no board yet, the commands that act on one
(Hint, Check & save and the rest) are grayed out until it is there.

The search lasts two minutes at most, in every puzzle. If it finds nothing in
that time the app says that no puzzle of the type was found, and you keep the
board you have. Some combinations have no board at all, and some have boards
so rare that two minutes is not always enough, and the app cannot tell which,
so asking again is worth one more try.

**Stop** beside those words ends the search. You keep the board you have,
and the type menu goes back to its type. Nothing is lost by stopping, and
asking for the same type again starts a fresh search.

Once a board of a type has been found the app looks for the next one while
you play, so the wait is mostly the first board's.

## Boards that fit your screen {#board-shape}

Boards that aren't square come taller than they are wide, to suit a phone held
upright. When you start a new game on a screen that's wider than it is tall, such
as a desktop or a tablet on its side, a board that plays the same either way
round is dealt turned, so it fills the space with bigger squares. The
::puzzle-type:: type menu still names the type you chose, and *Custom type…*
shows the board's size as it was dealt.

Turning your device never changes a game you're in the middle of: the next new
game fits the new shape. A few boards are always dealt the way you chose them,
because turned they would be a different puzzle: in Same Game, for one, things
fall downward, and some of Slitherlink's grid types become a different grid on their
side. A puzzle none of whose boards turn says why on its help page, under *Not
in this game*. Square boards, like every Latin square, are the same either way
round.

## Zooming in on the board {#zoom}

Any board can be made larger than the screen, so that the squares of a big one
are easy to hit. It's drawn again at its new size, so it stays sharp, and
everything around it stays where it is.

* **By touch**, pinch with two fingers to zoom, and move both to pan. If you
  start a pinch in the middle of a stroke, the stroke is dropped and the board
  stays as it was.

* **One finger pans too**, once you're zoomed in, wherever a drag would do
  nothing a tap doesn't: from a clue or a blank, or where the puzzle has no use
  for a drag at all. Where a drag plays, such as painting a row of squares or
  drawing a bridge from an island, it plays as it always has, and a tap is
  still a tap everywhere.

* **With a mouse**, hold Ctrl (or ⌘ on a Mac) and turn the wheel to zoom where
  you point. Once zoomed in, turn the wheel on its own or drag with the middle
  button to pan. A drag with the main button pans as one finger does.

* **With a trackpad**, pinch to zoom, and scroll with two fingers to pan.

* **With the keyboard**, press `+` and `-` to zoom, and `0` to fit the whole
  board on the screen again, in puzzles that don't use those keys. You can turn
  these off with the other single-key shortcuts in the preferences.

A zoomed board moves by itself to keep in sight what you move or fill in with
the keyboard or the on-screen keys, and to show you what a new hint points at.
If a hint's marks don't all fit, it shows the first one its words name. One
that is larger than the screen, such as a long row, is shown from its top left.

**Zoom in**, **Zoom out** and **Fit the board** are also in the menu, in every
puzzle. The board keeps its zoom until you start another one, and a copied image
always shows the whole board. To zoom the whole page instead, pinch anywhere
outside the board, or use your browser's own zoom.

## Filling in all the pencil marks {#mark-all}

In puzzles where you write small pencil marks into a square to keep track of
what could go there, the ::mark-all:: button writes them for you: every square
that has no marks yet gets everything that could still go in it. That gives you
a full set to eliminate down from instead of a blank grid to fill in by hand.

**It never undoes your own thinking.** A square you have already narrowed by
hand is left alone — the button only fills in squares that are empty of marks.
And pressing it a second time doesn't start over: in most of these puzzles it
crosses out the candidates that the board has since ruled out, so repeated
presses narrow rather than reset.

It is ::mark-all:: **Fill marks** (or **Update marks** once there are some to
narrow), with the puzzle's own controls beside its number keys. On a keyboard
it is also the <kbd>M</kbd> key, on any board where M is not something you
type: on a Sudoku grid of 22 numbers or a Group of 13 letters it is a value, and
the button is the way to fill.

It's a move like any other, so ::undo:: undoes it.

## Writing notes on the board {#pencil-mode}

Many puzzles let you note what you are still working out — the numbers that could
go in a square, or in Slitherlink the corners and pairs of edges you have worked
something out about. Those notes go in through a **notes mode**, which is the same
in every puzzle that has one:

* **The Marks key** on the on-screen keypad turns the mode on and off. It is the
  only way in that never clashes with the puzzle's own controls, so it is there in
  every puzzle with notes.
* **The <kbd>P</kbd> key** does the same from a real keyboard, unless the puzzle
  itself uses <kbd>P</kbd> to type with.
* **In the number puzzles** you can also right-click a square (or touch and hold
  it) and then type, and <kbd>Enter</kbd> switches the mode while the keyboard
  cursor is showing.

While the mode is on, a small pencil shows on the board, so you can always see
which kind of mark you are about to make. Notes are ordinary moves: ::undo::
undoes them, and they are saved with your position.

## Marking what a placement rules out {#rules-out}

In some puzzles, placing a piece rules out squares at a glance: in Star
Battle, no other star can touch a star. Those puzzles have a preference that
marks them for you as you place, off until you turn it on. Its page in the
help says what it marks.

**One ::undo:: takes back the placement and the marks together**, as one
move, and that holds after you save and reload too. Taking the piece away
later leaves the marks, since they may still be right.

A hint teaches the placement and leaves the marks to the preference: its next
step is worked out from the board with them on it.

## The reference panel {#reference}

Some puzzles are about placing a known set of pieces, where the question you
keep asking is *which ones haven't I placed yet*. Those get a ::reference::
reference panel, its button named for what it holds (Dominosa's is
**Dominoes**): a checklist of the whole set, marking off each piece you've
placed and flagging any you've placed more than once. The word puzzles get a
**Dictionary** there instead, with the words your play has ruled out grayed
and marked with a red cross, a search box, and buttons that narrow the list, such as **Fits** for
the words that still could go. While a hint is shown, the panel marks the
items the hint reasons from.

The panel is help: once you have opened it, the time you finish in says
so, as it does after a hint.

Picking an item in the panel highlights where on the board it could still go.
Closing the panel deliberately **keeps** that highlight, because on a small
screen the natural order is to pick your piece, close the panel to see the board
properly, and then place it. Press <kbd>Esc</kbd>, or pick the same item again,
to clear it.

## Seeing what is joined to what {#hover-connected}

In a puzzle where you are building up one continuous path, the question you keep
asking is *which of these pieces are already joined together* — and once the
board has a dozen fragments on it, the honest answer is that you trace them with
your eye.

Where a puzzle can answer that, **resting the mouse pointer on part of what you
have drawn lights up everything connected to it**. Slitherlink does this: hover any
line and the whole run of lines it belongs to is highlighted, so you can see at a
glance whether the two ends you are about to join are already the same piece —
which, in Slitherlink, is the difference between finishing the loop and closing a
small one by mistake.

Nothing depends on it: it shows you something the board already contains, faster
than tracing. It is a mouse feature, since a touch screen has no notion of
hovering — a finger is either pressing or absent — so on a phone or tablet you
will not see it.

**A saved game opens even when the puzzle has changed since.** Now and then an
update changes how a puzzle's moves work. A game saved before it then opens as
you left it, with your marks and your time, but its earlier moves can't be
undone. *Start over* still works.

## Taking back Start over or a New game {#undo-reach}

::undo:: Undo reaches past the two commands that put your work away. Each
gives you a fresh board, and the move counter counts from it: after *Start
over* or a *New game* you are at move 0.

**Start over puts your moves away, and Undo brings them back.** It returns the
board to how it started, and the timer to zero. Undo straight afterwards and
your moves are back, where you left them, with the time they took; ::redo::
redo starts over again. Starting over on a board you
have played nothing on does nothing. (In Minesweeper the board "as it started" is the
one just after your first square opened, so you needn't remember where you
began.)

**The boards you left are kept behind the new one.** When a new board replaces
the one you were on, whether by *New game*, a choice in the ::puzzle-type::
type menu, a shared game or a loaded one, the old board waits behind the new
one's first position. Undo there, with no move of the new board left to take
back, brings the old one back as you left it: its moves, its
[checkpoints](#checkpoints) and its time. Redo, from the old board's last move,
returns you to the new board.

So Undo walks back through everything you did this session: your moves, your
Start overs and the boards before this one, up to a hundred boards back. Making
a move lets go of what Redo would have returned to, as it always does. The
::history:: history panel offers the step either side of the board in play as
*Previous board* and *Next board*, or *Before starting over* and *Started over*.
Closing or reloading the app lets go of the other boards; your Start overs on
the board in play are kept with it.

## Checkpoints {#checkpoints}

A checkpoint marks a position in your move history so you can come back to it:
a shortcut for a long run of Undo. They earn their keep on an
[Unreasonable](#difficulty) board, where you may have to try a line and take it
back.

You can hold several checkpoints at once. If you want a single position to
return to, and the board checked before it is kept, that is the separate
[saved position](#checking).

To set one, open the ::history:: history panel (beside undo and redo) and
choose *Save checkpoint*, then carry on. If the line doesn’t work out, pick the
checkpoint in the panel to rewind to it.

Back at a checkpoint, ::undo:: undo and ::redo:: redo still walk the history
around it. Your first new move, though, discards everything after that point,
later checkpoints included; if you change your mind before making one, *Last
move* in the panel redoes all the way to the end. A checkpoint you no longer
want goes with its ::checkpoint-remove:: delete button, or with the Delete key
while the arrow keys are on it.

::experimental:: Checkpoints are experimental and may change shape.

## Timing your solve {#timer}

Every puzzle times you, with a ::timer:: clock beside the move count. If you
would rather not see it, turn off *Show timer* in that puzzle’s
<command-link command="settings:puzzle">preferences</command-link>. Each puzzle
remembers its own choice.

The clock starts with your first move, not when the board is dealt, and it
stops while the app is out of sight. Once you have solved the board, the time
is final: undoing afterwards will not restart it. If you lose (in Minesweeper, say),
the clock waits while the board stays lost and carries on if you undo.
Starting over sets the clock back to zero, as it does the board, and the help
the app gave goes with it; undoing the Start over brings both back with your
moves.

When you solve the board, the time appears in the message that congratulates
you. If the app helped on that board, the message says so beside the time. A
hint counts as help, and so does the solver, and so does opening the
[reference panel](#reference), and so does a [check](#checking) that found
something: a mistake, or a position there is no way on from. A check that finds
nothing wrong does not count, so saving a sound board is always free.

## Aiming for few moves {#move-target}

Beneath the board is a count of your moves, with a target to aim at beside it:

* **min** is the fewest moves the board can be finished in. Nobody can beat it.
* **par** is a good score, as in golf, for when the app can’t be sure of the
  fewest. It’s how many moves the [hints](#hint) take to finish the board, so
  you can often beat it.

A board that takes guesswork, as on *Unreasonable*, has no target: the hints
can’t finish it either.

Going over the target costs you nothing. The board plays on, and once you have
solved it the message says how you did. The target is worked out for each board,
and appears a moment after a board you open. Nothing is kept from one board to the next.

If you would rather not see it, turn off *Show move target* in the puzzle’s
<command-link command="settings:puzzle">preferences</command-link>.

## Autosave {#autosave}

Each puzzle keeps your game in progress and resumes it when you come back,
whether you closed the tab, wandered off, or hit a bug. Starting a new game, or
choosing another variation or difficulty in the ::puzzle-type:: type menu,
replaces it, and [undo](#undo-reach) brings the old game back.

On the home screen, a puzzle with a game in progress wears a
::game-in-progress:: triangle on its icon.

To discard every game in progress, open the
<command-link command="settings:data">preferences</command-link> and choose
*Clear data… Delete games in progress.*

## Sharing a game {#sharing}

*::share:: Share* in the *Menu* (or
<command-link command="share:link">here</command-link>) offers:

* **This specific game**: a link to the game you are playing, as it was dealt.
  The link carries the board itself, so it opens the same game after the app
  is updated. Opening a link to a board you are already playing on this device
  picks up where you left off.

* **This game as you have it now**: a link to the same game with your marks on
  it, for going on from here on another device or showing someone where you are.
  It is there once you have made a mark. It opens with nothing to undo and the
  timer at zero; to take your moves, time and [checkpoints](#checkpoints) along
  too, [export a save file](#saved-games).

* **This puzzle type**: a link to the current ::puzzle-type:: type, meaning the
  size, difficulty and any other options. Opening it deals a new random game
  of that type, which makes it the way to pass on a custom type.

* **QR code**: point another device’s camera at it to open the link there. It
  holds the game as you have it now, or as it was dealt where you have made no
  mark yet or there are too many for a camera to read. The words under it say which.

* **Copy as text**: the board as plain characters, for pasting into a forum
  post or a message. Use a fixed-width font (“format as code”). Not every
  puzzle can do this, and some of the renderings take a little imagination.

To open a game someone sent you, open its link, or paste the link into
<command-link command="enter-gameid">*Open a shared game*</command-link> in
the *Menu*, which is the way in from the installed app. Any puzzle’s link works
from any puzzle. A game ID by itself, the part of a link after *id=*, opens a
game of the puzzle you are on. An ID for a board that has several solutions, or
that can only be finished by a guess, does not open.

You can write such a link yourself: add *?type=* and a type, or *?id=* and a game
ID, to a puzzle’s address.

## Saving, loading, exporting and importing {#saved-games}

*::save-game:: Save as…* in the *Menu* keeps the whole game, undo history and
[checkpoints](#checkpoints) included, and *::load-game:: Open saved…* brings it
back.
Saved games stay on your device, in your browser’s storage.

*Export…* in the save dialog writes a file you can keep, move to another
device, or attach to a bug report; *Import…* in the load dialog reads one in,
checkpoints included. A game of another puzzle opens on that puzzle’s page.

To move everything to another device, or keep a copy of it, open the
<command-link command="settings:data">preferences</command-link> and choose
*Backups… Export everything*: one file with your saved games, the last save and
the game in progress of each puzzle, and your preferences and favorites.
*Import* there reads it in, and first shows you what it will replace. Whatever
else you have on that device stays.

To delete every saved game, open the
<command-link command="settings:data">preferences</command-link> and choose
*Clear data… Delete saved games.*

Your games and settings stay in your own browser, on your device. The
<command-link command="about:privacy">privacy note</command-link> sets out what
the app does and does not keep.
