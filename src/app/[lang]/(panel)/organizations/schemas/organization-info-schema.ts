import { z } from "zod";

/**
 * The organization info form. Fields match the engine's `PATCH /organizations/{id}`
 * body (`updateOrganizationSchema`); the slug is intentionally absent because it
 * is derived by the engine from the name. An empty description means "cleared"
 * and is sent as `null` so the engine clears the stored description.
 */
const organizationInfoFormSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string(),
});

type OrganizationInfoFormMessages = {
  nameRequired: string;
  nameTooLong: string;
};

function createOrganizationInfoFormSchema(
  messages: OrganizationInfoFormMessages,
) {
  return z.object({
    name: z
      .string()
      .min(1, messages.nameRequired)
      .max(100, messages.nameTooLong),
    description: z.string(),
  });
}

type OrganizationInfoFormValues = z.infer<typeof organizationInfoFormSchema>;

export { createOrganizationInfoFormSchema, organizationInfoFormSchema };
export type { OrganizationInfoFormMessages, OrganizationInfoFormValues };
