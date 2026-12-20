## ADDED Requirements

### Requirement: Preferences shows what the offline downloads did

The service worker SHALL record each offline download it runs (its plan, the files it rebuilt from the cache, and each file it fetched with its bytes, time and outcome) where the record outlives the worker, and Preferences SHALL show the latest downloads' record, kept current while one runs, with a control that copies it as text.

#### Scenario: An update stops moving

- **WHEN** an update's meter has not moved for a while and the player opens the download log
- **THEN** the log names each file still being fetched, how long it has waited and how much of it has arrived

#### Scenario: The worker was stopped partway

- **WHEN** a download ended because the app was closed during it
- **THEN** the log shows that download as stopped without finishing, with the files that were in flight

### Requirement: A stalled file ends the wait

A file of an offline download that receives nothing for 30 seconds SHALL be abandoned. A stalled early fetch SHALL leave the file to Workbox's own fetch, and a stalled Workbox fetch SHALL fail the install, so the update is reported as failed with a way to try again, never left waiting without end.

#### Scenario: The network stops sending one file

- **WHEN** both fetches of one file during an update receive nothing for 30 seconds
- **THEN** the update fails, Preferences says "couldn’t download the update" with "try again", the installed version keeps working, and the log names the file as stalled
