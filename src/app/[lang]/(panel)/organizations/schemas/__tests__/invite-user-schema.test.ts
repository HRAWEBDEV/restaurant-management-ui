import { describe, expect, it } from "vitest";

import {
  createInviteUserFormSchema,
  inviteUserFormSchema,
} from "../invite-user-schema";

const messages = {
  emailRequired: "Email is required.",
  emailInvalid: "Email is invalid.",
  emailTooLong: "Email is too long.",
};

describe("createInviteUserFormSchema", () => {
  it("accepts a valid email", () => {
    const schema = createInviteUserFormSchema(messages);

    expect(schema.safeParse({ email: "name@example.com" }).success).toBe(true);
  });

  it("reports the required message for an empty email", () => {
    const schema = createInviteUserFormSchema(messages);

    const result = schema.safeParse({ email: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(messages.emailRequired);
    }
  });

  it("reports the invalid message for a malformed email", () => {
    const schema = createInviteUserFormSchema(messages);

    const result = schema.safeParse({ email: "not-an-email" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(messages.emailInvalid);
    }
  });

  it("rejects emails longer than the engine limit", () => {
    const schema = createInviteUserFormSchema(messages);

    const email = `${"a".repeat(250)}@example.com`;
    const result = schema.safeParse({ email });
    expect(result.success).toBe(false);
  });

  it("matches the engine body shape through the base schema", () => {
    expect(
      inviteUserFormSchema.safeParse({ email: "name@example.com" }).success
    ).toBe(true);
    expect(
      inviteUserFormSchema.safeParse({ email: "not-an-email" }).success
    ).toBe(false);
  });
});
