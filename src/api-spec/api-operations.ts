// Type-level accessors into the generated OpenAPI definitions
// (src/api/generated/api.d.ts, produced by `npm run api:generate`).
//
// Service type aliases are re-pointed onto these so the engine's OpenAPI
// document is the single source of truth for request/response shapes; the
// hand-written zod schemas stay as the runtime validation layer and are
// locked to the generated shapes by src/api-spec/contract-checks.ts.
//
// The engine registers no reusable components (every operation inlines its
// schemas), so the accessors read from `operations`, not `components`.

import type { operations } from "@/api/generated/api";

type ApiOperation = keyof operations;

/**
 * The `application/json` body of a successful response, e.g.
 * `ApiJsonResponse<"getWorkspaces">`. An operation whose success status
 * differs from 200 passes its status explicitly, e.g.
 * `ApiJsonResponse<"createWorkspace", 201>`.
 */
type ApiJsonResponse<Op extends ApiOperation, Status extends number = 200> =
  operations[Op]["responses"] extends { [K in Status]: infer Response }
    ? Response extends {
        content: { "application/json": infer Json };
      }
      ? Json
      : never
    : never;

/**
 * The `application/json` request body of an operation, e.g.
 * `ApiRequestBody<"updateWorkspace">`. `never` when the operation takes no
 * JSON body (path parameters and multipart bodies are out of scope here).
 */
type ApiRequestBody<Op extends ApiOperation> = operations[Op]["requestBody"] extends {
  content: { "application/json": infer Body };
}
  ? Body
  : never;

/** The path parameters of an operation, e.g. `ApiPathParams<"acceptInvite">`. */
type ApiPathParams<Op extends ApiOperation> = operations[Op]["parameters"]["path"];

export type { ApiJsonResponse, ApiOperation, ApiPathParams, ApiRequestBody };
