## Why

The owner's board (2026-12-20) snagged with every mark right: a thread was
marked as waiting only for the nearest thread in its way, and the pull took
it out as soon as that one had gone, before another thread its marks had
also freed, which was further along its way out. Marks need not name every
thread in a way, so an order that only follows them can snag a right plan.

## What Changes

- Of the threads its marks let go next, a pull takes one that can come out
  before one that would snag, and snags only where none of them can.
- The hint plans a pull in the same order, so it asks for no mark the pull
  does not need.

## Capabilities

### Modified Capabilities

- `thrums`: a pull takes a thread that can come out first.
