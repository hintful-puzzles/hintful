/**
 * Rebuilding an update's files from the copies the precache already holds.
 *
 * A hashed file name is written into every file that cites it, so one changed
 * chunk renames its importers, theirs, and so on, and an update fetches them
 * all though most differ from the copy already cached only in the names they
 * cite. Here such a file is made from its cached predecessor by rewriting the
 * names, and kept only when it hashes to the digest the build wrote for it
 * (`precache-size.json` carries it). A file that fails is fetched as before, so a
 * wrong guess costs a download, never a wrong file.
 *
 * Pure apart from Web Crypto, so the service worker and the build share one
 * definition of a file's identity, and tests run it on real build output.
 */

/**
 * A hashed name as the build writes it, `<name>-<hash>.<ext>`: Vite's and
 * Rolldown's hash is eight characters of URL-safe base64.
 */
const HASHED = /^(.*)-[A-Za-z0-9_-]{8}(\.[A-Za-z0-9]+)$/;

/**
 * Every hashed file name in a text, as it is cited from another file. The
 * lookbehind tries a run of name characters only from its start: without it a
 * long run (the word list is one) is retried from each of its characters, and
 * the scan is quadratic in the run's length.
 */
const CITED = /(?<![\w.-])[\w.-]+-[\w-]{8}\.[A-Za-z0-9]+/g;

/** A URL or path without its query and fragment. */
function withoutQuery(url: string): string {
  return url.split(/[?#]/)[0] ?? url;
}

/**
 * What makes a file the same file in two builds: its path with the hash taken
 * out of its name, or the path itself for a file without one (whose content
 * Workbox tracks by a revision in the query instead).
 */
export function identityOf(url: string): string {
  const path = withoutQuery(url);
  const slash = path.lastIndexOf("/") + 1;
  const match = HASHED.exec(path.slice(slash));
  return match ? `${path.slice(0, slash)}${match[1]}${match[2]}` : path;
}

/** The paths whose identity another path also has, each with the others. */
export function sharedIdentities(paths: readonly string[]): string[][] {
  return [...byIdentity(paths).values()].filter((group) => group.length > 1);
}

function byIdentity(urls: readonly string[]): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const url of urls) {
    const identity = identityOf(url);
    groups.set(identity, [...(groups.get(identity) ?? []), url]);
  }
  return groups;
}

function baseName(url: string): string {
  const path = withoutQuery(url);
  return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * From each cached file's name to the name its file has now, for every cached
 * file whose identity the new build still has under another name.
 */
function renamesBetween(
  cached: readonly string[],
  current: readonly string[],
): Map<string, string> {
  const now = new Map(current.map((url) => [identityOf(url), baseName(url)]));
  const renames = new Map<string, string>();
  for (const url of cached) {
    const successor = now.get(identityOf(url));
    if (successor !== undefined && successor !== baseName(url)) {
      renames.set(baseName(url), successor);
    }
  }
  return renames;
}

/** `text` with every cited name the map knows replaced by its new name. */
export function rewriteNames(text: string, renames: ReadonlyMap<string, string>) {
  return text.replace(CITED, (name) => renames.get(name) ?? name);
}

/** A digest in the form of a Subresource Integrity value. */
export async function integrityOf(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-384", bytes));
  let binary = "";
  for (const byte of digest) binary += String.fromCharCode(byte);
  return `sha384-${btoa(binary)}`;
}

export interface RebuildInput {
  /**
   * The files this install would fetch: each one's URL and the digest it must
   * have. A file without a digest is not rebuilt.
   */
  pending: readonly { url: string; integrity: string | null }[];
  /** The key (a URL, with Workbox's revision if any) of every cached file. */
  cached: readonly string[];
  /** The URL of every file in the new build. */
  current: readonly string[];
  /** The bytes cached under a key, or null when they cannot be read. */
  read: (key: string) => Promise<Uint8Array<ArrayBuffer> | null>;
}

export interface Rebuilt {
  bytes: Uint8Array<ArrayBuffer>;
  /** The cache key of the file it was rebuilt from. */
  from: string;
}

// `ignoreBOM` keeps a byte-order mark in the text, so encoding it again
// gives back the same bytes.
const strictUtf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const utf8 = new TextEncoder();

/**
 * The pending files that their cached predecessors rebuild to the exact bytes
 * of the new build, by URL. A file is tried against each cached file of its
 * identity: an older revision of the same path, or the same name under an
 * older hash, of which an interrupted install may have left more than one.
 */
export async function rebuildFromCache({
  pending,
  cached,
  current,
  read,
}: RebuildInput): Promise<Map<string, Rebuilt>> {
  const renames = renamesBetween(cached, current);
  const predecessors = byIdentity(cached);
  const rebuilt = new Map<string, Rebuilt>();
  for (const { url, integrity } of pending) {
    if (integrity === null) continue;
    for (const from of predecessors.get(identityOf(url)) ?? []) {
      const bytes = await read(from);
      if (bytes === null) continue;
      let text: string;
      try {
        text = strictUtf8.decode(bytes);
      } catch {
        break; // not text, so it cites no names, and its content changed
      }
      const candidate = utf8.encode(rewriteNames(text, renames));
      if ((await integrityOf(candidate)) === integrity) {
        rebuilt.set(url, { bytes: candidate, from });
        break;
      }
    }
  }
  return rebuilt;
}
