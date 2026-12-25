import { describe, expect, it, vi } from "vitest";

let roles: string[] = [];
class Redirect extends Error { constructor(public to: string) { super(to); } }
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (n === "spark_session" ? { value: "t" } : undefined) }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Redirect(to); } }));
vi.mock("@spark/db", () => ({
  sessionUser: async () => (roles.length ? { id: "u", orgId: "o", name: "N", email: "n@acme.test", roles } : null),
  getOrg: async () => ({ id: "o", name: "Acme" }),
}));

describe("signed-in landing pages", async () => {
  const { homePath, requireCtx } = await import("./session.ts");
  /** The role each page asks for, as in app/(app). */
  const PAGES: Record<string, "author" | "manager" | "admin" | "operator" | undefined> = { "/studio": "author", "/insight": "manager", "/settings": "admin", "/operator": "operator", "/welcome": undefined };
  /** Follow redirects the way a browser would, from a page to the one that finally opens. */
  const open = async (start: string) => {
    let at = start;
    for (let hop = 0; hop < 10; hop++) {
      try { await requireCtx(PAGES[at]); return at; } catch (e) { if (!(e instanceof Redirect)) throw e; at = e.to.split("?")[0]!; }
    }
    return "loop";
  };

  it.each([
    ["learner", "/welcome"], ["manager", "/insight"], ["author", "/studio"], ["admin", "/studio"], ["operator", "/welcome"],
  ])("%s: sign-in and every page they can't open end on a page that opens", async (role, home) => {
    roles = [role];
    expect(await homePath()).toBe(home);
    expect(await open(home)).toBe(home);
    for (const p of Object.keys(PAGES)) expect(await open(p), `${role} on ${p}`).not.toBe("loop");
  });

  it("says why when a page isn't theirs", async () => {
    roles = ["learner"];
    await expect(requireCtx("author")).rejects.toMatchObject({ to: "/welcome?error=You%20don't%20have%20access%20to%20that%20page." });
  });

  it("sends a signed-out person to sign in", async () => {
    roles = [];
    expect(await homePath()).toBe("/login");
    await expect(requireCtx()).rejects.toMatchObject({ to: "/login" });
  });
});
