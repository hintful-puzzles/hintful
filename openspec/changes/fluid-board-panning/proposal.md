## Why

The owner, 2026-12-19, playing Thrums 12x16 zoomed in on a phone: "panning
is a bit of a mess", and asked for it to be made more fluid. Their screenshot
showed a zoomed board with threads and needles cut off at the view's edges
(a needle's tip alone at the top, a thread and needle half out at the left).
What exactly feels wrong while panning has not yet been measured.

Zoom and pan live in `src/puzzle/components/view.ts` and
`view-interactive.ts`, and are shared by every game, so whatever is found is
fixed there, for all of them.

## What Changes

To be written once the investigation below says what is wrong. Candidates to
check, none confirmed: how a drag is told apart from a tap or a mark's
drag, latency or jank while the board repaints during a pan, no momentum
after a fling, how the pan is clamped at the board's edges, and whether a
pan or a pinch lands on a pixel grid that cuts pieces at the view's edge.

## Capabilities

### New Capabilities

(none expected)

### Modified Capabilities

Whichever spec owns zoom and pan, found during the investigation; its deltas
are added then, and `skip_specs` in `.openspec.yaml` removed.

## Impact

Every game with a zoomable board. How a control behaves is player-visible:
a change to which gesture pans or marks is asked of the owner first.
