import { describe, expect, it } from "vitest";
import { clientIp } from "./client-ip.ts";

const headers = (init: Record<string, string>) => ({ get: (n: string) => init[n] ?? null });

describe("clientIp", () => {
  it("uses the first X-Forwarded-For hop", () => {
    expect(clientIp(headers({ "x-forwarded-for": " 203.0.113.9, 10.0.0.1 " }))).toBe("203.0.113.9");
  });
  it("falls back to X-Real-IP, then unknown", () => {
    expect(clientIp(headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientIp(headers({}))).toBe("unknown");
  });
});
