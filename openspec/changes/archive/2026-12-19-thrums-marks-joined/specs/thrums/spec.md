## MODIFIED Requirements

### Requirement: Controls: A click pulls a thread, and a drag or two right-clicks mark one

A left press and release on one thread, or Enter at the cursor, SHALL pull it,
on the release. A left drag from one thread to another SHALL make the mark
that the first waits on the second, or take it off where it is there. So
SHALL a right-click, a touch long press or Space on the first and then on the
second, between which the player can pan a zoomed board. The same on the
first thread again, or Escape, SHALL call the mark off. A drag let go on no
other thread SHALL do nothing, and never pull.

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

## REMOVED Requirements

### Requirement: Look: A held thread shows its way out

**Reason**: A long press is the right-click again, so only a mouse holds.
**Migration**: See "Look: A held mouse button shows a thread's way out".

### Requirement: Controls: A long press picks nothing

**Reason**: The owner wants the long press as the right-click, which picks.
**Migration**: A long press picks a thread, as a right-click does.

### Requirement: Look: Threads are stitched on cloth, and only one thread's marks are drawn as lines

**Reason**: A mark seen only near the cursor does not show the dependency.
**Migration**: See "Look: Threads are stitched on cloth, and every mark joins its two threads".

## ADDED Requirements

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
