import { compileErrors, parse, validate } from "@readme/openapi-parser";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";

const OPENAPI_FILE = "docs/openapi.yaml";

// The docs routes serve the description itself and are not described in it.
const UNDESCRIBED_PREFIXES = ["/docs"];

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"] as const;

// A mounted router is a function with properties, so functions count too.
function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    (typeof value === "object" && value !== null) || typeof value === "function"
  );
}

function stackOf(router: unknown): unknown[] {
  return isRecord(router) && Array.isArray(router["stack"])
    ? router["stack"]
    : [];
}

// Express 5 has no public API to list routes, so this walks the router stack:
// a layer with `route` is an endpoint; a layer whose handle has a `stack` is a
// mounted router, and `rawPath` is the path it is mounted at.
function collectRoutes(router: unknown, prefix: string): string[] {
  return stackOf(router).flatMap((layer) => {
    if (!isRecord(layer)) {
      return [];
    }
    const route = layer["route"];
    if (isRecord(route) && typeof route["path"] === "string") {
      const path = `${prefix}${route["path"]}`.replace(/(.)\/$/, "$1");
      const methods = isRecord(route["methods"])
        ? Object.keys(route["methods"]).filter((m) => m !== "_all")
        : [];
      return methods.map((method) => `${method.toUpperCase()} ${path}`);
    }
    const handle = layer["handle"];
    const mountPath = layer["rawPath"];
    if (stackOf(handle).length > 0 && typeof mountPath === "string") {
      return collectRoutes(handle, `${prefix}${mountPath}`.replace(/\/$/, ""));
    }
    return [];
  });
}

function codeEndpoints(): string[] {
  return collectRoutes(app.router, "")
    .filter((endpoint) => {
      const path = endpoint.split(" ")[1] ?? "";
      return !UNDESCRIBED_PREFIXES.some(
        (prefix) => path === prefix || path.startsWith(`${prefix}/`),
      );
    })
    .map((endpoint) => endpoint.replace(/:(\w+)/g, "{$1}"))
    .sort();
}

async function describedEndpoints(): Promise<string[]> {
  const api = await parse(OPENAPI_FILE);
  return Object.entries(api.paths ?? {})
    .flatMap(([path, item]) =>
      HTTP_METHODS.filter((method) => isRecord(item) && method in item).map(
        (method) => `${method.toUpperCase()} ${path}`,
      ),
    )
    .sort();
}

describe("docs/openapi.yaml", () => {
  it("is a valid OpenAPI document", async () => {
    const result = await validate(OPENAPI_FILE);

    expect(result.valid, result.valid ? "" : compileErrors(result)).toBe(true);
  });

  it("finds the endpoints of the app", () => {
    // Guards the stack walk: if Express changes its internals, this fails
    // instead of the comparison below passing with two empty lists.
    expect(codeEndpoints()).toContain("GET /media/{id}");
  });

  it("describes exactly the endpoints of the app", async () => {
    const inCode = codeEndpoints();
    const described = await describedEndpoints();

    expect({
      missingInDescription: inCode.filter((e) => !described.includes(e)),
      missingInCode: described.filter((e) => !inCode.includes(e)),
    }).toEqual({ missingInDescription: [], missingInCode: [] });
  });
});
