# game-acceptance Specification

## Purpose
How work on a game is accepted: by exercising what it does, with touch accepted on
a device, and with a record of what each pass covered.

## Requirements

### Requirement: Game work is accepted by exercising it, not by a green suite

Acceptance of work on a game SHALL require that its actual behavior be
exercised: rendering, animation and input, not merely internal state
transitions. This covers a new game, a rendering or input change, an
animation, and a hint. A passing automated suite alone SHALL NOT be treated as
done: one asserting only state transitions passes on a game that draws
nothing. A shortfall found this way SHALL NOT be dismissed as "cosmetic" or
"out of scope", nor deferred without explicit owner agreement.

#### Scenario: A green suite is not sufficient

- **WHEN** a game's automated tests pass but its rendering, animation and
  input have not been exercised
- **THEN** the work is not accepted, and the change is not archived

### Requirement: Touch acceptance happens on a device, and a synthesized pointer is not one

Work whose correctness is *how it feels under a finger* SHALL be accepted on a
real touch device against a deployed build. The in-process tiers and a
synthetic-pointer browser pass SHALL NOT be offered as that acceptance: a
browser driving `PointerEvent`s with `pointerType: "touch"` exercises the
frontend's own decision logic faithfully and says nothing about a hand.

#### Scenario: A touch fix is accepted

- **WHEN** a change repairs or alters behavior under touch
- **THEN** its acceptance is performed on a real device against a deployed
  build, or is explicitly carried forward by a named change

### Requirement: Device acceptance carried forward is carried explicitly

A change archived on the code's evidence, with its device acceptance carried
forward, SHALL record the deferral in the change and SHALL name the change
that will discharge it. A browser pass SHALL NOT be written up in a way that
reads as a device pass.

#### Scenario: A browser pass is not written up as a device pass

- **WHEN** a change reports a Chrome pass using synthesized touch pointers
- **THEN** it states what that evidence covers, the frontend's decision, and
  what it does not: hit targets, gesture timings suited to a hand, and how the
  result feels

### Requirement: A device pass records a verdict per item, not an overall impression

A device pass SHALL enumerate what it checked and give each item a verdict, in
the shape of a sweep rather than a summary, so that it leaves a record of what
it covered. A finding SHALL distinguish **"the input was not delivered"** from
**"the input was delivered and the result feels wrong"**: they have different
causes and different fixes.

#### Scenario: A device pass is recorded

- **WHEN** a device pass completes
- **THEN** its report names each game, gesture and platform capability
  checked, with a verdict for each, including the ones that passed
