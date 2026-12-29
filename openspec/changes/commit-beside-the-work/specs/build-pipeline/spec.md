## ADDED Requirements

### Requirement: A commit can be gated beside the work

The repository SHALL provide a command that commits what is staged from a worktree of its own, through the ordinary commit hook, and moves the main tree's branch onto the commit once the gate has passed it. It SHALL rewrite no file and no index entry of the main tree in doing so. It SHALL move the branch only from the commit the run began on, and only to a commit whose tree the gate recorded as passed. It SHALL drop and narrow no check.

#### Scenario: Files are edited while the gate runs

- **WHEN** a file the commit carries is edited again, and another is staged, before the gate has passed
- **THEN** the commit lands without either, the first stays an unstaged edit and the second stays staged

#### Scenario: The branch moved

- **WHEN** another commit reached the branch while the gate ran
- **THEN** the branch is left where it is and the command says so

#### Scenario: The hook ran no gate

- **WHEN** the commit was made and the hook recorded no passed tree, or another one
- **THEN** the commit is not landed

#### Scenario: The run is interrupted

- **WHEN** the command is told to stop while the gate runs
- **THEN** the gate it started stops too, and the main tree is as it was

### Requirement: A fix made beside the work is carried back

Where the gate refuses such a commit, the command SHALL stage in the main tree a fix made in the worktree, without the later edits to the same files, and SHALL bring it into the working copies under those edits. Where the two meet, it SHALL name the file and leave the merge to be finished there. It SHALL NOT start another run over a fix that was not carried back.

#### Scenario: The fixed file has later edits

- **WHEN** a file was edited in the main tree after it was sent, and the fix changes other lines of it
- **THEN** the fix alone is staged, and the working copy holds the fix and the later edits

### Requirement: Runs beside the work take turns

One run SHALL use the worktree at a time, and one more MAY wait for it. A waiting commit SHALL NOT land where the commit it waited for did not, since what was staged for it holds the first one's changes.

#### Scenario: The first commit is refused

- **WHEN** a second commit waits and the gate refuses the first
- **THEN** the second stops and says why
