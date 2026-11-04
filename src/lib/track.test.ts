import { describe, expect, it } from "vitest";
import { isTrackEvent } from "./track";

describe("isTrackEvent", () => {
  it("accepte seulement la liste fermée", () => {
    expect(isTrackEvent("download_sheet_pdf")).toBe(true);
    expect(isTrackEvent("nimporte quoi")).toBe(false);
    expect(isTrackEvent(42)).toBe(false);
    expect(isTrackEvent(undefined)).toBe(false);
  });
});
