import "@testing-library/jest-dom/vitest";
import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import fa from "@/internalization/dictionaries/auth/fa.json";
import { LoginForm } from "../login-form";

test("renders sign-in form with dictionary strings", () => {
  render(<LoginForm dictionary={fa.signIn} />);

  expect(screen.getByRole("heading", { name: fa.signIn.title })).toBeDefined();
  expect(screen.getByLabelText(fa.signIn.email.label)).toBeDefined();
  expect(screen.getByLabelText(fa.signIn.password.label)).toBeDefined();
  expect(screen.getByRole("button", { name: fa.signIn.submit })).toBeDefined();
  expect(screen.getByText(fa.signIn.signUp.prompt)).toBeDefined();
});
