import { describe, expect, it } from "vitest";
import app from "../src/worker/index";

describe("smoke", () => {
  it("responds 200 OK on GET /api/health", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      service: "choremaster",
    });
  });
});
