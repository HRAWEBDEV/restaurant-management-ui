#!/usr/bin/env node
// Pulls the engine's OpenAPI spec into a committed snapshot.
//
// The engine serves its spec at runtime (GET {API_BASE}/v1/doc, mounted in the
// engine's src/v1/api/index.ts), so the UI pulls it and stores it as
// src/api-spec/engine-openapi.json — the contract artifact that codegen
// (npm run api:generate) and code review (git diff) work from.
//
// Spec URL resolution order:
//   1. ENGINE_SPEC_URL env var (full URL, e.g. a spec dump endpoint)
//   2. NEXT_PUBLIC_API_URL from the process env or .env.development
//   3. http://localhost:8080/api (matches src/utils/axios.ts fallback)

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_API_BASE_URL = "http://localhost:8080/api";
const SPEC_PATH = "/v1/doc";
const ENV_FILE = ".env.development";
const SNAPSHOT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "engine-openapi.json",
);

/**
 * Parses a dotenv-style file into a flat object. Handles `KEY=VALUE` lines,
 * `export KEY=VALUE`, quoted values, and `#`/`;` comments.
 */
function parseEnvFile(content) {
  const env = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (line.length === 0 || line.startsWith("#") || line.startsWith(";")) {
      continue;
    }

    const withoutExport = line.replace(/^export\s+/, "");
    const separatorIndex = withoutExport.indexOf("=");

    if (separatorIndex < 1) {
      continue;
    }

    const key = withoutExport.slice(0, separatorIndex).trim();
    let value = withoutExport.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key.length > 0) {
      env[key] = value;
    }
  }

  return env;
}

/**
 * Resolves the full spec URL from (in order) the ENGINE_SPEC_URL override,
 * a NEXT_PUBLIC_API_URL base, or the axios.ts fallback base.
 */
function resolveSpecUrl({ engineSpecUrl, apiBaseUrl } = {}) {
  const specOverride = engineSpecUrl?.trim();

  if (specOverride) {
    if (!/^https?:\/\//.test(specOverride)) {
      throw new Error(
        `ENGINE_SPEC_URL must be a full http(s) URL, got "${specOverride}"`,
      );
    }

    return specOverride;
  }

  const base = (apiBaseUrl ?? DEFAULT_API_BASE_URL).trim().replace(/\/+$/, "");

  if (!/^https?:\/\//.test(base)) {
    throw new Error(
      `API base URL must be a full http(s) URL, got "${apiBaseUrl}"`,
    );
  }

  return `${base}${SPEC_PATH}`;
}

/** Validates a parsed spec document minimally before persisting it. */
function validateSpec(spec) {
  if (
    typeof spec !== "object" ||
    spec === null ||
    Array.isArray(spec) ||
    !("openapi" in spec) ||
    !("paths" in spec)
  ) {
    throw new Error(
      "The response is not an OpenAPI document (missing `openapi`/`paths`).",
    );
  }

  return spec;
}

/** Pretty-prints the spec the way it is committed to the repository. */
function formatSpec(spec) {
  return `${JSON.stringify(spec, null, 2)}\n`;
}

async function fetchSpec(specUrl) {
  let response;

  try {
    response = await fetch(specUrl, { redirect: "follow" });
  } catch (error) {
    throw new Error(
      `Could not reach the engine at ${specUrl}. ` +
        "Start the engine dev server first (`bun run dev` in " +
        "restaurant-management-engine).",
      { cause: error },
    );
  }

  if (!response.ok) {
    throw new Error(
      `The engine responded with ${response.status} ${response.statusText} for ${specUrl}.`,
    );
  }

  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(
      `The engine response for ${specUrl} is not JSON ` +
        "(is a proxy answering instead of the engine?).",
      { cause: error },
    );
  }
}

async function main() {
  let envFile = {};

  try {
    envFile = parseEnvFile(await readFile(path.resolve(ENV_FILE), "utf8"));
  } catch {
    // .env.development is optional; the fallback base URL applies.
  }

  const specUrl = resolveSpecUrl({
    engineSpecUrl: process.env.ENGINE_SPEC_URL,
    apiBaseUrl: process.env.NEXT_PUBLIC_API_URL ?? envFile.NEXT_PUBLIC_API_URL,
  });

  console.log(`Pulling OpenAPI spec from ${specUrl} …`);

  const spec = validateSpec(await fetchSpec(specUrl));
  const specVersion = spec.info?.version ?? "unknown";

  await writeFile(SNAPSHOT_PATH, formatSpec(spec));

  console.log(
    `Wrote ${path.relative(process.cwd(), SNAPSHOT_PATH)} ` +
      `(engine ${specVersion}, ${Object.keys(spec.paths).length} paths).`,
  );
}

// Only auto-run when executed directly (npm run api:pull), not on import (tests).
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  await main();
}

export {
  DEFAULT_API_BASE_URL,
  ENV_FILE,
  SNAPSHOT_PATH,
  SPEC_PATH,
  fetchSpec,
  formatSpec,
  main,
  parseEnvFile,
  resolveSpecUrl,
  validateSpec,
};
