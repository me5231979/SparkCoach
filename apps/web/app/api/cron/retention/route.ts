// Daily retention job. Vercel Cron sends Authorization: Bearer $CRON_SECRET.
import { purgeExpiredRecords } from "@spark/db";
import { fail, json } from "../../../../lib/api";
import { safeEqual } from "../../../../lib/safe-equal";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return fail("Cron is not configured.", 503);
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!safeEqual(token, secret)) return fail("Unauthorized.", 401);
  return json({ ok: true, ...(await purgeExpiredRecords()) });
}
