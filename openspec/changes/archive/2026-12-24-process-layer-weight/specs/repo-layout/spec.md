## MODIFIED Requirements

### Requirement: A change id cited outside the archive SHALL resolve

A change id written in `docs/` or `AGENTS.md` SHALL resolve to an open change
directory, an archive entry, cited with or without its date prefix, a
postmortem, or a capability under `openspec/specs/`. An archive entry counts
whether it is in the tree or was pruned from it and is in git history. A guard
in the gate's fast prefix SHALL assert this.

#### Scenario: A change is renamed

- **WHEN** a change directory is renamed or withdrawn while prose still names the
  old id
- **THEN** the gate fails on that id, naming the file and line, before the commit
  lands

#### Scenario: A cited change has been pruned from the archive

- **WHEN** prose names a change whose archive directory was deleted in a pruning
- **THEN** the id resolves from git history
