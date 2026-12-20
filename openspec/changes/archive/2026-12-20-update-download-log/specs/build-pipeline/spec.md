## MODIFIED Requirements

### Requirement: Each precached file carries its digest and a name that says which file it is

The build SHALL write each precached file's digest to `precache-size.json`,
never into the precache manifest, and no two precached files SHALL share a
name less its hash; the build SHALL fail otherwise. An update finds a file's
cached predecessor by that name, and keeps a rebuilt file only when it
matches the digest. A downloaded file is not checked against it, since a host
may alter a page in passing.

#### Scenario: Two chunks share a name

- **WHEN** the build emits two precached files whose names differ only in
  their hashes
- **THEN** the build fails, naming both files

#### Scenario: The host alters a page

- **WHEN** the host serves a page with other bytes than the build wrote, as
  Cloudflare does when it rewrites an `http://` link to `https://`
- **THEN** an offline download stores the page as served and completes
