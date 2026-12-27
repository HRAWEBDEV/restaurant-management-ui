import { z } from "zod";

import type { ApiJsonResponse, ApiRequestBody } from "@/api-spec/api-operations";

/**
 * Mirrors the engine's floor section entity. The shape is the generated
 * OpenAPI response of the section operations; the zod schema stays as the
 * runtime validation layer for the services in this feature.
 */
const floorSectionSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  position: z.number().int(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const createSectionBodySchema = z.object({
  name: z.string().min(1).max(100),
  position: z.number().int().min(0).optional(),
});

const updateSectionBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  position: z.number().int().min(0).optional(),
});

/**
 * The engine validates the reorder body against the workspace's *current*
 * sections: every id exactly once, archived ones included. Callers must
 * always send the full ordered id list, never a filtered subset.
 */
const reorderSectionsBodySchema = z.object({
  sectionIds: z.array(z.uuid()),
});

type SectionFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  positionInvalid: string;
};

const sectionFormSchema = z.object({
  name: z.string(),
  position: z.string(),
});

/**
 * Form schemas are built through a factory so validation messages come from
 * the dictionary, never from zod's English defaults. The position stays a
 * string in form values (number inputs edit strings) and is converted to an
 * integer body field in the form's `toBody`.
 */
function createSectionFormSchema(messages: SectionFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    position: z
      .string()
      .refine(
        (value) => value === "" || /^\d+$/.test(value),
        messages.positionInvalid
      ),
  });
}

type FloorSection = ApiJsonResponse<"getSections">["sections"][number];
type CreateSectionBody = ApiRequestBody<"createSection">;
type UpdateSectionBody = ApiRequestBody<"updateSection">;
type ReorderSectionsBody = ApiRequestBody<"reorderSections">;
type SectionFormValues = z.infer<typeof sectionFormSchema>;

export { createSectionBodySchema, createSectionFormSchema, floorSectionSchema, reorderSectionsBodySchema, sectionFormSchema, updateSectionBodySchema };
export type { CreateSectionBody, FloorSection, ReorderSectionsBody, SectionFormMessages, SectionFormValues, UpdateSectionBody };
