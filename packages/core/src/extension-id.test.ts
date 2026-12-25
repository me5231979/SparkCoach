import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { EXTENSION_ID, EXTENSION_KEY } from "./extension-id.ts";

it("the extension id is the one Chrome derives from the manifest key", () => {
  const hex = createHash("sha256").update(Buffer.from(EXTENSION_KEY, "base64")).digest("hex").slice(0, 32);
  expect([...hex].map((h) => String.fromCharCode(97 + parseInt(h, 16))).join("")).toBe(EXTENSION_ID);
});
