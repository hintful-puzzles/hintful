# thrums Specification

## Purpose
Thrums, the puzzle of pulling threads out of a cloth, each straight on from
its needle and only when no other thread is on its way out. This spec holds
the rules, the snag and the marks, the description format, what a dealt board
promises, the controls, what the hint says and refuses, and how it looks.

## Requirements

### Requirement: Rules: A thread is pulled out whole, straight from its needle

A Thrums board SHALL be a cloth of squares that holds threads. A thread is a
path of two squares or more, each beside the next, with a needle on its last
square that points one way. Its way out SHALL be the squares from its needle
to the edge of the cloth, the way the needle points. A thread pulled while no
thread is on its way out SHALL leave the cloth whole, and no other thread
SHALL move. The board SHALL be solved when the cloth is empty.

#### Scenario: A thread with a clear way out

- **WHEN** a bent thread whose way out is empty is pulled
- **THEN** every square it was on is empty, and every other thread is where
  it was

#### Scenario: A needle at the edge

- **WHEN** a thread whose needle is at the edge and points off the cloth is
  pulled
- **THEN** it leaves

### Requirement: Rules: Pulling a blocked thread snags it, and Undo takes that back

Pulling a thread while another is on its way out SHALL snag it: no thread
SHALL move, and the board SHALL be lost, with no move left but Undo. Undo
SHALL bring back the board from before the pull.

#### Scenario: A blocked thread is pulled

- **WHEN** a thread is pulled with another on its way out
- **THEN** the board is lost with every thread where it was
- **AND** after Undo the board is in play again

### Requirement: Rules: A mark says that one thread waits on another

A player SHALL be able to mark that one thread waits on another, whether or
not it does. Pulling a thread joined to others by marks SHALL pull them all,
as one move, each after the threads it waits on; one that order reaches with
a thread on its way out SHALL snag, as SHALL a thread of a circle of marks. A
mark SHALL go when either of its threads leaves. Check & Save SHALL report as
a mistake each mark whose second thread is not on the first one's way out,
and nothing else.

#### Scenario: A mark that is not so

- **WHEN** a thread is marked as waiting on one that is not on its way out
- **THEN** the mark is made, and Check & Save reports it

#### Scenario: A chain of right marks

- **WHEN** A is marked as waiting on B, B on C, each mark right, and the
  player pulls any of the three
- **THEN** C, B and A come out in that order, and one Undo brings all three
  back

#### Scenario: A wrong mark in a chain

- **WHEN** A is marked as waiting on B, but another thread is still on A's
  way out once B is gone, and the player pulls the chain
- **THEN** B comes out, A snags, and the board is lost until Undo, which
  brings back B too

#### Scenario: A circle of marks

- **WHEN** A is marked as waiting on B and B on A, and the player pulls A
- **THEN** a thread of the circle snags

#### Scenario: A thread with no marks

- **WHEN** a thread joined to no other by marks is pulled
- **THEN** it comes out alone, and no other thread moves

#### Scenario: A thread that others wait on leaves

- **WHEN** two threads are marked as waiting on a third, and the third is
  pulled out
- **THEN** both marks are gone, and Undo brings back both with the thread

### Requirement: Rules: A pull takes a thread that can come out before one that would snag

Of the threads a pull's marks let go next, it SHALL take one whose way out is
clear before one that would snag, and a thread SHALL snag only where none of
them can come out.

#### Scenario: Marks that name the nearest thread only

- **WHEN** A and B both wait only on C, B is also on A's way out, and the
  player pulls the chain
- **THEN** C, B and A come out in that order, and none snags

### Requirement: Params: Thrums' params are a width and a height

Thrums' params SHALL be a width and a height, encoded as its declared codec
gives them. Size SHALL be what makes a board harder, and there SHALL be no
difficulty setting.

#### Scenario: A square board

- **WHEN** a params string of one number is decoded
- **THEN** the board is that many squares wide and as many tall

### Requirement: Description: A Thrums description gives each square's way, and its needles

A Thrums description SHALL give the squares in reading order: `u`, `d`, `l` or
`r` for a square whose thread goes on that way, the same letter as a capital
for a needle that points that way, and a number for a run of that many empty
squares.

#### Scenario: A thread of two squares

- **WHEN** a description begins `rR`
- **THEN** its first two squares are one thread, with its needle on the second
  square, pointing right

### Requirement: Description: A Thrums description whose cloth cannot be emptied is refused

Thrums SHALL refuse a description in which a square's way leads to no square
of its thread, in which two squares lead to one, in which a thread is a loop
or a single square, in which a thread is on its own way out, or in which
threads wait on each other in a circle.

#### Scenario: Two needles that face each other

- **WHEN** a description holds two threads in one row whose needles point at
  each other
- **THEN** it is refused, since neither thread could ever leave

### Requirement: Generation: Every dealt Thrums board can be emptied in any clear order

On a dealt board no thread SHALL be on its own way out, and no threads SHALL
wait on each other in a circle. So some thread SHALL always be clear until
the cloth is empty, whichever clear threads have been pulled.

#### Scenario: Clear threads pulled in a random order

- **WHEN** a dealt board's clear threads are pulled one at a time, each chosen
  at random
- **THEN** no pull snags, and the cloth is emptied

