import { useLogStore, type SnackbarSeverity } from "@/resources/store/logStore";

/**
 * Thin shim replacing the Aurelia `Logger` service: the engine ports and the services
 * reach the logStore through it. The store has two separate outlets, the log window and
 * the snackbar.
 *
 * - `log` writes a line to the log window only.
 * - `notify` shows the snackbar only.
 * - `error` is for a failure the user should hear about: an "error" line in the log
 *   window AND the error snackbar.
 */
export const logger = {
  log: (value: string, status: string): void => useLogStore.getState().log(value, status),
  notify: (message: string, severity: SnackbarSeverity): void => useLogStore.getState().notify(message, severity),
  error: (message: string): void => {
    const store = useLogStore.getState();
    store.log(message, "error");
    store.notify(message, "error");
  },
};

export type Logger = typeof logger;
