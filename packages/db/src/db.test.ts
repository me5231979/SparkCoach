// Integration tests on a real Postgres (SPARK_TEST_DATABASE_URL, superuser). The app runs as a NON-superuser role,
// as on Neon, so row-level security applies. Skipped when no test database is configured.
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import demo from "../../../fixtures/processes/demo-change-owner.process.json" with { type: "json" };
import type { Process } from "@spark/core";
import * as A from "./auth.ts";
import { setClient, system, withOrg } from "./client.ts";
import { migrate } from "./migrate.ts";
import * as O from "./orgs.ts";
import * as P from "./processes.ts";
import * as R from "./runs.ts";
import * as I from "./insight.ts";
import { hitLimit } from "./limits.ts";
import { purgeExpiredRecords } from "./retention.ts";

const ADMIN = process.env.SPARK_TEST_DATABASE_URL;
const d = ADMIN ? describe : describe.skip;

d("database", () => {
  let admin: postgres.Sql;
  const dbName = `spark_t_${Date.now()}`;
  let op: A.SessionUser, acme: O.Org, globex: O.Org, acmeAdmin: A.SessionUser, globexAdmin: A.SessionUser;

  beforeAll(async () => {
    admin = postgres(ADMIN!, { max: 1, onnotice: () => undefined });
    await admin.unsafe(`create database ${dbName}`);
    const url = new URL(ADMIN!); url.pathname = `/${dbName}`;
    await migrate(url.toString());
    // The app connects as the SUPERUSER here on purpose: isolation must hold via SET LOCAL ROLE spark_rls.
    setClient(postgres(url.toString(), { max: 3, prepare: false, onnotice: () => undefined }));

    const r = await A.setupPlatform({ orgName: "Matchlight", name: "Op Erator", email: "op@matchlight.test", password: "correct horse battery" });
    if ("error" in r) throw new Error(r.error);
    op = r;
    acme = (await O.createOrg(op.orgId, op.id, "Acme Corp")) as O.Org;
    globex = (await O.createOrg(op.orgId, op.id, "Globex")) as O.Org;
    const inviteAndAccept = async (org: O.Org, email: string) => {
      const inv = await A.createInvite(org.id, op.id, email, ["admin", "author", "manager"]);
      if ("error" in inv) throw new Error(inv.error);
      const u = await A.acceptInvite(inv.token, `Admin of ${org.name}`, "a long password here");
      if ("error" in u) throw new Error(u.error);
      return u;
    };
    acmeAdmin = await inviteAndAccept(acme, "admin@acme.test");
    globexAdmin = await inviteAndAccept(globex, "admin@globex.test");
    await O.setApprovedDomains(acme.id, acmeAdmin.id, ["localhost:4310"]);
  });

  afterAll(async () => {
    setClient(null);
    await admin?.unsafe(`select pg_terminate_backend(pid) from pg_stat_activity where datname = '${dbName}' and pid <> pg_backend_pid()`);
    await admin?.unsafe(`drop database if exists ${dbName}`);
    await admin?.end();
  });

  it("setup runs once", async () => {
    const again = await A.setupPlatform({ orgName: "X", name: "Y", email: "y@x.test", password: "another long one" });
    expect(again).toEqual({ error: "Spark is already set up. Sign in instead." });
  });

  it("signs in with the right password only, and sessions resolve", async () => {
    expect(await A.signIn("ADMIN@acme.test", "wrong password!!")).toBeNull();
    const u = await A.signIn("ADMIN@acme.test", "a long password here");
    expect(u?.org.name).toBe("Acme Corp");
    const s = await A.createSession(u!.orgId, u!.id, "web");
    expect((await A.sessionUser(s.token, "web"))?.email).toBe("admin@acme.test");
    expect(await A.sessionUser(s.token, "ext")).toBeNull(); // kind must match
    await A.endSession(s.token);
    expect(await A.sessionUser(s.token, "web")).toBeNull();
  });

  it("invites are single-use", async () => {
    const inv = await A.createInvite(acme.id, acmeAdmin.id, "learner@acme.test", ["learner"]);
    if ("error" in inv) throw new Error(inv.error);
    expect("error" in (await A.acceptInvite(inv.token, "Lee Learner", "a long password here"))).toBe(false);
    expect(await A.acceptInvite(inv.token, "Lee Again", "a long password here")).toMatchObject({ error: expect.stringMatching(/expired|used/) });
  });

  it("extension sign-in: one-time code, then refresh rotates", async () => {
    const code = await A.createExtCode(acmeAdmin);
    const t = await A.exchangeExtCode(code);
    expect(t?.user.orgId).toBe(acme.id);
    expect(await A.exchangeExtCode(code)).toBeNull();
    const t2 = await A.refreshExt(t!.refresh);
    expect(t2?.token).toBeTruthy();
    expect(await A.refreshExt(t!.refresh)).toBeNull(); // rotated
  });

  it("make → publish → bundle → run → levels → insight", async () => {
    const { id } = await P.createProcess(acme.id, acmeAdmin.id, demo as Process);
    const bad = await P.publish(acme.id, acmeAdmin.id, id, []);
    expect(bad).toMatchObject({ ok: false, errors: [expect.stringMatching(/approved system/)] });
    const pub = await P.publish(acme.id, acmeAdmin.id, id, ["localhost:4310"]);
    expect(pub).toEqual({ ok: true, version: 1 });
    const bundle = await P.publishedBundle(acme.id);
    expect(bundle.map((b) => b.slug)).toEqual(["demo-change-owner"]);

    const steps = (demo as Process).steps.map((s) => ({ id: s.id, type: s.type, ...(s.type === "screen" ? { level: 1 } : {}), outcome: (s.type === "screen" ? "right" : "done") as "right" | "done", seconds: 3, hints: 0 }));
    const run = { runId: crypto.randomUUID(), processId: "demo-change-owner", version: 1, startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), status: "completed" as const, steps };
    const r1 = await R.recordRun(acme.id, acmeAdmin.id, run);
    expect(r1).toMatchObject({ ok: true, ready: false });
    if (!("ok" in r1)) throw new Error();
    expect(r1.levels["demo-change-owner"]!["open-record"]).toEqual({ level: 1, streak: 1 });
    const again = await R.recordRun(acme.id, acmeAdmin.id, run); // idempotent
    if (!("ok" in again)) throw new Error();
    expect(again.levels["demo-change-owner"]!["open-record"]).toEqual({ level: 1, streak: 1 });
    const r2 = await R.recordRun(acme.id, acmeAdmin.id, { ...run, runId: crypto.randomUUID() });
    if (!("ok" in r2)) throw new Error();
    expect(r2.levels["demo-change-owner"]!["open-record"]).toEqual({ level: 2, streak: 0 });

    const table = await I.learnerTable(acme.id);
    expect(table[0]).toMatchObject({ name: "Admin of Acme Corp", process: "Change a record's owner", runs: 2, lastIndependence: 0 });
    expect(await I.totals(acme.id)).toMatchObject({ runs: 2, coaches: 1 });
  });

  it("a skipped step never counts as able alone, keeps its level, and shows in Insight", async () => {
    const before = (await R.levelsFor(acme.id, acmeAdmin.id))["demo-change-owner"]!["submit"];
    const steps = (demo as Process).steps.map((s) => ({ id: s.id, type: s.type, ...(s.type === "screen" ? { level: 4 } : {}), outcome: (s.id === "submit" ? "skipped" : s.type === "screen" ? "right" : "done") as "right" | "done" | "skipped", seconds: 3, hints: 0 }));
    for (let i = 0; i < 2; i++) {
      const now = new Date(Date.now() + 1000 * (i + 1)).toISOString();
      const r = await R.recordRun(acme.id, acmeAdmin.id, { runId: crypto.randomUUID(), processId: "demo-change-owner", version: 1, startedAt: now, finishedAt: now, status: "completed", steps });
      expect(r).toMatchObject({ ok: true, ready: false });
    }
    expect((await R.levelsFor(acme.id, acmeAdmin.id))["demo-change-owner"]!["submit"]).toEqual(before);
    expect((await I.learnerTable(acme.id))[0]).toMatchObject({ ready: false, lastIndependence: 83 });
    expect((await I.mostMissed(acme.id)).find((m) => m.step_id === "submit")).toMatchObject({ misses: 0, skips: 2, total: 2 });
  });

  it("someone part way through when a new version goes live keeps their run and their progress", async () => {
    const coach = (await P.listProcesses(acme.id))[0]!;
    const before = (await R.levelsFor(acme.id, acmeAdmin.id))["demo-change-owner"]!["open-record"]!;
    expect(await P.publish(acme.id, acmeAdmin.id, coach.id, ["localhost:4310"])).toEqual({ ok: true, version: 2 });
    const now = new Date(Date.now() + 5000).toISOString();
    const r = await R.recordRun(acme.id, acmeAdmin.id, { runId: crypto.randomUUID(), processId: "demo-change-owner", version: 1, startedAt: now, finishedAt: now, status: "completed", steps: [{ id: "open-record", type: "screen", level: before.level, outcome: "right", seconds: 3, hints: 0 }] });
    if (!("ok" in r)) throw new Error(r.error);
    expect(r.levels["demo-change-owner"]!["open-record"]).toEqual({ level: before.level, streak: before.streak + 1 });
  });

  it("brand kit: validated colors, .md docs", async () => {
    expect(await O.setBranding(acme.id, acmeAdmin.id, { displayName: "Acme Coach", accent: "#0b6e4f" })).toMatchObject({ ok: true });
    expect(await O.setBranding(acme.id, acmeAdmin.id, { accent: "#ffff00" })).toMatchObject({ error: expect.stringMatching(/hard to read|stand out/) });
    expect(await O.saveBrandDoc(acme.id, acmeAdmin.id, { name: "voice", kind: "voice", body: "# Voice\nWarm and brief." })).toEqual({ ok: true });
    expect(await O.saveBrandDoc(acme.id, acmeAdmin.id, { name: "voice", kind: "voice", body: "# Voice\nWarmer." })).toEqual({ ok: true });
    const docs = await O.listBrandDocs(acme.id);
    expect(docs).toHaveLength(1);
    expect(docs[0]!.body).toContain("Warmer");
    expect((await O.getOrg(acme.id))?.branding.displayName).toBe("Acme Coach");
  });

  it("BYOK: the customer's key is encrypted, never returned, and used before any platform key", async () => {
    process.env.SPARK_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    expect(await O.aiCredentials(acme.id, undefined)).toBeNull();
    expect(await O.aiCredentials(acme.id, "sk-ant-platform")).toBeNull(); // no Managed AI add-on → no platform key
    await O.setPlan(acme.id, op.orgId, op.id, "platform", { managedAi: true });
    expect(await O.aiCredentials(acme.id, "sk-ant-platform")).toMatchObject({ source: "managed" });
    expect(await O.setAiSettings(acme.id, acmeAdmin.id, { key: "not-a-key" })).toMatchObject({ error: expect.any(String) });
    const key = "sk-ant-api03-" + "x".repeat(40);
    expect(await O.setAiSettings(acme.id, acmeAdmin.id, { key, model: "claude-opus-5-5" })).toEqual({ ok: true });
    const creds = await O.aiCredentials(acme.id, "sk-ant-platform");
    expect(creds).toEqual({ apiKey: key, model: "claude-opus-5-5", source: "customer" });
    const raw = await system(async (tx) => (await tx<{ ai_key_enc: string }[]>`select ai_key_enc from orgs where id = ${acme.id}`)[0]!.ai_key_enc);
    expect(raw).not.toContain("xxxx");
    expect((await O.aiSettings(acme.id))?.keyHint).toMatch(/^sk-ant-…xxxx$/);
    expect(await O.aiCredentials(globex.id, "sk-ant-platform")).toBeNull(); // another org never gets Acme's key
    expect(await O.aiCredentials(op.orgId, "sk-ant-platform")).toMatchObject({ source: "managed" }); // the operator's own org
  });

  // ── Tenant isolation: every data route gets a cross-tenant test (CLAUDE.md §4) ──────────────────────────────────
  it("Globex can't see or touch Acme's data", async () => {
    expect(await P.listProcesses(globex.id)).toEqual([]);
    expect(await P.publishedBundle(globex.id)).toEqual([]);
    expect(await O.listBrandDocs(globex.id)).toEqual([]);
    expect(await I.learnerTable(globex.id)).toEqual([]);
    expect((await O.listPeople(globex.id)).map((p) => p.email)).toEqual(["admin@globex.test"]);
    const acmeProc = (await P.listProcesses(acme.id))[0]!;
    expect(await P.getProcess(globex.id, acmeProc.id)).toBeNull();
    expect(await P.saveDraft(globex.id, globexAdmin.id, acmeProc.id, demo as Process)).toEqual({ error: "That coach no longer exists." });
    expect(await P.publish(globex.id, globexAdmin.id, acmeProc.id, ["localhost:4310"])).toMatchObject({ ok: false });
    expect(await O.getOrg(acme.id)).not.toBeNull();
    // A run for Acme's coach recorded under Globex finds nothing.
    expect(await R.recordRun(globex.id, globexAdmin.id, { runId: crypto.randomUUID(), processId: "demo-change-owner", version: 1, startedAt: new Date().toISOString(), status: "completed", steps: [] })).toEqual({ error: "Unknown coach or version." });
  });

  it("the audit log can't be changed or erased by the app", async () => {
    await expect(withOrg(acme.id, (tx) => tx`delete from audit_log`)).rejects.toThrow(/permission denied/);
    await expect(withOrg(acme.id, (tx) => tx`update audit_log set action = 'x'`)).rejects.toThrow(/permission denied/);
  });

  it("app transactions run as a role that cannot bypass RLS", async () => {
    const r = await withOrg(acme.id, async (tx) => (await tx<{ u: string; b: boolean }[]>`select current_user as u, rolbypassrls as b from pg_roles where rolname = current_user`)[0]);
    expect(r).toEqual({ u: "spark_rls", b: false });
  });

  it("RLS blocks raw cross-org writes even if app code forgets a filter", async () => {
    await expect(withOrg(globex.id, (tx) => tx`insert into brand_docs (org_id, name, kind, body) values (${acme.id}, 'x.md', 'style', 'x')`)).rejects.toThrow(/row-level security/);
    const n = await withOrg(globex.id, async (tx) => (await tx`update processes set title = 'pwned' returning id`).length);
    expect(n).toBe(0);
    const seen = await withOrg(globex.id, async (tx) => (await tx`select id from orgs`).length);
    expect(seen).toBe(1);
    // No org context at all: nothing is visible.
    expect(await system(async () => 1)).toBe(1);
    const none = await (await import("./client.ts")).db().begin(async (tx) => { await tx`set local role spark_rls`; return (await tx`select id from processes`).length; });
    expect(none).toBe(0);
  });

  it("rate limits are shared in Postgres and keyed independently", async () => {
    const key = `test:${crypto.randomUUID()}`;
    expect(await hitLimit(key, 2, 60_000)).toBe(false);
    expect(await hitLimit(key, 2, 60_000)).toBe(false);
    expect(await hitLimit(key, 2, 60_000)).toBe(true);
    expect(await hitLimit(`${key}:other`, 2, 60_000)).toBe(false);
    const seen = await withOrg(acme.id, async (tx) => (await tx`select id from rate_limit_hits`).length);
    expect(seen).toBe(0);
  });

  it("retention deletes runs older than the org setting", async () => {
    const proc = (await P.listProcesses(acme.id))[0]!;
    const oldId = crypto.randomUUID();
    await system((tx) => tx`insert into runs (id, org_id, user_id, process_id, version, started_at, finished_at, status, independence, misses)
      values (${oldId}, ${acme.id}, ${acmeAdmin.id}, ${proc.id}, 1, now() - interval '400 days', now() - interval '400 days', 'completed', 0, 0)`);
    await system((tx) => tx`update orgs set retention_days = 365 where id = ${acme.id}`);
    const before = (await I.totals(acme.id)).runs;
    const purged = await purgeExpiredRecords();
    expect(purged.runs).toBeGreaterThanOrEqual(1);
    expect((await I.totals(acme.id)).runs).toBe(before - 1);
    const still = await withOrg(acme.id, async (tx) => (await tx`select id from runs where id = ${oldId}`).length);
    expect(still).toBe(0);
  });
});
