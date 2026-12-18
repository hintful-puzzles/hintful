import { createContext } from "@lit/context";

/** What a screen tells the content under it about its commands. */
export interface CommandRegistry {
  /** Whether `name`, or `name:arg…`, is a command this screen runs. */
  hasCommand(command: string): boolean;
}

export const commandRegistryContext =
  createContext<CommandRegistry>("command-registry");
