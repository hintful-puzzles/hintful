## ADDED Requirements

### Requirement: A technique is sound on what Check & Save passes

A fill game's technique SHALL draw no false conclusion from any position that
Check & Save passes, and a change to what a mark means SHALL make the verdicts
of the techniques reading it due.

#### Scenario: A mark's meaning is weakened

- **WHEN** a description changes what a mark means
- **THEN** the gate names the techniques that read it as unchecked
