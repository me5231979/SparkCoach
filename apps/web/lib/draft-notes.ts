// Keeps an author's notes safe while the AI drafts. They are saved in this browser tab first, so a failed draft, a
// timeout, a reload or an ended session doesn't lose them. A finished draft clears them.
type Result = { error?: string };
type Saved = { title: string; notes: string };
const key = (owner: string) => `spark.draft-notes.${owner}`;
const storage = <T>(use: (s: Storage) => T): T | null => { try { return use(sessionStorage); } catch { return null; } };

export const savedNotes = (owner: string): Saved | null => storage((s) => JSON.parse(s.getItem(key(owner)) ?? "null") as Saved | null);

/** Wrap the drafting action: save first, and turn a crash or timeout into an error the author can retry from. */
export const keepingNotes = (owner: string, draft: (prev: Result | null, form: FormData) => Promise<Result>) => async (prev: Result | null, form: FormData): Promise<Result> => {
  storage((s) => s.setItem(key(owner), JSON.stringify({ title: String(form.get("title") ?? ""), notes: String(form.get("notes") ?? "") } satisfies Saved)));
  try {
    return await draft(prev, form);
  } catch (e) {
    // Next.js signals a redirect by throwing: to the new coach when the draft worked, or to sign-in.
    const digest = String((e as { digest?: unknown } | null)?.digest ?? "");
    if (digest.includes("drafted=1")) storage((s) => s.removeItem(key(owner)));
    if (digest.startsWith("NEXT_")) throw e;
    return { error: "Drafting stopped before it finished. Your notes and files are still here. Try again. If it keeps happening, reload the page." };
  }
};
