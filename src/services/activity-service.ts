import { isAxiosError } from "axios";
import { z } from "zod";

import type { ApiJsonResponse } from "@/api-spec/api-operations";
import { api } from "@/utils/axios";

/**
 * The workspace-scoped activity feed — the engine's append-only audit log,
 * read through `GET /v1/workspace/activity`. An event says what changed, a
 * feed row answers who changed it and what moved: every mutation writes its
 * row in the same transaction, with the actor snapshot (survives user
 * deletion) and a per-field `{ from, to }` diff. Rows come back id-descending
 * (newest first) and page through the `before` cursor — never a count, so a
 * concurrent insert cannot shift a page.
 *
 * The route is generic (entityType + entityId), so this service is
 * feature-agnostic: hosts pass their own entity pair (e.g.
 * `catalog_category` + a category id) and key their per-entity queries
 * through `getActivityQueryKey`.
 */
const ACTIVITY_PATH = "/v1/workspace/activity";

/** One `{ from, to }` entry per changed field; values stay unknown (jsonb). */
const activityChangeSchema = z.object({
  from: z.unknown(),
  to: z.unknown(),
});

const activityLogSchema = z.object({
  id: z.number().int(),
  organizationId: z.uuid(),
  workspaceId: z.uuid().nullable(),
  actorUserId: z.string().nullable(),
  actorLabel: z.string(),
  source: z.string(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  /** Rendered once at write time on the engine (English); fallback text. */
  summary: z.string(),
  // jsonb on the engine side; the generated document renders it as an
  // open union collapsing to `unknown`, so the runtime schema stays loose
  // here and the UI narrows it defensively through `activityChangeMapSchema`.
  changes: z.unknown(),
  metadata: z.unknown(),
  createdAt: z.string(),
});

/**
 * The writer contract for `changes`: per-field `{ from, to }` entries. The
 * UI parses the loose wire value against this and renders nothing on
 * mismatch, so a writer drift degrades gracefully.
 */
const activityChangeMapSchema = z.record(z.string(), activityChangeSchema);

const activityResponseSchema = z.object({
  activity: z.array(activityLogSchema),
});

type GetActivityResponse = ApiJsonResponse<"getActivity">;
type ActivityLog = z.infer<typeof activityLogSchema>;
type ActivityChange = z.infer<typeof activityChangeSchema>;
type ActivityChangeMap = z.infer<typeof activityChangeMapSchema>;

type ActivityFeedFilter = {
  entityType: string;
  entityId: string;
  /** Cursor: only rows with a smaller id are returned (the next page). */
  before?: number;
  limit?: number;
};

type GetActivityErrorStatus = 401 | 403;

function getActivityErrorStatus(error: unknown): GetActivityErrorStatus | null {
  if (!isAxiosError(error)) return null;

  const status = error.response?.status;

  if (status === 401 || status === 403) return status;

  return null;
}

/**
 * Reads one page of the feed. `entityType` + `entityId` scope the rows to a
 * single entity (the dialog use case); the cursor and page size serialize
 * only when set, exactly like the other query-param services.
 */
async function getActivity(
  filter: ActivityFeedFilter
): Promise<GetActivityResponse> {
  const params: Record<string, string> = {
    entityType: filter.entityType,
    entityId: filter.entityId,
  };

  if (filter.before !== undefined) {
    params.before = String(filter.before);
  }

  if (filter.limit !== undefined) {
    params.limit = String(filter.limit);
  }

  const { data } = await api.get(ACTIVITY_PATH, { params });

  return activityResponseSchema.parse(data);
}

/**
 * The per-entity cache key: the stable feed path first (so a prefix
 * invalidation on `[ACTIVITY_PATH]` reaches every entity's feed), then the
 * entity pair — the same dynamic-key pattern as the item variants.
 */
function getActivityQueryKey(filter: {
  entityType: string;
  entityId: string;
}): [typeof ACTIVITY_PATH, string, string] {
  return [ACTIVITY_PATH, filter.entityType, filter.entityId];
}

export type {
  ActivityChange,
  ActivityChangeMap,
  ActivityFeedFilter,
  ActivityLog,
  GetActivityErrorStatus,
  GetActivityResponse,
};
export {
  ACTIVITY_PATH,
  activityChangeMapSchema,
  activityChangeSchema,
  activityLogSchema,
  activityResponseSchema,
  getActivity,
  getActivityErrorStatus,
  getActivityQueryKey,
};
