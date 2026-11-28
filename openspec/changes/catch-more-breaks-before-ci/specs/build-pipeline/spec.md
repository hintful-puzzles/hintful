## MODIFIED Requirements

### Requirement: The gate runs the source-scan tests as a pass ahead of the rest of the suite

The gate SHALL run the source-scan test files as a vitest pass of their own,
after the node guards of the fail-fast prefix and before the rest of the suite
and `vite build` start. When a scan fails, the gate SHALL fail without starting
either, except that a shard of CI's suite SHALL run its main pass and then
fail, since a second failure there would otherwise wait for another run.

#### Scenario: A commit breaks a source scan

- **WHEN** a staged change fails a source-scan test, such as a palette slot that
  departs from its shared role without a reason
- **THEN** the gate fails in the scan pass, before the main vitest pass or `vite
  build` start

#### Scenario: A push breaks a source scan and another test of one shard

- **WHEN** a shard of CI's suite holds a failing source scan and a failing test
  of the main pass
- **THEN** that shard's one run reports both failures, and fails

#### Scenario: A shard's only failure is a source scan

- **WHEN** a source scan fails in a shard whose main pass succeeds
- **THEN** the shard fails
