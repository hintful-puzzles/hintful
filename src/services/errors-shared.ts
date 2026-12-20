export const workerUnhandledErrorMessageType = "worker-unhandlederror";

export interface WorkerUnhandledErrorMessage {
  type: typeof workerUnhandledErrorMessageType;
  message: string;
  error?: Error;
}

/**
 * A file this page needs could not be loaded, which after a deploy means the
 * page is stale rather than broken. Thrown where the failure is noticed and
 * recovered from by the main thread's unhandled-rejection handler
 * (`errors.ts`), so every stale-page signal ends in the one recovery. A worker
 * throws it too; it crosses to the page as a plain `Error` that keeps only its
 * name, which `asStaleBuildError` turns back into one.
 */
export class StaleBuildError extends Error {
  override name = "StaleBuildError";
}

/** `error`, or the `StaleBuildError` it was before it crossed from a worker. */
export function asStaleBuildError(error: unknown): unknown {
  return error instanceof Error &&
    !(error instanceof StaleBuildError) &&
    error.name === new StaleBuildError().name
    ? new StaleBuildError(error.message)
    : error;
}
