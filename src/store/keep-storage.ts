let asked = false;

/**
 * Ask the browser not to delete what the app has stored. Without it a browser
 * short of space may clear a site, and Safari clears one not visited in seven
 * days of use. Asked once a visit, and only when the player saves a game
 * themselves: Firefox puts the question to them, and that is when it makes
 * sense. A refusal changes nothing, so the answer is not waited for.
 */
export function keepStorage(): void {
  if (asked) return;
  asked = true;
  void askToKeep().catch(() => {});
}

async function askToKeep(): Promise<void> {
  const storage = globalThis.navigator?.storage;
  // Absent on a page not served securely.
  if (!storage?.persist) return;
  if (!(await storage.persisted())) await storage.persist();
}
