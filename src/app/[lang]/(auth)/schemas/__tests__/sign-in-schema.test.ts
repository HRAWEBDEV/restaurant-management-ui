import { expect, test } from "vitest";
import { signInFormSchema } from "../sign-in-schema";

test("accepts a valid sign-in payload", () => {
  const result = signInFormSchema.safeParse({
    email: "jane@example.com",
    password: "supersecret",
    rememberMe: true,
  });

  expect(result.success).toBe(true);
});

test("accepts a payload without rememberMe", () => {
  const result = signInFormSchema.safeParse({
    email: "jane@example.com",
    password: "supersecret",
  });

  expect(result.success).toBe(true);
});

test("rejects an invalid email", () => {
  const result = signInFormSchema.safeParse({
    email: "not-an-email",
    password: "supersecret",
  });

  expect(result.success).toBe(false);
});

test("rejects an empty password", () => {
  const result = signInFormSchema.safeParse({
    email: "jane@example.com",
    password: "",
  });

  expect(result.success).toBe(false);
});
