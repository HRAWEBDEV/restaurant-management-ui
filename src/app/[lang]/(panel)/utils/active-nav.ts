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

type ActiveNavTrail = {
  /** Parent nav item when the active item is a sub item, null for flat items. */
  group: NavMainItem | null;
  item: NavMainItem;
};

function findActiveNavTrail(
  items: NavMainItem[],
  pathname: string,
): ActiveNavTrail | null {
  for (const item of items) {
    if (item.items?.length) {
      const activeSubItem = item.items.find((subItem) =>
        isActiveNavUrl(pathname, subItem.url),
      );

      if (activeSubItem) {
        return { group: item, item: activeSubItem };
      }

      continue;
    }

    if (isActiveNavUrl(pathname, item.url)) {
      return { group: null, item };
    }
  }

  return null;
}

function findActiveNavTitle(
  items: NavMainItem[],
  pathname: string,
): string | null {
  return findActiveNavTrail(items, pathname)?.item.title ?? null;
}

export type { ActiveNavTrail };
export { findActiveNavTitle, findActiveNavTrail, isActiveNavUrl, resolveNavItemHref };
