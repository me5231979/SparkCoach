// Which pages the coach may work on. No imports, so the content script stays small.

/** Exact host match against approved systems (no wildcards). */
export const hostAllowed = (host: string, systems: string[]) => systems.some((s) => s.toLowerCase() === host.toLowerCase());

/** Chrome match pattern for an approved host (keeps the port, e.g. localhost:4310). */
export const patternFor = (h: string) => {
  const host = h.split(":")[0]!;
  return `${host === "localhost" || /^127\./.test(host) ? "http" : "https"}://${h}/*`;
};
