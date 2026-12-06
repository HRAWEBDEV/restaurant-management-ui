function getTenantBasePath(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);

  // /<lang>/<organizationSlug>/<workspaceSlug>/...
  if (segments.length < 3) {
    return "";
  }

  return `/${segments.slice(0, 3).join("/")}`;
}

export { getTenantBasePath };
