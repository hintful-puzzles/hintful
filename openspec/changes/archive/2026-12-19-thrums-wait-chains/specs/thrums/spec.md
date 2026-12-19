## MODIFIED Requirements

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

### Requirement: Controls: A click pulls a thread, and a drag or two right-clicks mark one

A left press and release on one thread, or Enter at the cursor, SHALL pull it,
on the release. A left drag from one thread to another SHALL make the mark
that the first waits on the second, or take it off where it is there. So
SHALL a right-click or Space on the first and then on the second, between
which the player can pan a zoomed board. The same on the first thread again,
or Escape, SHALL call the mark off. A drag let go on no other thread SHALL do
nothing, and never pull.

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

## ADDED Requirements

### Requirement: Controls: A long press picks nothing

A touch long press on a thread SHALL pull, pick and mark nothing: it is the
left press held, and its lift makes no move. A tap with the Right click
toggle on SHALL do what a right-click does.

#### Scenario: A long press lifted

- **WHEN** a finger is held still on a thread past the hold time, and lifted
- **THEN** no thread is pulled, picked or marked

### Requirement: Look: A held thread shows its way out

While the player holds a press on a thread, with a mouse button or a finger,
and has not dragged from it, its way out SHALL be drawn as a line from its
needle, straight on to the edge of the cloth.

#### Scenario: A long press on a thread

- **WHEN** the player holds a finger on a thread
- **THEN** a line runs from its needle to the edge, until the finger lifts

### Requirement: Look: A chain leaves one thread at a time

A pull that takes several threads SHALL show them leaving one after another,
in the order they come out, and Undo SHALL bring them back in the reverse
order.

#### Scenario: A chain of three is pulled

- **WHEN** a chain of three threads is pulled
- **THEN** each is seen leaving after the one before it has gone
