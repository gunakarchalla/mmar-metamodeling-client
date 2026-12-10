import { describe, it, expect, beforeEach } from "vitest";
import { useLogStore } from "./logStore";
import { logger } from "@/resources/services/logger";

// The log window and the snackbar are two separate outlets: neither feeds the other.
describe("logStore and logger", () => {
  beforeEach(() => {
    useLogStore.setState({ logArray: [], snackbar: { open: false, message: "", severity: "info" } });
  });

  it("log writes to the log window only, even for an error", () => {
    logger.log("hi", "info");
    logger.log("boom", "error");

    expect(useLogStore.getState().logArray.map((entry) => [entry.value, entry.status])).toEqual([
      ["boom", "error"],
      ["hi", "info"],
    ]);
    expect(useLogStore.getState().snackbar.open).toBe(false);
  });

  it("notify opens the snackbar with its severity, and writes nothing to the log window", () => {
    logger.notify("saved", "success");

    expect(useLogStore.getState().snackbar).toEqual({ open: true, message: "saved", severity: "success" });
    expect(useLogStore.getState().logArray).toEqual([]);
  });

  it("error does both: an error line and the error snackbar", () => {
    logger.error("could not save");

    expect(useLogStore.getState().logArray.map((entry) => [entry.value, entry.status])).toEqual([["could not save", "error"]]);
    expect(useLogStore.getState().snackbar).toEqual({ open: true, message: "could not save", severity: "error" });
  });
});
