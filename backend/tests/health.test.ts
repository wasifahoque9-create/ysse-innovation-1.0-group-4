import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../src/app";

describe("Health & Core App Endpoints", () => {
  it("GET /api/v1/health returns 200 and health payload", async () => {
    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe("LearnX Intelligence API is healthy");
    expect(typeof res.body.timestamp).toBe("string");
  });

  it("GET / returns 200 and API running message", async () => {
    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: "LearnX Intelligence API is running",
    });
  });

  it("GET /non-existent-route returns 404 JSON error", async () => {
    const res = await request(app).get("/api/v1/non-existent");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: "Route not found",
    });
  });

  it("allows configured CORS origin and rejects unauthorized browser origins", async () => {
    const allowed = await request(app)
      .get("/api/v1/health")
      .set("Origin", "http://localhost:3000");

    expect(allowed.status).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );

    const rejected = await request(app)
      .get("/api/v1/health")
      .set("Origin", "https://unauthorized-origin.example");

    expect(rejected.status).toBe(403);
    expect(rejected.body.success).toBe(false);
  });
});
