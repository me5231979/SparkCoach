import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "./csp.ts";

describe("contentSecurityPolicy", () => {
  it("puts the request nonce on script-src and keeps frame-ancestors", () => {
    const csp = contentSecurityPolicy("abc123", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("media-src 'self' blob:");
    expect(csp).toContain("https://*.blob.vercel-storage.com");
    expect(csp).not.toContain("unsafe-eval");
  });
  it("allows unsafe-eval only in development", () => {
    expect(contentSecurityPolicy("n", true)).toContain("'unsafe-eval'");
  });
});
