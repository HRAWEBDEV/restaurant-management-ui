type UserAgentDescription = {
  browser: string | null;
  os: string | null;
};

const BROWSER_PATTERNS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\/([\d.]+)/, "Edge"],
  [/OPR\/([\d.]+)/, "Opera"],
  [/Firefox(?:\/|FxiOS\/)([\d.]+)/, "Firefox"],
  [/Chrome\/([\d.]+)/, "Chrome"],
  [/Version\/([\d.]+).*Safari/, "Safari"],
];

const OS_PATTERNS: [RegExp, string][] = [
  [/Windows NT [\d.]+/, "Windows"],
  [/(?:iPhone|iPad|iPod).+OS ([\d_]+)/, "iOS"],
  [/Android(?: ([\d.]+))?/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

function describeUserAgent(userAgent: string | null): UserAgentDescription {
  if (!userAgent) {
    return { browser: null, os: null };
  }

  let browser: string | null = null;
  let os: string | null = null;

  for (const [pattern, name] of BROWSER_PATTERNS) {
    const match = userAgent.match(pattern);

    if (match) {
      browser = match[1] ? `${name} ${match[1].split(".")[0]}` : name;
      break;
    }
  }

  for (const [pattern, name] of OS_PATTERNS) {
    const match = userAgent.match(pattern);

    if (match) {
      os = match[1] ? `${name} ${match[1].replaceAll("_", ".")}` : name;
      break;
    }
  }

  return { browser, os };
}

export { describeUserAgent };
export type { UserAgentDescription };
