import { z } from "zod";

/**
 * The engine's `workspace.currency` validation (`^[A-Z]{3}$`, an ISO 4217
 * code). The form field itself stays a plain string: an empty value means
 * "leave the currency untouched" and is omitted from the API payload.
 */
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/**
 * The workspace info form. Fields match the engine's `PATCH /workspaces/{id}`
 * body (`updateWorkspaceSchema`); the slug is intentionally absent because it
 * is derived by the engine from the name. An empty description means "cleared"
 * and is sent as `null` so the engine clears the stored description; an empty
 * currency means "unchanged" and is omitted from the payload instead.
 */
const workspaceInfoFormSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string(),
  currency: z.string().regex(CURRENCY_PATTERN).or(z.literal("")),
});

type WorkspaceInfoFormMessages = {
  nameRequired: string;
  nameTooLong: string;
  currencyInvalid: string;
};

function createWorkspaceInfoFormSchema(messages: WorkspaceInfoFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    description: z.string(),
    currency: z
      .string()
      .regex(CURRENCY_PATTERN, messages.currencyInvalid)
      .or(z.literal("")),
  });
}

type WorkspaceInfoFormValues = z.infer<typeof workspaceInfoFormSchema>;

export { createWorkspaceInfoFormSchema, workspaceInfoFormSchema };
export type { WorkspaceInfoFormMessages, WorkspaceInfoFormValues };
