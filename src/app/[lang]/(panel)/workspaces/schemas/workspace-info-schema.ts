import { z } from "zod";

/**
 * The workspace info form. Fields match the engine's `PATCH /workspaces/{id}`
 * body (`updateWorkspaceSchema`); the slug is intentionally absent because it
 * is derived by the engine from the name. An empty description means "cleared"
 * and is sent as `null` so the engine clears the stored description.
 */
const workspaceInfoFormSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string(),
});

type WorkspaceInfoFormMessages = {
  nameRequired: string;
  nameTooLong: string;
};

function createWorkspaceInfoFormSchema(messages: WorkspaceInfoFormMessages) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    description: z.string(),
  });
}

type WorkspaceInfoFormValues = z.infer<typeof workspaceInfoFormSchema>;

export { createWorkspaceInfoFormSchema, workspaceInfoFormSchema };
export type { WorkspaceInfoFormMessages, WorkspaceInfoFormValues };
