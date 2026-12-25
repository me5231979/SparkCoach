import { beforeEach, describe, expect, it } from "vitest";
import { keepingNotes, savedNotes } from "./draft-notes.ts";

const store = new Map<string, string>();
const form = () => { const f = new FormData(); f.set("title", "Approve an invoice"); f.set("notes", "Open the queue, then check the total."); return f; };
const KEPT = { title: "Approve an invoice", notes: "Open the queue, then check the total." };
const redirect = (to: string) => Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;push;${to};307;` });

describe("notes while drafting", () => {
  beforeEach(() => {
    store.clear();
    (globalThis as unknown as { sessionStorage: unknown }).sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  });

  it("are saved before the AI starts and kept when it fails", async () => {
    let during: unknown;
    const r = await keepingNotes("acme.ada", async () => { during = savedNotes("acme.ada"); return { error: "The AI is busy right now." }; })(null, form());
    expect(during).toEqual(KEPT);
    expect(r).toEqual({ error: "The AI is busy right now." });
    expect(savedNotes("acme.ada")).toEqual(KEPT);
    expect(savedNotes("acme.bob")).toBeNull(); // someone else on the same computer
  });

  it("a crash or timeout becomes an error the author can retry from", async () => {
    const r = await keepingNotes("acme.ada", async () => { throw new Error("504"); })(null, form());
    expect(r.error).toMatch(/still here/);
    expect(savedNotes("acme.ada")).toEqual(KEPT);
  });

  it("survive being sent to sign in, and clear once the coach is drafted", async () => {
    const signIn = redirect("/login"), done = redirect("/studio/123?drafted=1");
    await expect(keepingNotes("acme.ada", async () => { throw signIn; })(null, form())).rejects.toBe(signIn);
    expect(savedNotes("acme.ada")).toEqual(KEPT);
    await expect(keepingNotes("acme.ada", async () => { throw done; })(null, form())).rejects.toBe(done);
    expect(savedNotes("acme.ada")).toBeNull();
  });

  it("drafting still works when the browser blocks storage", async () => {
    (globalThis as unknown as { sessionStorage: unknown }).sessionStorage = undefined;
    expect(await keepingNotes("acme.ada", async () => ({}))(null, form())).toEqual({});
  });
});
