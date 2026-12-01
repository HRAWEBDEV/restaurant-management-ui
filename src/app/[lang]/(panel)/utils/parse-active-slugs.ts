type ActiveSlugs = {
  organizationSlug: string | null;
  workspaceSlug: string | null;
};

function parseActiveSlugs(pathname: string): ActiveSlugs {
  const segments = pathname.split("/").filter(Boolean);

  // /<lang>/<organizationSlug>/<workspaceSlug>/...
  if (segments.length < 3) {
    return { organizationSlug: null, workspaceSlug: null };
  }

  return {
    organizationSlug: segments[1],
    workspaceSlug: segments[2],
  };
}

export { parseActiveSlugs };
export type { ActiveSlugs };
