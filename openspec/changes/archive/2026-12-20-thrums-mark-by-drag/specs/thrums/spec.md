## ADDED Requirements

### Requirement: Controls: A drag of either button shows its mark before the release

A drag from one thread onto another SHALL make the mark that the first waits
on the second with either mouse button, a finger, or a touch long press and
then the drag. While the drag is over the other thread, the mark its release
would make SHALL be drawn as an arrow in the held color, and none where it
is over no other thread.

#### Scenario: A long press dragged onto a thread

- **WHEN** a finger is held still on a thread past the hold time, and moved
  onto another thread
- **THEN** an arrow from the first onto the second is drawn, and lifting the
  finger there makes that mark
