// @vitest-environment jsdom
// The page script and the run together: a step the learner has done must always lead somewhere.
import type { Levels, Process, ScreenStep } from "@spark/core";
import { beforeEach, describe, expect, it } from "vitest";
import type { ContentMsg, WorkerMsg } from "./lib/messages.ts";
import * as R from "./lib/run.ts";

const screen = (id: string, title: string, label: string): ScreenStep => ({
  id, type: "screen", title, instruction: `Fill in ${label}.`, why: `${title} matters.`, expect: `${label} is filled in.`,
  target: { label }, check: { type: "fieldValue", target: { label }, notEmpty: true },
});
const p: Process = {
  id: "demo", title: "Demo", goal: "Do it.", systems: [location.host],
  steps: [screen("date", "Set the date", "Start date"), screen("reason", "Give a reason", "Reason")],
  recap: { summary: "Done." },
};

let run: R.Run;
let levels: Levels;
let toPage: (m: WorkerMsg, sender: { id: string }) => void;
const push = () => toPage({ t: "view", view: R.viewFor(run, p) }, { id: "ext" });
/** The worker's side of the conversation, as in background.ts. */
const worker = async (m: ContentMsg) => {
  if (m.t === "hello") return { view: null };
  if (run.status !== "active" || R.stepOf(run, p)?.id !== m.stepId) return;
  if (m.t === "passed") levels = R.passed(run, p, levels).levels;
  if (m.t === "target") run.targetFound = m.found;
  push();
};
const settle = () => new Promise((r) => setTimeout(r, 250));
const type = (id: string, v: string) => {
  const el = document.getElementById(id) as HTMLInputElement;
  el.value = v; el.dispatchEvent(new Event("input", { bubbles: true }));
};
const start = (level: 1 | 2 | 3 | 4) => { levels = { demo: { date: { level, streak: 0 }, reason: { level, streak: 0 } } }; run = R.newRun(p, levels); push(); };

describe("a step never leaves the learner stuck", async () => {
  (globalThis as unknown as { chrome: unknown }).chrome = {
    runtime: { id: "ext", sendMessage: worker, onMessage: { addListener: (f: typeof toPage) => { toPage = f; } } },
  };
  await import("./content.ts");
  beforeEach(() => { document.body.innerHTML = `<label>Start date <input id="date"></label><label>Reason <input id="reason"></label>`; });

  it("Prompt: doing the step before answering still counts once the questions are done", async () => {
    start(2);
    expect(run.phase).toBe("prompt");
    type("date", "2031-07-04"); await settle();
    expect(run).toMatchObject({ index: 0, phase: "prompt" });
    while (run.phase === "prompt") { R.pick(run, run.questions[run.qi]!.answer); levels = R.next(run, p, levels).levels; }
    push(); await settle();
    expect(run.index).toBe(1);
  });

  it("Guide: asking for less help during the questions doesn't lose the finished step", async () => {
    start(1);
    type("date", "2031-07-04"); await settle();
    expect(run.phase).toBe("check");
    levels = R.lessHelp(run, p, levels);
    push(); await settle();
    expect(run.index).toBe(1);
  });

  it("Try again checks the page and looks for the target afresh", async () => {
    start(4);
    await settle();
    expect(run).toMatchObject({ index: 0, phase: "do", targetFound: true });
    // Filled in by the page itself, with nothing for the coach to notice.
    (document.getElementById("date") as HTMLInputElement).value = "2031-07-04";
    await settle();
    expect(run.index).toBe(0);
    R.tryAgain(run); push(); await settle();
    expect(run.index).toBe(1);
  });

  it("Skip moves on when the page never shows the step as done", async () => {
    start(4);
    await settle();
    levels = R.skip(run, p, levels).levels; push(); await settle();
    expect(run).toMatchObject({ index: 1, status: "active", targetFound: true });
    expect(run.results[0]).toMatchObject({ id: "date", outcome: "skipped" });
  });
});
