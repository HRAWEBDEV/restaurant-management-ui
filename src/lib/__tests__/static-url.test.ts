import { expect, test } from "vitest";

import { getStaticAssetUrl } from "../static-url";

test("resolves stored asset paths against NEXT_PUBLIC_STATIC_URL", () => {
  const original = process.env.NEXT_PUBLIC_STATIC_URL;

  try {
    process.env.NEXT_PUBLIC_STATIC_URL = "http://localhost:8080/static";

    expect(getStaticAssetUrl("users/images/avatar.png")).toBe(
      "http://localhost:8080/static/users/images/avatar.png"
    );
    expect(getStaticAssetUrl("/users/images/avatar.png")).toBe(
      "http://localhost:8080/static/users/images/avatar.png"
    );
  } finally {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_STATIC_URL;
    } else {
      process.env.NEXT_PUBLIC_STATIC_URL = original;
    }
  }
});

test("falls back to the API origin + /static when NEXT_PUBLIC_STATIC_URL is unset", () => {
  const originalStatic = process.env.NEXT_PUBLIC_STATIC_URL;
  const originalApi = process.env.NEXT_PUBLIC_API_URL;

  try {
    delete process.env.NEXT_PUBLIC_STATIC_URL;
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:8080/api";

    expect(getStaticAssetUrl("users/images/avatar.png")).toBe(
      "http://localhost:8080/static/users/images/avatar.png"
    );
  } finally {
    if (originalStatic === undefined) {
      delete process.env.NEXT_PUBLIC_STATIC_URL;
    } else {
      process.env.NEXT_PUBLIC_STATIC_URL = originalStatic;
    }

    if (originalApi === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalApi;
    }
  }
});

test("passes absolute URLs through unchanged", () => {
  expect(getStaticAssetUrl("https://cdn.example.com/a.png")).toBe(
    "https://cdn.example.com/a.png"
  );
});
