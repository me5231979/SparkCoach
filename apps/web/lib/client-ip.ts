/** Client IP as seen by the platform proxy. First X-Forwarded-For hop, then X-Real-IP. */
export function clientIp(h: { get(name: string): string | null }): string {
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded.slice(0, 128);
  const real = h.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 128);
  return "unknown";
}
