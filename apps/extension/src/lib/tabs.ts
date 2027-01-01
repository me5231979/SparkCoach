// Which tab is being coached. The learner works in one tab at a time, so only that one may say a step was done or that
// its button is missing. Another open copy of the system stands down until the learner goes to it.
export type Front = { id: number; windowId: number };

/**
 * `front`: the tabs in front in their windows that are on one of the run's systems. The one in the window being used
 * comes first, then the one already being coached.
 */
export function pickTab(front: Front[], coached: number | undefined, usedWindow: number | undefined): number | undefined {
  return (front.find((t) => t.windowId === usedWindow) ?? front.find((t) => t.id === coached) ?? front[0])?.id;
}
