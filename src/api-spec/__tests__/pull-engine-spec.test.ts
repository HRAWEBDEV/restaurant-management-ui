import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_API_BASE_URL,
  SPEC_PATH,
  fetchSpec,
  formatSpec,
  parseEnvFile,
  resolveSpecUrl,
  validateSpec,
} from "../pull-engine-spec.mjs";

const SPEC = {
  openapi: "3.0.0",
  info: { title: "restaurant-manager-api", version: "0.4.0" },
  paths: { "/api/v1/workspaces": { get: {} } },
};

describe("parseEnvFile", () => {
  it("parses KEY=VALUE lines and ignores comments and blanks", () => {
    const content = [
      "# comment",
      "; another comment",
      "",
      "NEXT_PUBLIC_API_URL=http://localhost:8080/api",
      'NEXT_PUBLIC_STATIC_URL="http://localhost:8080/static"',
      "BROKEN LINE",
      "=novalue",
    ].join("\n");

    expect(parseEnvFile(content)).toEqual({
      NEXT_PUBLIC_API_URL: "http://localhost:8080/api",
      NEXT_PUBLIC_STATIC_URL: "http://localhost:8080/static",
    });
  });

  it("handles exported keys and single quotes", () => {
    expect(parseEnvFile("export KEY='value'")).toEqual({ KEY: "value" });
  });
});

describe("resolveSpecUrl", () => {
  it("prefers the ENGINE_SPEC_URL override verbatim", () => {
    expect(
      resolveSpecUrl({
        engineSpecUrl: "https://engine.example/some/spec.json",
        apiBaseUrl: "http://localhost:8080/api",
      }),
    ).toBe("https://engine.example/some/spec.json");
  });

  it("rejects a relative ENGINE_SPEC_URL override", () => {
    expect(() => resolveSpecUrl({ engineSpecUrl: "/v1/doc" })).toThrow(
      "ENGINE_SPEC_URL",
    );
  });

  it("joins the API base URL with the spec path", () => {
    expect(
      resolveSpecUrl({ apiBaseUrl: "http://localhost:8080/api" }),
    ).toBe("http://localhost:8080/api/v1/doc");
  });

  it("strips a trailing slash from the API base URL", () => {
    expect(resolveSpecUrl({ apiBaseUrl: "http://localhost:8080/api/" })).toBe(
      "http://localhost:8080/api/v1/doc",
    );
  });

  it("falls back to the axios.ts base URL", () => {
    expect(resolveSpecUrl()).toBe(`${DEFAULT_API_BASE_URL}${SPEC_PATH}`);
  });

  it("rejects a non-http API base URL", () => {
    expect(() => resolveSpecUrl({ apiBaseUrl: "localhost:8080" })).toThrow(
      "API base URL",
    );
  });
});

describe("validateSpec", () => {
  it("accepts an OpenAPI document", () => {
    expect(validateSpec(SPEC)).toBe(SPEC);
  });

  it("rejects JSON that is not an OpenAPI document", () => {
    expect(() => validateSpec({ hello: "world" })).toThrow("not an OpenAPI");
    expect(() => validateSpec(null)).toThrow("not an OpenAPI");
    expect(() => validateSpec([SPEC])).toThrow("not an OpenAPI");
  });
});

describe("formatSpec", () => {
  it("pretty-prints with two spaces and a trailing newline", () => {
    expect(formatSpec({ a: 1 })).toBe('{\n  "a": 1\n}\n');
  });
});

describe("fetchSpec", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the parsed spec document", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(SPEC), { status: 200 })),
    );

    await expect(fetchSpec("http://localhost:8080/api/v1/doc")).resolves.toEqual(
      SPEC,
    );
  });

  it("reports a helpful error when the engine is not running", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("connection refused");
      }),
    );

    await expect(fetchSpec("http://localhost:8080/api/v1/doc")).rejects.toThrow(
      /Could not reach the engine[\s\S]*bun run dev/,
    );
  });

  it("reports the status for a non-2xx response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () => new Response("nope", { status: 500, statusText: "Internal" }),
      ),
    );

    await expect(fetchSpec("http://localhost:8080/api/v1/doc")).rejects.toThrow(
      "500",
    );
  });

  it("reports a helpful error for a non-JSON response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>proxy</html>", { status: 200 })),
    );

    await expect(fetchSpec("http://localhost:8080/api/v1/doc")).rejects.toThrow(
      "not JSON",
    );
  });
});
