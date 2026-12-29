import { isPuzzle } from "./puzzle/main/catalog.ts";

const baseUrl = new URL(import.meta.env.BASE_URL, window.location.href);

export const homePageUrl = () => new URL("", baseUrl);

export interface PuzzleUrlParams {
  puzzleId: string; // from path
  puzzleParams?: string; // from type param
  puzzleGameId?: string; // from id param
  position?: string; // from at param (what is played on it: position-link.ts)
  chosenParams?: string; // from choose param (the type chosen on another ruleset's page)
  screenshot?: boolean; // from presence of the `screenshot` param (dev icon capture)
}

/**
 * `value` as a query holds it, with `:`, `,` and `/` left as they are: a query
 * may carry them, and `URLSearchParams` writes three characters for each, which
 * doubles the link to a board of comma-separated clues. A last character that
 * is no letter or digit is escaped, since a messenger that finds the link in a
 * message takes a closing comma for the sentence's own.
 */
function queryValue(value: string): string {
  const plain = encodeURIComponent(value).replace(/%(?:3A|2C|2F)/g, decodeURIComponent);
  return plain.replace(
    /[^A-Za-z0-9]$/,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export const puzzlePageUrl = ({
  puzzleId,
  puzzleParams,
  puzzleGameId,
  position,
  chosenParams,
}: PuzzleUrlParams) => {
  const url = new URL(`./${puzzleId}`, baseUrl);
  url.search = Object.entries({
    type: puzzleParams,
    id: puzzleGameId,
    at: position,
    choose: chosenParams,
  })
    .flatMap(([key, value]) => (value ? [`${key}=${queryValue(value)}`] : []))
    .join("&");
  return url;
};

export const helpUrl = (puzzleId?: string) =>
  new URL(puzzleId ? `help/${puzzleId}` : "help/", baseUrl);

export const isHelpUrl = (href: string | URL): boolean =>
  relativePathname(href)?.startsWith("help") ?? false;

/**
 * If href is relative to baseUrl, returns its pathname portion after
 * baseUrl.pathname, with leading and trailing slashes removed.
 */
const relativePathname = (href: string | URL): string | null => {
  const url = href instanceof URL ? href : new URL(href, baseUrl);
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
    return null;
  }
  return (
    url.pathname
      // Remove baseUrl pathname
      .slice(baseUrl.pathname.length)
      // Strip leading/trailing slashes
      .replace(/^\/+/, "")
      .replace(/\/+$/, "")
  );
};

export function parsePuzzleUrl(href?: string | URL): PuzzleUrlParams | null {
  // Extract puzzleId from /:puzzleId
  const url = new URL(href ?? window.location.href, baseUrl);
  const path = relativePathname(url);
  if (path === null || !isPuzzle(path)) {
    return null;
  }

  return {
    // The url is /:puzzleId?type=:puzzleParams
    // (e.g., "/blackbox?type=w8h8m5M5")
    puzzleId: path,
    puzzleParams: url.searchParams.get("type") ?? undefined,
    puzzleGameId: url.searchParams.get("id") ?? undefined,
    position: url.searchParams.get("at") ?? undefined,
    chosenParams: url.searchParams.get("choose") ?? undefined,
    screenshot: url.searchParams.has("screenshot"),
  };
}

export function navigateToHomePage() {
  // If navigating back would get us to the index page, do that instead.
  const homeUrl = homePageUrl();
  if (document.referrer) {
    const referrer = new URL(document.referrer);
    if (referrer.origin === homeUrl.origin && referrer.pathname === homeUrl.pathname) {
      window.history.back();
      return;
    }
  }
  window.location.href = homeUrl.href;
}
