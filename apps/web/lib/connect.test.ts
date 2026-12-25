import { EXTENSION_ID } from "@spark/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "t" }) }) }));
vi.mock("next/navigation", () => ({ redirect: () => undefined }));
vi.mock("@spark/db", () => ({ sessionUser: async () => ({ id: "u", orgId: "o", roles: ["learner"] }), getOrg: async () => null, createExtCode: async () => "one-time" }));

describe("extension sign-in", async () => {
  const { GET } = await import("../app/connect/route.ts");
  const OTHER = "b".repeat(32), STORE = "c".repeat(32);
  const connect = (id: string) => GET(new Request(`https://spark.test/connect?redirect_uri=${encodeURIComponent(`https://${id}.chromiumapp.org/`)}`));
  beforeEach(() => { delete process.env.SPARK_EXTENSION_IDS; });

  it("signs in the Spark extension with nothing set", async () => {
    const r = await connect(EXTENSION_ID);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe(`https://${EXTENSION_ID}.chromiumapp.org/?code=one-time`);
  });

  it("refuses any other extension when the setting is missing or blank", async () => {
    expect((await connect(OTHER)).status).toBe(400);
    process.env.SPARK_EXTENSION_IDS = " , ";
    expect((await connect(OTHER)).status).toBe(400);
  });

  it("the setting adds ids and never locks out the Spark extension", async () => {
    process.env.SPARK_EXTENSION_IDS = `${STORE}, `;
    expect((await connect(STORE)).status).toBe(303);
    expect((await connect(EXTENSION_ID)).status).toBe(303);
    expect((await connect(OTHER)).status).toBe(400);
  });

  it("still shows a code to paste when no extension asked", async () => {
    const r = await GET(new Request("https://spark.test/connect"));
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('value="one-time"');
  });
});
