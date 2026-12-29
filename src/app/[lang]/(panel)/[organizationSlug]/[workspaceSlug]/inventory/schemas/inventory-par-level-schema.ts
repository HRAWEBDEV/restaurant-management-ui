import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors one `getParLevels` row. The row is per workspace-ingredient
 * (unique pair); the engine anchors its audit rows on the ingredient id —
 * the stable key — because the row id changes on every upsert, so history
 * for a level is read with `entityType: "par_level"` and the ingredient id.
 * Quantities live in the ingredient's base unit; `ingredientName` is the
 * engine's join convenience (nullable when the ingredient is hard-deleted).
 */
const parLevelRowSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  ingredientId: z.uuid(),
  parQuantity: z.number(),
  reorderThreshold: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
  ingredientName: z.string().nullable(),
});

/**
 * The read row of the replace response — the engine returns the upserted
 * levels without the ingredient name join.
 */
const parLevelMutationRowSchema = parLevelRowSchema.omit({
  ingredientName: true,
});

/**
 * The replace body carries the whole state: rows in the list are
 * upserted, par rows for ingredients absent from it are deleted. Both
 * quantities are required per row and non-negative.
 */
const replaceParLevelsBodySchema = z.object({
  levels: z.array(
    z.object({
      ingredientId: z.uuid(),
      parQuantity: z.number().min(0),
      reorderThreshold: z.number().min(0),
    })
  ),
});

/**
 * One editor row's two inputs, kept as decimal strings (quantities are
 * ledger numbers, not money — no minor-unit arithmetic). An empty string
 * means "no value": both empty = no level, both filled = a level, a
 * mixture = a partial row the save refuses to send.
 */
type ParLevelInputValues = {
  parQuantity: string;
  reorderThreshold: string;
};

type InventoryParLevel = ApiJsonResponse<"getParLevels">["levels"][number];
type ReplaceParLevelsBody = ApiRequestBody<"replaceParLevels">;

export { parLevelMutationRowSchema, parLevelRowSchema, replaceParLevelsBodySchema };
export type {
  InventoryParLevel,
  ParLevelInputValues,
  ReplaceParLevelsBody,
};
