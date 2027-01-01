// The company's colors as CSS variables. Light mode uses them as saved. Dark mode keeps the panel's own dark
// background and text, and uses a lighter shade of the accent. styles.css picks the set.
import { accentText, darkAccent, type Theme } from "@spark/core";

export const themeVars = (t: Theme): Record<string, string> => ({
  "--brand-accent": t.accent, "--brand-accent-ink": t.accentInk, "--brand-surface": t.surface, "--brand-accent-dark": darkAccent(t.accent),
  "--brand-accent-text": accentText(t.accent, t.surface),
});
