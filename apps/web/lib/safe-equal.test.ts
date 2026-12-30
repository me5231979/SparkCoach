import { describe, expect, it } from "vitest";
import { safeEqual } from "./safe-equal.ts";

describe("safeEqual", () => {
  it("accepts equal strings and rejects others, including different lengths", () => {
    expect(safeEqual("setup-code", "setup-code")).toBe(true);
    expect(safeEqual("setup-code", "setup-codE")).toBe(false);
    expect(safeEqual("short", "much-longer-value")).toBe(false);
  });
});
