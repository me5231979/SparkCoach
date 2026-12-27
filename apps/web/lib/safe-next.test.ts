import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next.ts";

const OUTSIDE = ["/\\evil.test", "/\t/evil.test", "/\n/evil.test", "/\\/evil.test", "//evil.test", "/.//evil.test", "/a/..//evil.test", "https://evil.test", "evil.test", "javascript:alert(1)", "", undefined, null];

describe("where sign-in sends people", () => {
  it.each(OUTSIDE)("%j never leaves this site", (n) => {
    expect(safeNext(n)).toBe("/");
  });

  it("keeps a page on this site, with its query, so signing in from the extension still finishes", () => {
    const connect = "/connect?redirect_uri=https%3A%2F%2Fabc.chromiumapp.org%2F";
    expect(safeNext(connect)).toBe(connect);
    expect(safeNext("/studio/1?drafted=1#a")).toBe("/studio/1?drafted=1#a");
  });
});
