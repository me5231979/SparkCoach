// Every text color in the panel must be readable on what it sits on, in light and dark, with and without a brand.
import { readFileSync } from "node:fs";
import { checkBranding, contrast, themeOf, type Branding } from "@spark/core";
import { describe, expect, it } from "vitest";
import { themeVars } from "./theme.ts";

const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const block = (re: RegExp) => Object.fromEntries([...css.match(re)![1]!.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
const light = block(/^:root \{([^}]*)\}/m);
const dark = { ...light, ...block(/prefers-color-scheme: dark\) \{ :root \{([^}]*)\}/) };

/** Resolve a variable the way the browser does, with the brand's own set on the page. */
const color = (vars: Record<string, string>, brand: Record<string, string>, name: string): string => {
  let v = `var(${name})`;
  for (let i = 0; i < 5 && v.startsWith("var("); i++) {
    const [, n, fallback] = v.match(/^var\((--[\w-]+)(?:,\s*(.+))?\)$/)!;
    v = brand[n!] ?? vars[n!] ?? fallback!;
  }
  return /^#[0-9a-f]{3}$/i.test(v) ? "#" + [...v.slice(1)].map((c) => c + c).join("") : v;
};

const BRANDS: [string, Branding][] = [["no brand", {}], ["green", { accent: "#0b6e4f" }], ["navy", { accent: "#0a1a3a", surface: "#eef2ff" }], ["black", { accent: "#000000" }], ["red", { accent: "#b00020", surface: "#fff5f5" }], ["orange", { accent: "#d9730d" }]];

describe("panel colors", () => {
  it.each(BRANDS)("%s: text is readable in light and dark", (_name, b) => {
    expect(checkBranding(b).ok).toBe(true);
    const brand = themeVars(themeOf(b));
    for (const [mode, vars] of [["light", light], ["dark", dark]] as const) {
      const c = (n: string) => color(vars, brand, n);
      for (const on of ["--bg", "--card"]) for (const text of ["--ink", "--muted", "--accent-text", "--good", "--bad", "--warn"])
        expect(contrast(c(text), c(on)), `${mode} ${text} on ${on}`).toBeGreaterThanOrEqual(4.5);
      for (const on of ["--bg", "--card"]) for (const part of ["--edge", "--accent"])
        expect(contrast(c(part), c(on)), `${mode} ${part} on ${on}`).toBeGreaterThanOrEqual(3); // outlines, focus rings, icons
      expect(contrast(c("--accent-ink"), c("--accent")), `${mode} button text`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("boxes to type in and lists to pick from have an outline that can be seen", () => {
    for (const box of [".search input", ".ask input", ".dept select"]) expect(css).toMatch(new RegExp(`\\${box} \\{[^}]*border: 1px solid var\\(--edge\\)`));
  });
  it("buttons use the text color that goes with the accent", () => {
    expect(css).toMatch(/button\.primary \{[^}]*color: var\(--accent-ink\)/);
  });
});
