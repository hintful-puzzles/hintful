## MODIFIED Requirements

### Requirement: Hint: An aimed swipe's arrow replaces the hint's

While a swipe is aimed in a direction, its aim arrow SHALL replace the hint's
arrow, being what the ball will actually do next.

#### Scenario: A swipe aimed across a displayed hint

- **WHEN** a frame is drawn with a hint step on display and a swipe aimed in
  another direction
- **THEN** the one arrow on the ball is the swipe's, and the step's gem keeps
  its outline
