/** Saving a file to the player's device, and taking one from it. Each needs a
 * user gesture behind it. */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = Object.assign(document.createElement("a"), {
    href: url,
    download: filename,
  });
  anchor.click();
  // Revoke well after the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The file the player picks, or `null` if they close the picker. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement("input"), {
      type: "file",
      accept,
    });
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}
