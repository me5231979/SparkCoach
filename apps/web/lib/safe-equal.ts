import { createHash, timingSafeEqual } from "node:crypto";

/** Constant-time compare for secrets of any length (hashes first so length is not leaked). */
export function safeEqual(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}