### Requirement: Solver: Solve pulls only clear threads

Solve SHALL empty the cloth by pulling one clear thread after another. It
SHALL need no search, since a pull only empties squares.

#### Scenario: Solve part way through

- **WHEN** Solve is asked for after some threads have been pulled
- **THEN** the threads that are left are pulled, each while it is clear

### Requirement: Controls: A click pulls a thread, and a right drag or two right-clicks mark one

A left press and release on one thread, or Enter at the cursor, SHALL pull it,
on the release. A right drag from one thread to another SHALL
make the mark that the first waits on the second, or take it off where it is
there. So SHALL a right-click, a touch long press or Space on the first and
then on the second, between which the player can pan a zoomed board. The
same on the first thread again, or Escape, SHALL call the mark off. A left
drag SHALL do neither, and moves a zoomed board.

#### Scenario: The two threads are not on the screen together

- **WHEN** a thread is right-clicked, the zoomed board is panned, and another
  thread is right-clicked
- **THEN** the first is marked as waiting on the second

#### Scenario: A drag that comes back

- **WHEN** a left drag leaves the thread it began on, comes back to it and is
  let go
- **THEN** no thread is pulled and no mark is made

#### Scenario: A drag let go on empty cloth

- **WHEN** a left drag begins on a thread and ends on an empty square
- **THEN** no thread is pulled and no mark is made

#### Scenario: A left drag from one thread onto another

- **WHEN** a left drag begins on a thread and is let go on another
- **THEN** no thread is pulled and no mark is made

### Requirement: Controls: A right drag shows its mark before the release

A drag of the right mouse button, or a touch long press and then the drag,
from one thread onto another SHALL make the mark that the first waits on the
second. While the drag is over the other thread, the mark its release would
make SHALL be drawn as an arrow in the held color, and none where it is over
no other thread.

#### Scenario: A long press dragged onto a thread

- **WHEN** a finger is held still on a thread past the hold time, and moved
  onto another thread
- **THEN** an arrow from the first onto the second is drawn, and lifting the
  finger there makes that mark

### Requirement: Hint: The hint follows what a thread waits on to one that is clear

Each hint step SHALL say, with nothing a player could not see or mark, that
a thread is on another's way out, which makes that mark, or that a thread's
way out is clear, which pulls it with its chain. Where the player has marks,
the hint SHALL go on from a thread one says is waited on, marking what it
waits for until it reaches a clear thread; before pulling, it SHALL mark
what each thread of the chain still waits for. With no marks, it SHALL pull
a clear thread.

#### Scenario: A marked thread is itself blocked

- **WHEN** the one mark says that thread A waits on thread B, and the nearest
  thread on B's way out is C
- **THEN** the hint says that C is on B's way out, and marks B as waiting on C

#### Scenario: A marked thread is clear

- **WHEN** the one mark says that thread A waits on thread B, B's way out is
  empty, and B is all of A's way out
- **THEN** the hint says so, and pulls B and A

#### Scenario: A chain that would snag

- **WHEN** A is marked as waiting on C, which is clear, but B is also on A's
  way out
- **THEN** the hint first marks A as waiting on B, and what B waits for, and
  only then pulls the chain

### Requirement: Hint: The hint refuses a snagged board and a false mark

On a snagged board the hint SHALL ask the player to undo. Where Check & Save
would report a mark, the hint SHALL refuse and show that mark as it does.

#### Scenario: A false mark

- **WHEN** a hint is asked for with a mark whose second thread is not on the
  first one's way out
- **THEN** the hint refuses, and the mark is shown as a mistake

### Requirement: Status bar: Thrums counts the threads left and the snags

The status bar SHALL give the number of threads left and, after the first
snag, how many there have been. Undo and Redo SHALL NOT change the count of
snags, and a save SHALL keep it.

#### Scenario: A snag is undone and redone

- **WHEN** a blocked thread is pulled, and that is undone and then redone
- **THEN** the status bar counts one snag

### Requirement: Look: A chain leaves one thread at a time

A pull that takes several threads SHALL show them leaving one after another,
in the order they come out, and Undo SHALL bring them back in the reverse
order.

#### Scenario: A chain of three is pulled

- **WHEN** a chain of three threads is pulled
- **THEN** each is seen leaving after the one before it has gone

### Requirement: Look: Threads are stitched on cloth, and every mark joins its two threads

A thread SHALL be drawn as a run of stitches on plain cloth, with a needle at
its head, and the game SHALL take no other game's art, boards or name. Each
thread marked as waiting SHALL have a knot by its needle, and each mark SHALL
be drawn at all times as the collection's path arrow, from the knot onto the
thread it waits for. A thread picked for a mark, or dragged from, SHALL be
drawn as held.

#### Scenario: Many marks on a large board

- **WHEN** a board holds many marks and no thread is at the cursor
- **THEN** each mark is an arrow from its knot onto the thread it waits for

### Requirement: Look: A held mouse button shows a thread's way out

While the player holds the left mouse button on a thread, and has not dragged
from it, its way out SHALL be drawn as a line from its needle, straight on to
the edge of the cloth.

#### Scenario: A press held on a thread

- **WHEN** the player holds the left mouse button down on a thread
- **THEN** a line runs from its needle to the edge, until the button lifts
