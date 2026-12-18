import { initSentry } from "./services/sentry.ts";

initSentry();

import { patchLitForExternalDomManipulation } from "./utils/lit.ts";

patchLitForExternalDomManipulation();

import { installErrorHandlers } from "./services/errors.ts";

installErrorHandlers();

// Install our icon library
import "./icons";

import { installBackCloses } from "./utils/back-closes.ts";

installBackCloses();

// Install PWA service worker
import { pwaManager } from "./services/pwa.ts";

if (document.readyState === "complete") {
  void pwaManager.initialize();
} else {
  window.addEventListener("load", async () => {
    await pwaManager.initialize();
  });
}

// Use user's preferred color scheme
import { initializeColorScheme } from "./color-scheme.ts";

void initializeColorScheme();
