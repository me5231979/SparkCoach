// Step ids in the editor. Learners' progress is stored under each step's id, so an id must never change once a coach
// is published. Until then, placeholder ids (step-3, first-step) take the step's title.
import type { Process } from "@spark/core";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** Placeholder id → the id made from the step's title. */
export function titleIds(p: Process): Map<string, string> {
  const taken = new Set(p.steps.map((s) => s.id));
  const names = new Map<string, string>();
  for (const s of p.steps) {
    if (!/^(step-\d+x*|first-step)$/.test(s.id) || !slug(s.title)) continue;
    let id = slug(s.title), n = 2;
    while (taken.has(id)) id = `${slug(s.title)}-${n++}`;
    taken.delete(s.id); taken.add(id); names.set(s.id, id);
  }
  return names;
}

/**
 * An id for a new step. It is never one that was used before, even by a step that has since been deleted: learners'
 * progress is kept under the id, and a new step must not take over an old one's.
 */
export function newStepId(p: Process, now = Date.now()): string {
  let n = now;
  while (p.steps.some((s) => s.id === `step-${n}`)) n += 1;
  return `step-${n}`;
}

/** Rename steps and every reference to them. */
export function renameSteps(p: Process, names: Map<string, string>): Process {
  if (!names.size) return p;
  const r = (id?: string) => (id && names.get(id)) || id;
  return {
    ...p,
    steps: p.steps.map((s) => ({ ...s, id: r(s.id)! })),
    ...(p.callouts ? { callouts: p.callouts.map((c) => ({ ...c, when: { ...c.when, ...(c.when.step ? { step: r(c.when.step)! } : {}), ...(c.when.afterStep ? { afterStep: r(c.when.afterStep)! } : {}) } })) } : {}),
    ...(p.reminders ? { reminders: p.reminders.map((m) => ({ ...m, afterStep: r(m.afterStep)! })) } : {}),
  };
}
