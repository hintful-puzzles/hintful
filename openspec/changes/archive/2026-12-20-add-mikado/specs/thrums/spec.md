## RENAMED Requirements

- FROM: `### Requirement: Controls: A click pulls a thread, and a drag or two right-clicks mark one`
- TO: `### Requirement: Controls: A click pulls a thread, and a right drag or two right-clicks mark one`

- FROM: `### Requirement: Controls: A drag of either button shows its mark before the release`
- TO: `### Requirement: Controls: A right drag shows its mark before the release`

## MODIFIED Requirements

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
