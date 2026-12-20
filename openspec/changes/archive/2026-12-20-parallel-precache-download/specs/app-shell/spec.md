# Spec Delta

## ADDED Requirements

### Requirement: The offline download fetches files concurrently and falls back per file

The service worker SHALL fetch an install's files with a bounded number in flight, ahead of Workbox's own install, and SHALL let only Workbox write the precache. A file whose early fetch failed, or whose copy the browser no longer holds, SHALL be fetched by Workbox from the network as if there had been no early fetch, so an install either completes with every file Workbox verified or fails and leaves the installed version untouched.

#### Scenario: An early fetch fails

- **WHEN** the early fetch of one file during an update returns an error status or a network error
- **THEN** that file is downloaded again by Workbox's install, and the update completes as long as that download succeeds

#### Scenario: The update cannot complete

- **WHEN** a file cannot be fetched by either path
- **THEN** the install fails, the player keeps the version they had, offline included, and Preferences says "couldn’t download the update" with a "try again" button in place of the download's progress
