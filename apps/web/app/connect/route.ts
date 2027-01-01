// Extension sign-in (chrome.identity.launchWebAuthFlow): signed-in user → one-time code → redirect to the
// extension's chromiumapp.org URL. Not signed in → sign in first, then come back here.
import { EXTENSION_ID } from "@spark/core";
import { createExtCode } from "@spark/db";
import { currentUser } from "../../lib/session";

/** The Spark extension, plus any ids in SPARK_EXTENSION_IDS (e.g. the Chrome Web Store copy). Nothing else can ask for a code. */
const allowed = (id: string) => [EXTENSION_ID, ...(process.env.SPARK_EXTENSION_IDS ?? "").split(",").map((s) => s.trim())].includes(id);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const redirectUri = url.searchParams.get("redirect_uri") ?? "";
  const user0 = redirectUri ? null : await currentUser();
  if (!redirectUri) {
    // Manual fallback (e.g. when a company's policy blocks the sign-in pop-up): show a one-time code to paste.
    if (!user0) return Response.redirect(new URL(`/login?next=${encodeURIComponent("/connect")}`, req.url), 303);
    const code = await createExtCode(user0);
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your sign-in code · Spark</title></head>
<body style="font:15px/1.5 system-ui;color:#14161c;max-width:520px;margin:64px auto;padding:0 16px"><main><h1>Your sign-in code</h1>
<p>Paste this into the extension under <b>Have a sign-in code?</b> It works once, for 2 minutes. If it runs out, <a href="/connect" style="color:#3b5bdb">get a new code</a>.</p>
<label for="code" style="font-weight:600;font-size:13px">Sign-in code</label>
<input id="code" readonly value="${esc(code)}" style="box-sizing:border-box;width:100%;padding:10px;margin-top:4px;border:1px solid #7d8292;border-radius:8px;font:14px monospace" onclick="this.select()"></main></body></html>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  const m = redirectUri.match(/^https:\/\/([a-p]{32})\.chromiumapp\.org\/$/);
  if (!m || !allowed(m[1]!)) return new Response("This isn't the current Spark extension. Ask your Spark admin for the latest copy.", { status: 400 });
  const user = await currentUser();
  if (!user) return Response.redirect(new URL(`/login?next=${encodeURIComponent(url.pathname + url.search)}`, req.url), 303);
  const code = await createExtCode(user);
  return Response.redirect(`${redirectUri}?code=${encodeURIComponent(code)}`, 303);
}
