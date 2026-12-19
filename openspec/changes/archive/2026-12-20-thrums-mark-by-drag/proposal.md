## Why

The owner (2026-12-20) marks by pressing a thread, with the right button or
a long press on touch, and dragging to the thread it waits for, and asked
that a plain left drag do the same. Both already made the mark on release,
but nothing showed it during the drag, so the gesture could not be found.

## What Changes

- While a drag from a thread, of either button, is over another thread, the
  mark its release would make is drawn as an arrow in the held color.
- The controls say a drag of either button marks, and that a touch long
  press and then a drag does too.

## Capabilities

### Modified Capabilities

- `thrums`: a drag of either button shows the mark before it is made.
