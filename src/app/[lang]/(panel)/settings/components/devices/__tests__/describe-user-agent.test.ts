import { describe, expect, it } from "vitest";

import { describeUserAgent } from "../describe-user-agent";

describe("describeUserAgent", () => {
  it("returns nulls for a null user agent", () => {
    expect(describeUserAgent(null)).toEqual({ browser: null, os: null });
  });

  it("describes Chrome on Windows", () => {
    const description = describeUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    );

    expect(description.browser).toBe("Chrome 131");
    expect(description.os).toBe("Windows");
  });

  it("describes Firefox on Linux", () => {
    const description = describeUserAgent(
      "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
    );

    expect(description.browser).toBe("Firefox 133");
    expect(description.os).toBe("Linux");
  });

  it("describes Safari on macOS", () => {
    const description = describeUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    );

    expect(description.browser).toBe("Safari 17");
    expect(description.os).toBe("macOS");
  });

  it("describes Safari on iOS with underscores normalized to dots", () => {
    const description = describeUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
    );

    expect(description.browser).toBe("Safari 17");
    expect(description.os).toBe("iOS 17.4");
  });

  it("describes Edge before Chrome, avoiding the Chrome fallback", () => {
    const description = describeUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.86",
    );

    expect(description.browser).toBe("Edge 131");
  });

  it("falls back to null for an unrecognizable user agent", () => {
    const description = describeUserAgent("some-unknown-agent");

    expect(description.browser).toBeNull();
    expect(description.os).toBeNull();
  });
});
