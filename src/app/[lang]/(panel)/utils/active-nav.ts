import type { NavMainItem } from "@/components/app-sidebar";

import { getTenantBasePath } from "./get-tenant-base-path";

function resolveNavItemHref(pathname: string, url: string): string | null {
  const tenantBasePath = getTenantBasePath(pathname);

  return tenantBasePath ? `${tenantBasePath}/${url}` : null;
}

function isActiveNavUrl(pathname: string, url: string): boolean {
  const href = resolveNavItemHref(pathname, url);

  if (!href) {
    return false;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function findActiveNavTitle(
  items: NavMainItem[],
  pathname: string,
): string | null {
  for (const item of items) {
    if (item.items?.length) {
      const activeSubItem = item.items.find((subItem) =>
        isActiveNavUrl(pathname, subItem.url),
      );

      if (activeSubItem) {
        return activeSubItem.title;
      }

      continue;
    }

    if (isActiveNavUrl(pathname, item.url)) {
      return item.title;
    }
  }

  return null;
}

export { findActiveNavTitle, isActiveNavUrl, resolveNavItemHref };
