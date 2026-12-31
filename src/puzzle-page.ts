import "./main.ts";

import {
  navigateToHomePage,
  type PuzzleUrlParams,
  parsePuzzleUrl,
  puzzlePageUrl,
} from "./routing.ts";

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
}: PuzzleUrlParams) {
  const appRoot = document.getElementById("app");
  if (!appRoot) {
    throw new Error("Missing #app in puzzle page");
  }

  // An address the game had under another name becomes the one it has, and the
  // params consumed here are stripped.
  const url = new URL(window.location.href);
  const { pathname } = puzzlePageUrl({ puzzleId });
  if (url.pathname !== pathname || puzzleParams || puzzleGameId || chosenParams) {
    url.pathname = pathname;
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
