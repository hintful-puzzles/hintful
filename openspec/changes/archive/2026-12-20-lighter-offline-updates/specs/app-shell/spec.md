## MODIFIED Requirements

### Requirement: The offline download fetches files concurrently and falls back per file

The service worker SHALL fetch an install's files with a bounded number in flight, ahead of Workbox's own install, and SHALL let only Workbox write the precache, apart from a file rebuilt from the cache. A file whose early fetch failed, or whose copy the browser no longer holds, SHALL be fetched by Workbox from the network as if there had been no early fetch, so an install either completes with every file verified or fails and leaves the installed version untouched.

#### Scenario: An early fetch fails

- **WHEN** the early fetch of one file during an update returns an error status or a network error
- **THEN** that file is downloaded again by Workbox's install, and the update completes as long as that download succeeds

#### Scenario: The update cannot complete

- **WHEN** a file cannot be fetched by either path
- **THEN** the install fails, the player keeps the version they had, offline included, and Preferences says "couldn’t download the update" with a "try again" button in place of the download's progress

## ADDED Requirements

### Requirement: An update rebuilds from the cache what differs only in the names it cites

An update SHALL make each file it lacks from the copy of the same file the precache holds, where the two differ only in the hashed file names they cite, and SHALL store the result, under its new precache key, only when it matches the new build's digest of that file; any other file SHALL be downloaded. The download's size and progress SHALL count only the files downloaded.

#### Scenario: An engine change renames the chunks that import it

- **WHEN** an update changes one chunk of the game worker, and with it the hashed name every chunk importing it cites
- **THEN** the update downloads the changed chunk and rebuilds its importers from the cache, and Preferences gives the size of the changed chunk alone

#### Scenario: A rebuilt file does not match

- **WHEN** a file rebuilt from the cache does not match its digest, because its cached copy was altered or its own code changed
- **THEN** the file is downloaded, and the update completes as it would have without the rebuild
