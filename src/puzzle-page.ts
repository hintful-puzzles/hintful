import "./main.ts";

import { navigateToHomePage, type PuzzleUrlParams, parsePuzzleUrl } from "./routing.ts";

// Register components
import "./screens/puzzle-screen.ts";
import { trackAppHeight } from "./utils/app-height.ts";

trackAppHeight();

function initialize({
  puzzleId,
  puzzleParams,
  puzzleGameId,
  position,
  chosenParams,
  screenshot,
}: PuzzleUrlParams) {
  const appRoot = document.getElementById("app");
  if (!appRoot) {
    throw new Error("Missing #app in puzzle page");
  }

  if (puzzleParams || puzzleGameId || chosenParams) {
    // Strip params we consume from the url
    const url = new URL(window.location.href);
    url.searchParams.delete("type"); // puzzleParams
    url.searchParams.delete("id"); // puzzleGameId
    url.searchParams.delete("at"); // position
    url.searchParams.delete("choose"); // chosenParams
    window.history.replaceState(window.history.state, "", url.href);
  }

  const puzzleScreen = document.createElement("puzzle-screen");
  puzzleScreen.setAttribute("puzzleid", puzzleId);
  if (puzzleParams) {
    puzzleScreen.setAttribute("params", puzzleParams);
  }
  if (puzzleGameId) {
    puzzleScreen.setAttribute("gameid", puzzleGameId);
  }
  if (position) {
    puzzleScreen.setAttribute("position", position);
  }
  if (chosenParams) {
    puzzleScreen.setAttribute("chosenparams", chosenParams);
  }
  // Dev-only icon-capture mode (see src/puzzle/main/icon-capture.ts). Left in
  // the URL so reload / New-game keep capture mode; inert in production.
  if (screenshot && import.meta.env.DEV) {
    puzzleScreen.setAttribute("screenshot", "");
  }
  puzzleScreen.replaceChildren(...appRoot.childNodes);

  appRoot.replaceChildren(puzzleScreen);
}

const urlParams = parsePuzzleUrl();
if (!urlParams?.puzzleId) {
  navigateToHomePage();
} else if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => initialize(urlParams));
} else {
  initialize(urlParams);
}
