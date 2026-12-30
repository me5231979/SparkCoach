// Daily cleanup: drop training records past each org's retention_days, plus expired sessions and old rate-limit rows.
import { system } from "./client.ts";

export async function purgeExpiredRecords(): Promise<{ runs: number; sessions: number; rateLimits: number }> {
  return system(async (tx) => {
    const runs = await tx`
      delete from runs r
      using orgs o
      where r.org_id = o.id
        and coalesce(r.finished_at, r.started_at) < now() - make_interval(days => o.retention_days)
      returning r.id`;
    const sessions = await tx`delete from sessions where expires_at < now() returning id`;
    const rateLimits = await tx`delete from rate_limit_hits where at < now() - interval '2 days' returning id`;
    await tx`delete from ext_codes where expires_at < now() - interval '1 day'`;
    await tx`delete from invites where expires_at < now() - interval '30 days'`;
    return { runs: runs.length, sessions: sessions.length, rateLimits: rateLimits.length };
  });
}
