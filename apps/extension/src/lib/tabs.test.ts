import { describe, expect, it } from "vitest";
import { pickTab } from "./tabs.ts";

const a = { id: 1, windowId: 10 }, b = { id: 2, windowId: 20 };

describe("the coached tab", () => {
  it("is the system's tab in the window being used", () => {
    expect(pickTab([a, b], 1, 20)).toBe(2);
    expect(pickTab([a], undefined, 10)).toBe(1);
  });
  it("stays put while the learner is in a window without the system", () => {
    expect(pickTab([a, b], 2, 99)).toBe(2);
    expect(pickTab([a, b], 2, undefined)).toBe(2);
  });
  it("moves on when the coached tab is no longer in front", () => {
    expect(pickTab([b], 1, 99)).toBe(2);
  });
  it("is nobody while no tab of the system is in front", () => {
    expect(pickTab([], 1, 10)).toBeUndefined();
  });
});
