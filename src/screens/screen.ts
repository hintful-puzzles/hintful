import type { WaSelectEvent } from "@awesome.me/webawesome";
import { ContextProvider } from "@lit/context";
import { LitElement, type PropertyValues } from "lit";
import { property, query, state } from "lit/decorators.js";
import { commandRegistryContext } from "../components/command-context.ts";
import { mountDialog } from "../dialogs/mount-dialog.ts";
import type { AppCommandId, CommandId } from "../puzzle/main/command-list.ts";
import { helpUrl, homePageUrl, isHelpUrl, navigateToHomePage } from "../routing.ts";
import { hasAnyModifier } from "../utils/events.ts";

/** An unbound method of the screen (run with it as `this`) or any function.
 * What it returns or throws is ignored. */
export type CommandHandler = (...args: string[]) => unknown;

export class Screen extends LitElement {
  constructor() {
    super();
    this.registerCommandHandlers();
    // A subclass's arrow field does not exist yet here, and the types cannot
    // say so: its command would be offered and do nothing.
    for (const [command, handler] of Object.entries(this.commandMap))
      if (handler === undefined) throw new Error(`${command} has no handler`);
    new ContextProvider(this, {
      context: commandRegistryContext,
      initialValue: this,
    });
  }

  //
  // Sizing
  //

  @property({ type: String, reflect: true })
  size: "large" | "medium" | "small" = "large";

  @state()
  protected themeColor?: string;

  protected handleResize = () => {
    if (this.isConnected) {
      // Update the size attr from the token calculation in common.css
      const size = window.getComputedStyle(this).getPropertyValue("--app-size");
      if (
        !import.meta.env.PROD &&
        size !== "large" &&
        size !== "medium" &&
        size !== "small"
      ) {
        throw new Error(`Unknown --app-size='${size}'`);
      }
      this.size = size as Screen["size"];
    }
  };

  protected captureThemeColor() {
    if (this.isConnected) {
      this.themeColor = window
        .getComputedStyle(this)
        .getPropertyValue("--app-theme-color");
    }
  }

  //
  // Routing and command handling
  //

  // Clicking an element with `data-command="command-name:arg1:arg2..."`
  // or `href="#!command-name:arg1:arg2..."` will invoke the registered
  // handler for command-name. (Clicks are intercepted even into shadow dom.
  // Arguments, if any, are always strings, which allows links like
  // "#settings:data" to open the settings dialog to the data panel.)
  //
  // Subclasses add to the commandMap in registerCommandHandlers.
  //
  // Links into help or the home page are also intercepted for internal handling.

  protected commandMap: Partial<Record<CommandId, CommandHandler>> = {};

  private alreadyHandledCommandTarget?: Element;

  hasCommand(command: string) {
    const [name] = command.split(":", 1);
    return this.handlerFor(name) !== null;
  }

  private handlerFor(name: string): CommandHandler | null {
    return Object.hasOwn(this.commandMap, name)
      ? (this.commandMap[name as CommandId] ?? null)
      : null;
  }

