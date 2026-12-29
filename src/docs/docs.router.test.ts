import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";

describe("GET /docs", () => {
  it.each(["/docs", "/docs/"])(
    "answers %s with the Swagger UI page, without a session",
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(200);
      expect(res.type).toBe("text/html");
      expect(res.text).toContain('href="/docs/swagger-ui.css"');
      expect(res.text).toContain('src="/docs/swagger-ui-bundle.js"');
      expect(res.text).toContain('url: "/docs/openapi.yaml"');
    },
  );

  it.each(["/docs/swagger-ui.css", "/docs/swagger-ui-bundle.js"])(
    "serves the page asset %s",
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(200);
    },
  );

  it.each(["/docs/other", "/docs/index.html", "/docs/package.json"])(
    "answers %s like any unknown path",
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: "Route not found" });
    },
  );
});

describe("GET /docs/openapi.yaml", () => {
  it("returns the description file byte for byte", async () => {
    const res = await request(app)
      .get("/docs/openapi.yaml")
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => callback(null, Buffer.concat(chunks)));
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(readFileSync("docs/openapi.yaml"));
  });
});
