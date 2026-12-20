## ADDED Requirements

### Requirement: Each precached file carries its digest and a name that says which file it is

Every entry of the service worker's precache manifest SHALL carry the file's
digest as its `integrity`, and no two precached files SHALL share a name less
its hash; the build SHALL fail otherwise. An update finds a file's cached
predecessor by that name, and keeps a rebuilt file only when it matches the
digest.

#### Scenario: Two chunks share a name

- **WHEN** the build emits two precached files whose names differ only in
  their hashes
- **THEN** the build fails, naming both files