  protected interceptCommandAndHrefClicks = async (event: MouseEvent) => {
    if (event.defaultPrevented) {
      // Don't intercept clicks that have already been handled
      return;
    }

    // If the click was within an element with an href (`<a>`, wa-button, etc.)
    // or a data-command attribute, intercept it if we can handle it.
    const homePageHref = homePageUrl().href;
    const hasModifier = event instanceof UIEvent && hasAnyModifier(event);
    for (const target of event.composedPath()) {
      if (!(target instanceof HTMLElement)) {
        continue;
      }
      const href = target.getAttribute("href");
      const command = target.getAttribute("data-command");
      if (!import.meta.env.PROD && href && command) {
        throw new Error(
          `Element has both href='${href}' and data-command='${command}'`,
        );
      }
      if (href || command) {
        // De-dupe extra click from handleDropdownSelect (see below)
        if (target === this.alreadyHandledCommandTarget) {
          break;
        }

        if (href === homePageHref) {
          if (!hasModifier) {
            event.preventDefault();
            navigateToHomePage();
          }
          // Otherwise let the browser handle it: click with modifier key
          // typically opens a new tab or window or saves the link
          // rather than navigating the current tab.
        } else if (href && isHelpUrl(href)) {
          if (!hasModifier) {
            event.preventDefault();
            await this.showHelpViewer(href);
          }
        } else {
          const handled = this.handleCommand(command ?? href?.replace(/^#!/, "") ?? "");
          if (handled) {
            event.preventDefault();
          } else if (!import.meta.env.PROD && command) {
            // unknown href is ok, but every data-command should have a handler
            throw new Error(`No registered handler for data-command='${command}'`);
          }
        }
        break; // stop at first element with an href or data-command
      }
    }
  };

  /** Runs the handler registered for `name` in `name:arg1:arg2…`, if there is
   * one; false says nobody handled it. */
  protected handleCommand(command: string) {
    const [name, ...args] = command.split(":");
    const handler = this.handlerFor(name);
    handler?.apply(this, args);
    return handler !== null;
  }

  protected handleDropdownSelect = (event: WaSelectEvent) => {
    // Dropdown items do not send "click" when selected by keyboard nav, so handle
    // them directly. (When activated by mouse wa-select will immediately be followed
    // by a click event, which we de-dupe using alreadyHandledCommandTarget.)
    const command = event.detail.item?.getAttribute("data-command");
    if (command) {
      const handled = this.handleCommand(command);
      if (handled) {
        // Prevent duplicate handling of subsequent click event on mouse activation
        this.alreadyHandledCommandTarget = event.detail.item;
        setTimeout(() => {
          this.alreadyHandledCommandTarget = undefined;
        }, 0);
      } else if (!import.meta.env.PROD && command) {
        throw new Error(`No registered handler for data-command='${command}'`);
      }
    }
  };

  protected registerCommandHandlers() {
    Object.assign(this.commandMap, {
      about: this.showAboutDialog,
      home: navigateToHomePage,
      settings: this.showSettingsDialog,
    } satisfies Record<AppCommandId, CommandHandler>);
  }

  //
  // Dynamic content
  //

  @query("dynamic-content")
  protected dynamicContent?: HTMLElementTagNameMap["dynamic-content"];

  /** A dialog of this screen's, which lives as long as its dynamic content. */
  protected screenDialog<T extends keyof HTMLElementTagNameMap>(
    tagName: T,
    created?: (element: HTMLElementTagNameMap[T]) => void,
  ): HTMLElementTagNameMap[T] | null {
    return this.dynamicContent
      ? mountDialog(tagName, this.dynamicContent, created)
      : null;
  }

  protected async showAboutDialog(panel?: string) {
    await import("../dialogs/about-dialog.ts");
    const dialog = this.screenDialog("about-dialog");
    await dialog?.show();
    if (panel) await dialog?.showPanel(panel);
  }

  protected defaultHelpHref: string = helpUrl().href;
  protected defaultHelpLabel: string | null = "Help"; // for pages with no <title>

  protected async showHelpViewer(href?: string) {
    await import("../components/help-viewer.ts");
    const helpViewer = this.screenDialog("help-viewer", (viewer) => {
      viewer.src = this.defaultHelpHref;
      if (this.defaultHelpLabel !== null) viewer.label = this.defaultHelpLabel;
    });
    if (helpViewer) {
      await helpViewer.updateComplete;
      if (href) {
        helpViewer.src = href;
      }
      helpViewer.show();
    }
  }

  protected async showSettingsDialog(panel?: string) {
    await import("../dialogs/settings-dialog.ts");
    const dialog = this.screenDialog("settings-dialog");
    await dialog?.show();
    if (panel) await dialog?.showPanel(panel);
  }

  //
  // Lifecycle
  //

  override connectedCallback() {
    super.connectedCallback();
    window.addEventListener("resize", this.handleResize);
    this.addEventListener("click", this.interceptCommandAndHrefClicks);
    this.addEventListener("wa-select", this.handleDropdownSelect);

    // Get initial values
    this.handleResize();
    this.captureThemeColor();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("resize", this.handleResize);
    this.removeEventListener("click", this.interceptCommandAndHrefClicks);
    this.removeEventListener("wa-select", this.handleDropdownSelect);
  }

  protected override updated(_changedProperties: PropertyValues) {
    if (!import.meta.env.PROD && this.isConnected && !this.dynamicContent) {
      throw new Error("Screen subclass must render <dynamic-content> element");
    }
  }
}
