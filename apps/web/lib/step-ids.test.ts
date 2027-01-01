import type { Process } from "@spark/core";
import { describe, expect, it } from "vitest";
import { newStepId, renameSteps, titleIds } from "./step-ids.ts";

const step = (id: string, title: string) => ({ id, type: "checkpoint" as const, title, instruction: "Do it.", confirm: "Done" });
const p: Process = {
  id: "c", title: "Coach", goal: "Do it.", systems: ["hr.acme.test"],
  steps: [step("first-step", "Open the record"), step("step-2", "Save it"), step("step-3", "Save it"), step("tell-them", "Tell the owner")],
  callouts: [{ id: "r1", kind: "rule", say: "Check first.", when: { step: "step-2" } }],
  reminders: [{ id: "m1", afterStep: "step-3", delay: "1d", say: "Follow up." }],
  recap: { summary: "Done." },
};

describe("step ids", () => {
  it("placeholders take the step's title, and rules and reminders follow", () => {
    const out = renameSteps(p, titleIds(p));
    expect(out.steps.map((s) => s.id)).toEqual(["open-the-record", "save-it", "save-it-2", "tell-them"]);
    expect(out.callouts![0]!.when.step).toBe("save-it");
    expect(out.reminders![0]!.afterStep).toBe("save-it-2");
  });

  it("a new step never gets the id of one that was deleted", () => {
    const first = newStepId(p, 1000), grown = { ...p, steps: [...p.steps, step(first, "New step")] };
    const next = newStepId({ ...grown, steps: grown.steps.filter((s) => s.id !== first) }, 2000);
    expect(next).not.toBe(first);
    expect(newStepId(grown, 1000)).not.toBe(first); // two in the same moment
    expect(titleIds({ ...p, steps: [step(first, "Ask for approval")] }).get(first)).toBe("ask-for-approval"); // still a placeholder until published
  });

  it("ids that went live stay put when the author retitles a step and publishes again", () => {
    const names = titleIds(p);
    const live = renameSteps(p, names);
    // What the editor holds afterwards, including an edit made while the publish was running.
    const edited: Process = { ...p, steps: p.steps.map((s, i) => (i ? s : { ...s, title: "Find the record" })) };
    const kept = renameSteps(edited, names);
    expect(kept.steps.map((s) => s.id)).toEqual(live.steps.map((s) => s.id));
    expect(titleIds(kept).size).toBe(0);
  });
});
