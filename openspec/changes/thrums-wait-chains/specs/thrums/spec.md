## MODIFIED Requirements

### Requirement: Rules: A mark says that one thread waits on another

A player SHALL be able to mark that one thread waits on another, whether or
not it does. Pulling a thread joined to others by marks SHALL pull them all,
as one move, each after the threads it waits on; a thread that order reaches
before its way out is clear SHALL snag. A mark SHALL go when either of its
threads leaves. Check & Save SHALL report as a mistake each mark whose second
thread is not on the first one's way out, and nothing else.

#### Scenario: A mark that is not so

- **WHEN** a thread is marked as waiting on one that is not on its way out
- **THEN** the mark is made, and Check & Save reports it

#### Scenario: A chain of right marks

- **WHEN** A is marked as waiting on B, B on C, each mark right, and the
  player pulls any of the three
- **THEN** C, B and A come out in that order, and one Undo brings all three
  back

#### Scenario: A wrong mark in a chain

- **WHEN** A is marked as waiting on B, but B is not what blocks A, and the
  player pulls the chain
- **THEN** B comes out, A snags, and the board is lost until Undo

#### Scenario: A thread that others wait on leaves

- **WHEN** two threads are marked as waiting on a third, and the third is
  pulled out
- **THEN** both marks are gone, and Undo brings back both with the thread

## ADDED Requirements

### Requirement: Look: A held thread shows its way out

While the player holds a press on a thread, its way out SHALL be drawn as a
ray from its needle, straight on to the edge of the cloth.

#### Scenario: A long press on a thread

- **WHEN** the player holds a finger on a thread
- **THEN** a ray runs from its needle to the edge, until the finger lifts
