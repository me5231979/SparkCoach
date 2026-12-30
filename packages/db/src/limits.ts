// Sliding-window rate limits stored in Postgres so every server instance shares the same counters.
import { sha256 } from "./auth.ts";
import { system } from "./client.ts";

/** True when this key has already used `max` hits in the window. Records a hit when the request is allowed. */
export async function hitLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const keyHash = sha256(key);
  const since = new Date(Date.now() - windowMs);
  return system(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${keyHash}))`;
    await tx`delete from rate_limit_hits where key_hash = ${keyHash} and at < ${since}`;
    const n = (await tx<{ n: number }[]>`select count(*)::int as n from rate_limit_hits where key_hash = ${keyHash}`)[0]?.n ?? 0;
    if (n >= max) return true;
    await tx`insert into rate_limit_hits (key_hash) values (${keyHash})`;
    return false;
  });
}
