/** Where to go after sign-in: a path on this site, or home. Parsed the way a browser does, so "/\evil.com" can't slip out. */
export function safeNext(n: unknown): string {
  if (typeof n !== "string" || !n.startsWith("/")) return "/";
  try {
    const u = new URL(n, "https://spark.invalid"), path = u.pathname + u.search + u.hash;
    return u.origin === "https://spark.invalid" && !path.startsWith("//") ? path : "/";
  } catch { return "/"; }
}
