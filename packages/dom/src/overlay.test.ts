// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { OVERLAY_TAG, Overlay } from "./overlay.ts";

describe("Overlay", () => {
  it("shows a spotlight in a closed shadow root and hides it", () => {
    document.body.innerHTML = `<button>Save</button>`;
    const o = new Overlay();
    const btn = document.querySelector("button")!;
    o.show(btn, "Step 1", "Click Save", true);
    const host = document.querySelector(OVERLAY_TAG)!;
    expect(host).not.toBeNull();
    expect(host.shadowRoot).toBeNull(); // closed: page scripts can't reach in
    expect(o.state).toMatchObject({ target: btn, on: true, spotlight: true });
    o.hide();
    expect(o.state.on).toBe(false);
    o.destroy();
    expect(document.querySelector(OVERLAY_TAG)).toBeNull();
  });
  it("moves its bubble out of the way of the field someone is using", () => {
    document.body.innerHTML = `<button>Save</button><input><input>`;
    const [save, under, away] = [...document.querySelectorAll("button, input")] as HTMLElement[];
    const place = (el: HTMLElement, top: number) => { el.getBoundingClientRect = () => ({ x: 40, y: top, left: 40, top, right: 160, bottom: top + 30, width: 120, height: 30 }) as DOMRect; };
    place(save!, 100); place(under!, 150); place(away!, 400);
    const o = new Overlay();
    o.show(save!, "Step 1", "Click Save", true);
    const tip = (o as unknown as { tip: HTMLElement }).tip, again = () => window.dispatchEvent(new Event("resize"));
    expect(tip.classList.contains("on")).toBe(true);
    under!.focus(); again();
    expect(tip.classList.contains("on")).toBe(false);
    away!.focus(); again();
    expect(tip.classList.contains("on")).toBe(true);
    o.destroy();
  });
});
